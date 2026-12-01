/* =========================================================================
   mysql.test.js  -  Pruebas de integracion con MySQL REAL
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Crea una base de datos temporal (servicio_autenticacion_prueba) con el
   script base_datos.sql, prueba el servicio con el repositorio real de MySQL
   y la borra al terminar. Si no hay un servidor MySQL disponible, estas
   pruebas se OMITEN (no fallan).
   ========================================================================= */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const mysql = require('mysql2/promise');

const BASE_PRUEBA = 'servicio_autenticacion_prueba';
process.env.AUTH_BD_NOMBRE = BASE_PRUEBA; // la conexion del servicio leera este nombre

const configuracion = {
  host: process.env.AUTH_BD_HOST || 'localhost',
  port: Number(process.env.AUTH_BD_PUERTO || 3306),
  user: process.env.AUTH_BD_USUARIO || 'root',
  password: process.env.AUTH_BD_CLAVE || '',
  multipleStatements: true,
};

function pedir(puerto, ruta, cuerpo) {
  return new Promise((resolver, rechazar) => {
    const texto = JSON.stringify(cuerpo);
    const req = http.request({ host: '127.0.0.1', port: puerto, method: 'POST', path: ruta,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(texto) } }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => resolver({ estado: res.statusCode, json: JSON.parse(Buffer.concat(partes).toString('utf8') || 'null') }));
    });
    req.on('error', rechazar);
    req.end(texto);
  });
}

test('MySQL real: registro e inicio de sesion', async (t) => {
  // 1) Conectar al servidor; si no hay MySQL, se omite todo.
  let admin;
  try {
    admin = await mysql.createConnection(configuracion);
  } catch (error) {
    t.skip(`No hay un servidor MySQL disponible (${error.code}): pruebas omitidas.`);
    return;
  }

  // 2) Crear la base temporal con el mismo script que usa el proyecto.
  const sql = fs.readFileSync(path.join(__dirname, '..', 'base_datos.sql'), 'utf8').replace(/servicio_autenticacion/g, BASE_PRUEBA);
  await admin.query(`DROP DATABASE IF EXISTS ${BASE_PRUEBA}`);
  await admin.query(sql);

  const { crearApp } = require('../src/app');
  const RepositorioUsuarios = require('../src/RepositorioUsuarios');
  const { cerrarConexion } = require('../src/conexion');
  const servidor = crearApp(new RepositorioUsuarios()).listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  const puerto = servidor.address().port;

  t.after(async () => {
    servidor.close();
    await cerrarConexion();
    await admin.query(`DROP DATABASE IF EXISTS ${BASE_PRUEBA}`);
    await admin.end();
  });

  await t.test('registro: guarda el usuario en la tabla con la contrasena como hash', async () => {
    const r = await pedir(puerto, '/api/registro', { usuario: 'Jander', contrasena: 'Clave12345' });
    assert.equal(r.estado, 201);
    const [filas] = await admin.query(`SELECT usuario, contrasena_hash, fecha_registro FROM ${BASE_PRUEBA}.usuario`);
    assert.equal(filas.length, 1);
    assert.equal(filas[0].usuario, 'jander');                       // se guarda en minusculas
    assert.notEqual(filas[0].contrasena_hash, 'Clave12345');         // nunca en texto plano
    assert.match(filas[0].contrasena_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.ok(filas[0].fecha_registro);                              // la fecha la pone MySQL
  });

  await t.test('registro repetido: la restriccion UNIQUE de MySQL devuelve 409', async () => {
    const r = await pedir(puerto, '/api/registro', { usuario: 'JANDER', contrasena: 'OtraClave123' });
    assert.equal(r.estado, 409);
    const [[{ total }]] = await admin.query(`SELECT COUNT(*) AS total FROM ${BASE_PRUEBA}.usuario`);
    assert.equal(total, 1);
  });

  await t.test('login correcto: 200 "Autenticación satisfactoria"', async () => {
    const r = await pedir(puerto, '/api/login', { usuario: 'jander', contrasena: 'Clave12345' });
    assert.equal(r.estado, 200);
    assert.equal(r.json.mensaje, 'Autenticación satisfactoria');
  });

  await t.test('login con contrasena incorrecta o usuario inexistente: 401 con el mismo mensaje', async () => {
    const mala = await pedir(puerto, '/api/login', { usuario: 'jander', contrasena: 'Incorrecta1' });
    const inexistente = await pedir(puerto, '/api/login', { usuario: 'fantasma', contrasena: 'Incorrecta1' });
    assert.equal(mala.estado, 401);
    assert.equal(mala.json.error, 'Error en la autenticación');
    assert.deepEqual(inexistente, mala);
  });

  await t.test('inyeccion SQL en el login: no da acceso y la tabla sigue intacta', async () => {
    const r = await pedir(puerto, '/api/login', { usuario: "jander' OR '1'='1' -- ", contrasena: "x' OR '1'='1" });
    assert.equal(r.estado, 401);
    const [[{ total }]] = await admin.query(`SELECT COUNT(*) AS total FROM ${BASE_PRUEBA}.usuario`);
    assert.equal(total, 1);
  });

  await t.test('los datos persisten: un servicio nuevo reconoce al usuario ya registrado', async () => {
    const segundo = crearApp(new RepositorioUsuarios()).listen(0, '127.0.0.1');
    await new Promise((r) => segundo.once('listening', r));
    try {
      const r = await pedir(segundo.address().port, '/api/login', { usuario: 'jander', contrasena: 'Clave12345' });
      assert.equal(r.estado, 200);
    } finally {
      segundo.close();
    }
  });

  await t.test('restriccion CHECK de la base: rechaza un usuario de menos de 4 caracteres directo en SQL', async () => {
    await assert.rejects(
      admin.query(`INSERT INTO ${BASE_PRUEBA}.usuario (usuario, contrasena_hash) VALUES ('abc', 'x:y')`),
      (error) => error.code === 'ER_CHECK_CONSTRAINT_VIOLATED'
    );
  });
});
