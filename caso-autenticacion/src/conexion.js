/* =========================================================================
   conexion.js  -  Pool de conexiones a MySQL
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   La configuracion se puede cambiar con variables de entorno
   (AUTH_BD_HOST, AUTH_BD_PUERTO, AUTH_BD_USUARIO, AUTH_BD_CLAVE, AUTH_BD_NOMBRE).
   ========================================================================= */
'use strict';
const mysql = require('mysql2/promise');

const CONFIG_BD = {
  host: process.env.AUTH_BD_HOST || 'localhost',
  port: Number(process.env.AUTH_BD_PUERTO || 3306),
  user: process.env.AUTH_BD_USUARIO || 'root',
  password: process.env.AUTH_BD_CLAVE || '',
  database: process.env.AUTH_BD_NOMBRE || 'servicio_autenticacion',
  waitForConnections: true,
  connectionLimit: 5,
  dateStrings: true,
};

let pool = null;

// El pool se crea la primera vez que se pide y se reutiliza despues.
function obtenerPool() {
  if (!pool) pool = mysql.createPool(CONFIG_BD);
  return pool;
}

async function cerrarConexion() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { obtenerPool, cerrarConexion };
