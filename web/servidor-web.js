/* =========================================================================
   servidor-web.js  -  Arranque del modulo web de operadores
   Evidencia GA7-220501096-AA2-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Hace el papel del contenedor de servlets (Tomcat) y del archivo web.xml
   de Java: abre el puerto HTTP y asocia la ruta /operadores con el
   OperadorServlet.

   Uso:   node web/servidor-web.js
   Abrir: http://localhost:8081/operadores
   Requiere el servidor MySQL con la base mipres_lotes (ver bd/NOTAS_TECNICAS.md).
   ========================================================================= */
'use strict';
const http = require('http');
const path = require('path');
const { MotorJsp } = require('./MotorJsp');
const { OperadorServlet } = require('./OperadorServlet');

const PUERTO = Number(process.env.MIPRES_WEB_PUERTO || 8081);

function crearServidor(repositorio) {
  const motorJsp = new MotorJsp(path.join(__dirname, 'vistas'));
  const operadorServlet = new OperadorServlet(repositorio, motorJsp);

  // Mapeo de rutas (equivale a <servlet-mapping> en web.xml)
  return http.createServer((req, res) => {
    const ruta = req.url.split('?')[0];
    if (ruta === '/operadores') return operadorServlet.service(req, res);
    if (ruta === '/') {
      res.writeHead(302, { Location: '/operadores' });
      return res.end();
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('No encontrado');
  });
}

module.exports = { crearServidor, PUERTO };

if (require.main === module) {
  // Se carga aqui para que las pruebas no necesiten el controlador de MySQL.
  const OperadorRepositorio = require('../bd/OperadorRepositorio');
  crearServidor(new OperadorRepositorio()).listen(PUERTO, '127.0.0.1', () => {
    console.log(`Modulo web de operadores en http://localhost:${PUERTO}/operadores`);
  });
}
