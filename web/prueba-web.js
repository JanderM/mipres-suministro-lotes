/* =========================================================================
   prueba-web.js  -  Pruebas del modulo web de operadores
   Evidencia GA7-220501096-AA2-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Levanta el servidor web de verdad (puerto temporal) y le envia
   peticiones HTTP reales con metodos GET y POST. Como en este equipo no
   hay servidor MySQL, se inyecta un repositorio EN MEMORIA que tiene la
   misma interfaz que bd/OperadorRepositorio.js (crear, consultarTodos,
   consultarPorId, actualizar, eliminar). La logica del servlet, los
   formularios y las vistas JSP son los reales.

   Uso:  node web/prueba-web.js
   ========================================================================= */
'use strict';
const http = require('http');
const { crearServidor } = require('./servidor-web');

/* ---------- Repositorio de prueba (misma interfaz que el real) ---------- */
class RepositorioEnMemoria {
  constructor() { this.filas = []; this.siguienteId = 1; }
  async crear(o) {
    if (this.filas.some((f) => f.usuario === o.usuario || f.numero_documento === o.numeroDocumento)) {
      const error = new Error('Duplicate entry'); error.code = 'ER_DUP_ENTRY'; throw error;
    }
    const fila = {
      id_operador: this.siguienteId++, usuario: o.usuario, nombres: o.nombres, apellidos: o.apellidos,
      tipo_documento: o.tipoDocumento, numero_documento: o.numeroDocumento,
      fecha_nacimiento: o.fechaNacimiento, activo: 1,
    };
    this.filas.push(fila);
    return fila.id_operador;
  }
  async consultarTodos() { return this.filas.filter((f) => f.activo === 1); }
  async consultarPorId(id) { return this.filas.find((f) => f.id_operador === id) || null; }
  async actualizar(id, c) {
    const fila = this.filas.find((f) => f.id_operador === id);
    if (!fila) return false;
    Object.assign(fila, { nombres: c.nombres, apellidos: c.apellidos, tipo_documento: c.tipoDocumento,
      numero_documento: c.numeroDocumento, fecha_nacimiento: c.fechaNacimiento });
    return true;
  }
  async eliminar(id) {
    const fila = this.filas.find((f) => f.id_operador === id);
    if (!fila) return false;
    fila.activo = 0;
    return true;
  }
}

/* ---------- Cliente HTTP minimo ---------- */
function pedir(puerto, metodo, ruta, formulario) {
  return new Promise((resolver, rechazar) => {
    const cuerpo = formulario ? new URLSearchParams(formulario).toString() : '';
    const opciones = { host: '127.0.0.1', port: puerto, method: metodo, path: ruta, headers: {} };
    if (formulario) {
      opciones.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      opciones.headers['Content-Length'] = Buffer.byteLength(cuerpo);
    }
    const req = http.request(opciones, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => resolver({ estado: res.statusCode, ubicacion: res.headers.location, html: Buffer.concat(partes).toString('utf8') }));
    });
    req.on('error', rechazar);
    req.end(cuerpo);
  });
}

let aprobadas = 0;
let falladas = 0;
function verificar(nombre, condicion, detalle = '') {
  if (condicion) { aprobadas++; console.log('  PASS  ' + nombre); }
  else { falladas++; console.log('  FAIL  ' + nombre + (detalle ? '  -> ' + detalle : '')); }
}

const operadorValido = {
  accion: 'crear', usuario: 'jmesa01', contrasena: 'ClaveSegura123', nombres: 'Jander', apellidos: 'Mesa Ojeda',
  tipoDocumento: 'CC', numeroDocumento: '1193136764', fechaNacimiento: '2000-03-15',
};

