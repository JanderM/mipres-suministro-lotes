/* =========================================================================
   servidor-demo.js  -  Modo demostracion de la consola de lotes
   Evidencia GA7-220501096-AA3-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Arranca la MISMA aplicacion Express (controlador + servicio + consola web)
   pero con repositorios EN MEMORIA, con unos lotes de ejemplo. No necesita
   MySQL. Al cerrar el programa se pierden los datos.

   Uso:    node api/servidor-demo.js      (o: npm run demo)
   Abrir:  http://localhost:8083
   ========================================================================= */
'use strict';
const { crearApp } = require('./app');
const { OperadorEnMemoria, LoteEnMemoria } = require('./repositorios-memoria');

const PUERTO = Number(process.env.MIPRES_DEMO_PUERTO || 8083);

function crearAppDemo() {
  const operadores = new OperadorEnMemoria([
    { id_operador: 1, usuario: 'jmesa01', activo: 1 },
    { id_operador: 2, usuario: 'inactivo', activo: 0 },
    { id_operador: 3, usuario: 'ana.lopez', activo: 1 },
  ]);
  const lotes = new LoteEnMemoria([
    { idOperador: 1, nombreArchivo: 'suministros_octubre.xlsx', formato: 'XLSX', modoPrueba: false, totalFilas: 120, exitosos: 118, fallidos: 2, conError: 0, fechaEjecucion: '2026-10-30 16:20:00' },
    { idOperador: 3, nombreArchivo: 'facturados_octubre.csv', formato: 'CSV', modoPrueba: false, totalFilas: 48, exitosos: 45, fallidos: 1, conError: 2, fechaEjecucion: '2026-11-03 09:05:00' },
    { idOperador: 1, nombreArchivo: 'prueba_nuevo_formato.txt', formato: 'TXT', modoPrueba: true, totalFilas: 10, exitosos: 10, fallidos: 0, conError: 0, fechaEjecucion: '2026-11-12 11:40:00' },
  ]);
  const app = crearApp(lotes, operadores);
  return app;
}

module.exports = { crearAppDemo, PUERTO };

if (require.main === module) {
  const express = require('express');
  const aplicacion = express();
  aplicacion.get('/modo', (req, res) => res.json({ demo: true })); // la consola muestra el aviso
  aplicacion.use(crearAppDemo());
  aplicacion.listen(PUERTO, '127.0.0.1', () => {
    console.log(`Consola de lotes (MODO DEMOSTRACION, datos en memoria) en http://localhost:${PUERTO}`);
  });
}
