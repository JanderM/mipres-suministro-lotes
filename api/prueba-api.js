/* =========================================================================
   prueba-api.js  -  Pruebas de la API REST de lotes (Express)
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Levanta la aplicacion Express de verdad (puerto temporal) y le envia
   peticiones HTTP reales (GET, POST, PUT, DELETE). Como en este equipo no
   hay servidor MySQL, se inyectan repositorios EN MEMORIA con la misma
   interfaz que los reales. El controlador, el servicio, las validaciones
   y el manejo de errores son los reales.

   Uso:  node api/prueba-api.js
   ========================================================================= */
'use strict';
const http = require('http');
const { crearApp } = require('./app');

/* ---------- Repositorios de prueba (misma interfaz que los reales) ---------- */
class OperadorEnMemoria {
  constructor() { this.filas = [{ id_operador: 1, usuario: 'jmesa01', activo: 1 }, { id_operador: 2, usuario: 'inactivo', activo: 0 }]; }
  async consultarPorId(id) { return this.filas.find((f) => f.id_operador === id) || null; }
}

class LoteEnMemoria {
  constructor() { this.filas = []; this.siguienteId = 1; }
  async crear(l) {
    const fila = {
      id_lote: this.siguienteId++, id_operador: l.idOperador, nombre_archivo: l.nombreArchivo, formato: l.formato,
      modo_prueba: l.modoPrueba ? 1 : 0, fecha_ejecucion: '2026-11-27 10:00:00',
      total_filas: l.totalFilas, exitosos: l.exitosos, fallidos: l.fallidos, con_error: l.conError,
    };
    this.filas.push(fila);
    return fila.id_lote;
  }
  async consultarTodos({ idOperador = null, formato = null } = {}) {
    return this.filas.filter((f) => (idOperador === null || f.id_operador === idOperador) && (formato === null || f.formato === formato));
  }
  async consultarPorId(id) { return this.filas.find((f) => f.id_lote === id) || null; }
  async actualizar(id, c) {
    const f = this.filas.find((x) => x.id_lote === id);
    if (!f) return false;
    Object.assign(f, { nombre_archivo: c.nombreArchivo, formato: c.formato, modo_prueba: c.modoPrueba ? 1 : 0,
      total_filas: c.totalFilas, exitosos: c.exitosos, fallidos: c.fallidos, con_error: c.conError });
    return true;
  }
  async eliminar(id) {
    const antes = this.filas.length;
    this.filas = this.filas.filter((f) => f.id_lote !== id);
    return this.filas.length < antes;
  }
}

/* ---------- Cliente HTTP minimo ---------- */
function pedir(puerto, metodo, ruta, cuerpo, crudo = false) {
  return new Promise((resolver, rechazar) => {
    const texto = cuerpo === undefined ? '' : (crudo ? cuerpo : JSON.stringify(cuerpo));
    const cabeceras = texto ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(texto) } : {};
    const req = http.request({ host: '127.0.0.1', port: puerto, method: metodo, path: ruta, headers: cabeceras }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => {
        const bruto = Buffer.concat(partes).toString('utf8');
        let json = null;
        try { json = bruto ? JSON.parse(bruto) : null; } catch (e) { /* no era JSON */ }
        resolver({ estado: res.statusCode, json, cabeceras: res.headers });
      });
    });
    req.on('error', rechazar);
    req.end(texto);
  });
}

let aprobadas = 0;
let falladas = 0;
function verificar(nombre, condicion, detalle = '') {
  if (condicion) { aprobadas++; console.log('  PASS  ' + nombre); }
  else { falladas++; console.log('  FAIL  ' + nombre + (detalle ? '  -> ' + detalle : '')); }
}

const loteValido = { idOperador: 1, nombreArchivo: 'suministros_noviembre.xlsx', formato: 'xlsx', modoPrueba: true, totalFilas: 100, exitosos: 90, fallidos: 6, conError: 4 };

