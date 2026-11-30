/* =========================================================================
   prueba-mysql.js  -  Pruebas de integracion de la API de lotes con MySQL REAL
   Evidencia GA7-220501096-AA3-EV01 / AA3-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   A diferencia de prueba-api.js (repositorios en memoria), esta prueba usa los
   repositorios reales (LoteRepositorio y OperadorRepositorio) contra un
   servidor MySQL: comprueba el SQL, las llaves foraneas, las restricciones
   CHECK y el borrado en cascada.

   Requisitos: MySQL corriendo con una base creada con estructura.sql.
   Se recomienda una base separada para no mezclar datos:
       MIPRES_BD_NOMBRE=mipres_lotes_prueba node api/prueba-mysql.js
   (la prueba crea sus propios datos con nombres unicos y los borra al terminar).
   ========================================================================= */
'use strict';
const http = require('http');
const { crearApp } = require('./app');
const LoteRepositorio = require('./LoteRepositorio');
const OperadorRepositorio = require('../bd/OperadorRepositorio');
const { obtenerPool, cerrarConexion } = require('../bd/conexion');

function pedir(puerto, metodo, ruta, cuerpo) {
  return new Promise((resolver, rechazar) => {
    const texto = cuerpo === undefined ? '' : JSON.stringify(cuerpo);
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

async function main() {
  const pool = obtenerPool();
  const [[infoBd]] = await pool.query('SELECT VERSION() AS version, DATABASE() AS base');
  console.log(`Pruebas de integracion con MySQL ${infoBd.version}, base de datos "${infoBd.base}"`);

  // Datos propios de la prueba (nombres unicos para no chocar con otros datos).
  const sufijo = Date.now().toString().slice(-8);
  const operadorRepositorio = new OperadorRepositorio();
  const idOperador = await operadorRepositorio.crear({
    usuario: `itest_${sufijo}`, contrasena: 'ClaveTemporal123', nombres: 'Prueba', apellidos: 'Integracion',
    tipoDocumento: 'CC', numeroDocumento: sufijo, fechaNacimiento: '2000-01-01',
  });
  const idOperadorInactivo = await operadorRepositorio.crear({
    usuario: `itest_i${sufijo}`, contrasena: 'ClaveTemporal123', nombres: 'Inactivo', apellidos: 'Integracion',
    tipoDocumento: 'CC', numeroDocumento: `9${sufijo}`, fechaNacimiento: '2000-01-01',
  });
  await operadorRepositorio.eliminar(idOperadorInactivo); // eliminacion logica: activo = 0

  const servidor = crearApp(new LoteRepositorio(), operadorRepositorio).listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  const puerto = servidor.address().port;
  const lote = { idOperador, nombreArchivo: `itest_${sufijo}.xlsx`, formato: 'xlsx', modoPrueba: true, totalFilas: 100, exitosos: 90, fallidos: 6, conError: 4 };
  let r;

  try {
    console.log('\n[POST] Insercion en MySQL');
    r = await pedir(puerto, 'POST', '/api/lotes', lote);
    verificar('POST -> 201 con el lote creado y su ID real', r.estado === 201 && Number.isInteger(r.json.id_lote));
    const idLote = r.json.id_lote;
    verificar('El formato se guardo normalizado (XLSX) y modo_prueba = 1', r.json.formato === 'XLSX' && r.json.modo_prueba === 1);
    verificar('La fecha de ejecucion la genera la base de datos (DEFAULT CURRENT_TIMESTAMP)', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(r.json.fecha_ejecucion));
    verificar('Cabecera Location apunta al lote', r.cabeceras.location === `/api/lotes/${idLote}`);

    console.log('\n[Reglas de negocio con datos reales]');
    r = await pedir(puerto, 'POST', '/api/lotes', { ...lote, idOperador: 99999999 });
    verificar('Operador inexistente -> 422', r.estado === 422);
    r = await pedir(puerto, 'POST', '/api/lotes', { ...lote, idOperador: idOperadorInactivo });
    verificar('Operador desactivado (activo=0 en MySQL) -> 422', r.estado === 422);
    r = await pedir(puerto, 'POST', '/api/lotes', { ...lote, exitosos: 99, fallidos: 5, conError: 0 });
    verificar('exitosos + fallidos > total -> 400', r.estado === 400);

    console.log('\n[GET] Consulta');
    r = await pedir(puerto, 'GET', `/api/lotes/${idLote}`);
    verificar('GET por id -> 200', r.estado === 200 && r.json.nombre_archivo === lote.nombreArchivo);
    r = await pedir(puerto, 'GET', `/api/lotes?idOperador=${idOperador}`);
    verificar('Filtro por operador -> encuentra el lote', r.estado === 200 && r.json.lotes.some((l) => l.id_lote === idLote));
    r = await pedir(puerto, 'GET', `/api/lotes?idOperador=${idOperador}&formato=CSV`);
    verificar('Filtro por operador y formato CSV -> sin resultados', r.estado === 200 && r.json.total === 0);
    r = await pedir(puerto, 'GET', '/api/lotes/99999999');
    verificar('GET de un id que no existe -> 404', r.estado === 404);

    console.log('\n[PUT] Actualizacion');
    r = await pedir(puerto, 'PUT', `/api/lotes/${idLote}`, { nombreArchivo: `corregido_${sufijo}.csv`, formato: 'CSV', modoPrueba: false, totalFilas: 100, exitosos: 100, fallidos: 0, conError: 0 });
    verificar('PUT -> 200 con los cambios guardados', r.estado === 200 && r.json.formato === 'CSV' && r.json.exitosos === 100 && r.json.modo_prueba === 0);
    r = await pedir(puerto, 'PUT', '/api/lotes/99999999', { nombreArchivo: 'a.csv', formato: 'CSV', totalFilas: 1 });
    verificar('PUT de un id que no existe -> 404', r.estado === 404);

    console.log('\n[Restricciones de la base de datos]');
    let error = null;
    try { await pool.execute('INSERT INTO lote (id_operador, nombre_archivo, formato) VALUES (?, ?, ?)', [idOperador, 'x.pdf', 'PDF']); } catch (e) { error = e; }
    verificar('CHECK chk_lote_formato rechaza formato PDF directo en SQL', error !== null && /check/i.test(error.message), error ? error.code : 'no fallo');
    error = null;
    try { await pool.execute('INSERT INTO lote (id_operador, nombre_archivo, formato) VALUES (?, ?, ?)', [99999999, 'x.csv', 'CSV']); } catch (e) { error = e; }
    verificar('Llave foranea fk_lote_operador rechaza un operador inexistente', error !== null && error.code === 'ER_NO_REFERENCED_ROW_2', error ? error.code : 'no fallo');
    error = null;
    try { await pool.execute('DELETE FROM operador WHERE id_operador = ?', [idOperador]); } catch (e) { error = e; }
    verificar('ON DELETE RESTRICT: no se puede borrar un operador que tiene lotes', error !== null && error.code === 'ER_ROW_IS_REFERENCED_2', error ? error.code : 'no fallo');

    console.log('\n[DELETE] Eliminacion y cascada');
    await pool.execute(
      `INSERT INTO registro_suministro (id_lote, numero_fila, no_prescripcion, no_prescripcion_asociada, con_tec_asociada,
         cant_tot_entregada, valor_entregado, entrega_completa, ult_entrega, fecha_ult_entrega, causa_no_entrega)
       VALUES (?, 1, 'P1', 'A1', 1, 5, 1000, 1, 1, '2026-11-01', 0)`, [idLote]);
    const [[antes]] = await pool.query('SELECT COUNT(*) AS n FROM registro_suministro WHERE id_lote = ?', [idLote]);
    r = await pedir(puerto, 'DELETE', `/api/lotes/${idLote}`);
    verificar('DELETE -> 204', r.estado === 204);
    const [[despues]] = await pool.query('SELECT COUNT(*) AS n FROM registro_suministro WHERE id_lote = ?', [idLote]);
    verificar('ON DELETE CASCADE: se borraron tambien sus registros de suministro', antes.n === 1 && despues.n === 0);
    r = await pedir(puerto, 'GET', `/api/lotes/${idLote}`);
    verificar('El lote ya no existe (404)', r.estado === 404);
    r = await pedir(puerto, 'DELETE', `/api/lotes/${idLote}`);
    verificar('DELETE repetido -> 404', r.estado === 404);
  } finally {
    // Limpieza: se borran los datos creados por la prueba.
    await pool.execute('DELETE FROM operador WHERE id_operador IN (?, ?)', [idOperador, idOperadorInactivo]);
    servidor.close();
    await cerrarConexion();
  }

  console.log(`\nResultado: ${aprobadas} PASS, ${falladas} FAIL`);
  process.exit(falladas === 0 ? 0 : 1);
}

main().catch(async (error) => { console.error('Error en las pruebas:', error.message); await cerrarConexion().catch(() => {}); process.exit(1); });
