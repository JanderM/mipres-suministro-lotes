/* =========================================================================
   servidor-api.js  -  Arranque de la API REST de lotes
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Uso:    node api/servidor-api.js      (o: npm run api)
   Prueba: http://localhost:8082/api/lotes
   Requiere el servidor MySQL con la base mipres_lotes (ver bd/NOTAS_TECNICAS.md).
   ========================================================================= */
'use strict';
const { crearApp } = require('./app');
const LoteRepositorio = require('./LoteRepositorio');
const OperadorRepositorio = require('../bd/OperadorRepositorio');

const PUERTO = Number(process.env.MIPRES_API_PUERTO || 8082);

crearApp(new LoteRepositorio(), new OperadorRepositorio()).listen(PUERTO, '127.0.0.1', () => {
  console.log(`API de lotes en http://localhost:${PUERTO}/api/lotes`);
});