async function main() {
  const repositorio = new RepositorioEnMemoria();
  const servidor = crearServidor(repositorio);
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const puerto = servidor.address().port;
  let r;

  console.log('Pruebas del modulo web (GET / POST / JSP) en el puerto ' + puerto);

  console.log('\n[GET] Consulta');
  r = await pedir(puerto, 'GET', '/operadores');
  verificar('GET /operadores responde 200 con HTML', r.estado === 200 && r.html.includes('<!DOCTYPE html>'));
  verificar('JSP: include del encabezado y del pie', r.html.includes('Gesti&oacute;n de operadores') && r.html.includes('GA7-220501096-AA2-EV02'));
  verificar('JSP: lista vacia muestra (0) y mensaje', r.html.includes('Operadores registrados (0)') && r.html.includes('No hay operadores'));
  verificar('Formulario de busqueda usa method="get"', /<form method="get" action="\/operadores">/.test(r.html));
  verificar('Formulario de registro usa method="post"', /<form method="post" action="\/operadores">/.test(r.html));

  console.log('\n[POST] Insercion');
  r = await pedir(puerto, 'POST', '/operadores', { ...operadorValido, usuario: 'ab', contrasena: '123' });
  verificar('Datos invalidos -> 400 con errores', r.estado === 400 && r.html.includes('class="error"'));
  verificar('Valida usuario y contrasena', r.html.includes('El usuario debe tener') && r.html.includes('al menos 8 caracteres'));
  verificar('No devuelve la contrasena al navegador', !r.html.includes('123"'));
  r = await pedir(puerto, 'POST', '/operadores', operadorValido);
  verificar('Insercion valida -> 303 redirige a /operadores?ok=creado', r.estado === 303 && r.ubicacion === '/operadores?ok=creado');
  r = await pedir(puerto, 'GET', r.ubicacion);
  verificar('Tras redirigir (GET) se ve el mensaje y el operador', r.html.includes('Operador registrado correctamente.') && r.html.includes('Jander Mesa Ojeda') && r.html.includes('Operadores registrados (1)'));
  r = await pedir(puerto, 'POST', '/operadores', operadorValido);
  verificar('Usuario/documento repetido -> 409', r.estado === 409 && r.html.includes('Ya existe un operador'));

  console.log('\n[GET] Busqueda con formulario GET');
  await pedir(puerto, 'POST', '/operadores', { ...operadorValido, usuario: 'ana.lopez', nombres: 'Ana', apellidos: 'Lopez', numeroDocumento: '52123456' });
  r = await pedir(puerto, 'GET', '/operadores?q=lopez');
  verificar('?q=lopez filtra la lista', r.html.includes('Operadores registrados (1)') && r.html.includes('ana.lopez') && !r.html.includes('jmesa01'));
  r = await pedir(puerto, 'GET', '/operadores?q=zzzz');
  verificar('?q=zzzz sin resultados', r.html.includes('Operadores registrados (0)'));

  console.log('\n[GET] Formulario de edicion');
  r = await pedir(puerto, 'GET', '/operadores?accion=editar&id=1');
  verificar('GET editar id=1 -> 200 con datos cargados', r.estado === 200 && r.html.includes('value="Jander"') && r.html.includes('value="1193136764"'));
  verificar('Selecciona el tipo de documento actual', /<option value="CC" selected>CC<\/option>/.test(r.html));
  r = await pedir(puerto, 'GET', '/operadores?accion=editar&id=99');
  verificar('GET editar id inexistente -> 404', r.estado === 404 && r.html.includes('El operador no existe.'));
  r = await pedir(puerto, 'GET', '/operadores?accion=editar&id=abc');
  verificar('GET editar id no numerico -> 404 (sin error)', r.estado === 404);

  console.log('\n[POST] Actualizacion');
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'actualizar', idOperador: '1', nombres: 'Jander de Jesus', apellidos: 'Mesa Ojeda', tipoDocumento: 'CC', numeroDocumento: '1193136764', fechaNacimiento: '2000-03-15' });
  verificar('Actualizar valido -> 303 ?ok=actualizado', r.estado === 303 && r.ubicacion === '/operadores?ok=actualizado');
  verificar('El cambio quedo guardado', (await repositorio.consultarPorId(1)).nombres === 'Jander de Jesus');
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'actualizar', idOperador: '1', nombres: '', apellidos: 'x', tipoDocumento: 'ZZ', numeroDocumento: 'abc', fechaNacimiento: 'no' });
  verificar('Actualizar invalido -> 400 y vuelve al formulario de edicion', r.estado === 400 && r.html.includes('Editar operador'));
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'actualizar', idOperador: '99', nombres: 'Zoe', apellidos: 'Gil', tipoDocumento: 'CC', numeroDocumento: '12345678', fechaNacimiento: '1999-01-01' });
  verificar('Actualizar inexistente -> 404', r.estado === 404);

  console.log('\n[POST] Eliminacion (logica)');
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'eliminar', idOperador: '2' });
  verificar('Eliminar -> 303 ?ok=eliminado', r.estado === 303 && r.ubicacion === '/operadores?ok=eliminado');
  r = await pedir(puerto, 'GET', '/operadores');
  verificar('El operador eliminado ya no aparece', !r.html.includes('ana.lopez') && r.html.includes('Operadores registrados (1)'));
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'eliminar', idOperador: '99' });
  verificar('Eliminar inexistente -> 404', r.estado === 404);

  console.log('\n[Seguridad y otros]');
  await pedir(puerto, 'POST', '/operadores', { ...operadorValido, usuario: 'xss.test', numeroDocumento: '99999999', nombres: '<script>alert(1)</script>' });
  r = await pedir(puerto, 'GET', '/operadores');
  verificar('Escapa HTML (anti-XSS) en la salida', !r.html.includes('<script>alert(1)') && r.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  r = await pedir(puerto, 'GET', '/operadores?q=%3Cscript%3E');
  verificar('Escapa la busqueda reflejada', !r.html.includes('value="<script>') && r.html.includes('value="&lt;script&gt;"'));
  r = await pedir(puerto, 'POST', '/operadores', { accion: 'borrar-todo' });
  verificar('Accion desconocida -> 400', r.estado === 400);
  r = await pedir(puerto, 'PUT', '/operadores');
  verificar('Metodo PUT -> 405', r.estado === 405);
  r = await pedir(puerto, 'GET', '/otra-ruta');
  verificar('Ruta desconocida -> 404', r.estado === 404);

  servidor.close();
  console.log(`\nResultado: ${aprobadas} PASS, ${falladas} FAIL`);
  process.exit(falladas === 0 ? 0 : 1);
}

main().catch((error) => { console.error('Error en las pruebas:', error); process.exit(1); });