async function main() {
  const servidor = crearApp(new LoteEnMemoria(), new OperadorEnMemoria()).listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  const puerto = servidor.address().port;
  let r;
  console.log('Pruebas de la API REST de lotes (Express) en el puerto ' + puerto);

  console.log('\n[GET] Consulta');
  r = await pedir(puerto, 'GET', '/api/lotes');
  verificar('GET /api/lotes -> 200 y lista vacia', r.estado === 200 && r.json.total === 0 && Array.isArray(r.json.lotes));
  verificar('No revela que usa Express (x-powered-by)', r.cabeceras['x-powered-by'] === undefined);

  console.log('\n[POST] Insercion');
  r = await pedir(puerto, 'POST', '/api/lotes', loteValido);
  verificar('POST valido -> 201 con el lote creado', r.estado === 201 && r.json.id_lote === 1 && r.json.formato === 'XLSX');
  verificar('Responde la cabecera Location', r.cabeceras.location === '/api/lotes/1');
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, nombreArchivo: 'otro.csv', formato: 'csv', totalFilas: 10, exitosos: 10, fallidos: 0, conError: 0 });
  verificar('Segundo POST -> 201 (id 2)', r.estado === 201 && r.json.id_lote === 2);

  console.log('\n[POST] Validaciones');
  r = await pedir(puerto, 'POST', '/api/lotes', {});
  verificar('Cuerpo vacio -> 400 con lista de errores', r.estado === 400 && r.json.detalles.length >= 3);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, formato: 'PDF' });
  verificar('Formato no permitido (PDF) -> 400', r.estado === 400 && r.json.detalles.some((d) => d.includes('formato')));
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: -5 });
  verificar('Numero negativo -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: 'abc' });
  verificar('Texto en campo numerico -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: 1.5 });
  verificar('Numero decimal -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: null });
  verificar('totalFilas null -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: 5000000 });
  verificar('Numero fuera de rango -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, totalFilas: 10, exitosos: 8, fallidos: 3, conError: 0 });
  verificar('Suma de resultados > totalFilas -> 400', r.estado === 400 && r.json.detalles.some((d) => d.includes('no puede ser mayor')));
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, nombreArchivo: 'a/b\\c<>.xlsx' });
  verificar('Caracteres especiales en el nombre -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, nombreArchivo: 'x'.repeat(256) });
  verificar('Nombre de 256 caracteres -> 400 (longitud)', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, modoPrueba: 'si' });
  verificar('modoPrueba no booleano -> 400', r.estado === 400);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, idOperador: 99 });
  verificar('Operador inexistente -> 422', r.estado === 422);
  r = await pedir(puerto, 'POST', '/api/lotes', { ...loteValido, idOperador: 2 });
  verificar('Operador desactivado -> 422', r.estado === 422);
  r = await pedir(puerto, 'POST', '/api/lotes', '{esto no es json', true);
  verificar('JSON mal formado -> 400', r.estado === 400 && r.json.error.includes('JSON'));
  r = await pedir(puerto, 'POST', '/api/lotes', JSON.stringify({ nombreArchivo: 'y'.repeat(200000) }), true);
  verificar('Cuerpo demasiado grande -> 413', r.estado === 413);

  console.log('\n[GET] Por id y filtros');
  r = await pedir(puerto, 'GET', '/api/lotes/1');
  verificar('GET /api/lotes/1 -> 200', r.estado === 200 && r.json.nombre_archivo === 'suministros_noviembre.xlsx');
  r = await pedir(puerto, 'GET', '/api/lotes/99');
  verificar('GET id inexistente -> 404', r.estado === 404);
  r = await pedir(puerto, 'GET', '/api/lotes/abc');
  verificar('GET id no numerico -> 400', r.estado === 400);
  r = await pedir(puerto, 'GET', '/api/lotes/-1');
  verificar('GET id negativo -> 400', r.estado === 400);
  r = await pedir(puerto, 'GET', '/api/lotes?formato=csv');
  verificar('Filtro ?formato=csv -> 1 lote', r.estado === 200 && r.json.total === 1 && r.json.lotes[0].formato === 'CSV');
  r = await pedir(puerto, 'GET', '/api/lotes?idOperador=1');
  verificar('Filtro ?idOperador=1 -> 2 lotes', r.json.total === 2);
  r = await pedir(puerto, 'GET', '/api/lotes?formato=DOC');
  verificar('Filtro con formato invalido -> 400', r.estado === 400);

  console.log('\n[PUT] Actualizacion');
  r = await pedir(puerto, 'PUT', '/api/lotes/1', { nombreArchivo: 'corregido.xlsx', formato: 'XLSX', modoPrueba: false, totalFilas: 100, exitosos: 100, fallidos: 0, conError: 0 });
  verificar('PUT valido -> 200 con los cambios', r.estado === 200 && r.json.nombre_archivo === 'corregido.xlsx' && r.json.exitosos === 100 && r.json.modo_prueba === 0);
  r = await pedir(puerto, 'PUT', '/api/lotes/99', { nombreArchivo: 'a.csv', formato: 'CSV', totalFilas: 1 });
  verificar('PUT inexistente -> 404', r.estado === 404);
  r = await pedir(puerto, 'PUT', '/api/lotes/1', { nombreArchivo: '', formato: 'CSV', totalFilas: 1 });
  verificar('PUT invalido -> 400', r.estado === 400);

  console.log('\n[DELETE] Eliminacion');
  r = await pedir(puerto, 'DELETE', '/api/lotes/2');
  verificar('DELETE -> 204 sin contenido', r.estado === 204 && r.json === null);
  r = await pedir(puerto, 'GET', '/api/lotes/2');
  verificar('El lote eliminado ya no existe (404)', r.estado === 404);
  r = await pedir(puerto, 'DELETE', '/api/lotes/2');
  verificar('DELETE repetido -> 404', r.estado === 404);

  console.log('\n[Otros]');
  r = await pedir(puerto, 'GET', '/api/otra-cosa');
  verificar('Ruta desconocida -> 404 en JSON', r.estado === 404 && r.json.error === 'Ruta no encontrada');

  servidor.close();
  console.log(`\nResultado: ${aprobadas} PASS, ${falladas} FAIL`);
  process.exit(falladas === 0 ? 0 : 1);
}

main().catch((error) => { console.error('Error en las pruebas:', error); process.exit(1); });
