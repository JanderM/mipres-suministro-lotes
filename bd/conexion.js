/* =========================================================================
   conexion.js  -  Modulo de conexion a la base de datos (MySQL)
   Evidencia GA7-220501096-AA2-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   La guia pide conexion a bases de datos "por medio de JDBC". JDBC es la
   API de conexion a bases de datos de JAVA; este proyecto esta construido
   en Node.js (JavaScript), por lo que se usa su equivalente directo: el
   controlador "mysql2", que cumple el mismo papel que JDBC (abrir la
   conexion, enviar sentencias SQL con parametros y devolver resultados)
   pero para JavaScript en vez de Java.

   Base de datos: mipres_lotes (disenada en las evidencias
   GA6-220501096-AA2-EV02 y GA6-220501096-AA2-EV03).
   ========================================================================= */
'use strict';
const mysql = require('mysql2/promise');

const CONFIG_BD = {
  host: process.env.MIPRES_BD_HOST || 'localhost',
  port: Number(process.env.MIPRES_BD_PUERTO || 3306),
  user: process.env.MIPRES_BD_USUARIO || 'root',
  password: process.env.MIPRES_BD_CLAVE || '',
  database: process.env.MIPRES_BD_NOMBRE || 'mipres_lotes',
  waitForConnections: true,
  connectionLimit: 5,
  dateStrings: true,
};

// Pool de conexiones: Node.js reutiliza conexiones en vez de abrir una por
// cada consulta (mismo objetivo que un connection pool de JDBC en Java).
let pool = null;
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

module.exports = { obtenerPool, cerrarConexion, CONFIG_BD };
