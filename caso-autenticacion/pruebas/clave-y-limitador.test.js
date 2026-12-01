/* =========================================================================
   clave-y-limitador.test.js  -  Pruebas de las piezas de seguridad
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   Se ejecutan con:  npm test   (usa el ejecutor de pruebas incluido en Node.js)
   ========================================================================= */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { generarHash, verificarContrasena } = require('../src/clave');
const LimitadorIntentos = require('../src/LimitadorIntentos');

test('el hash no contiene la contrasena y tiene el formato sal:hash', async () => {
  const almacenado = await generarHash('Clave12345');
  assert.match(almacenado, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.ok(!almacenado.includes('Clave12345'));
});

test('dos hashes de la misma contrasena son distintos (sal aleatoria)', async () => {
  assert.notEqual(await generarHash('Clave12345'), await generarHash('Clave12345'));
});

test('verificarContrasena acepta la correcta y rechaza la incorrecta', async () => {
  const almacenado = await generarHash('Clave12345');
  assert.equal(await verificarContrasena('Clave12345', almacenado), true);
  assert.equal(await verificarContrasena('clave12345', almacenado), false);
  assert.equal(await verificarContrasena('', almacenado), false);
});

test('verificarContrasena rechaza un hash guardado danado', async () => {
  assert.equal(await verificarContrasena('x', 'texto-sin-formato'), false);
  assert.equal(await verificarContrasena('x', ''), false);
});

test('el limitador bloquea al llegar al maximo de fallos y avisa cuanto esperar', () => {
  const reloj = { t: 0 };
  const limitador = new LimitadorIntentos({ maximoFallos: 3, ventanaMs: 60000, ahora: () => reloj.t });
  assert.equal(limitador.segundosDeBloqueo('a'), 0);
  limitador.registrarFallo('a'); limitador.registrarFallo('a');
  assert.equal(limitador.segundosDeBloqueo('a'), 0); // 2 fallos: aun puede intentar
  limitador.registrarFallo('a');
  assert.equal(limitador.segundosDeBloqueo('a'), 60); // 3 fallos: bloqueado
  reloj.t = 20000;
  assert.equal(limitador.segundosDeBloqueo('a'), 40);
});

test('el bloqueo termina cuando pasa la ventana de tiempo', () => {
  const reloj = { t: 0 };
  const limitador = new LimitadorIntentos({ maximoFallos: 2, ventanaMs: 1000, ahora: () => reloj.t });
  limitador.registrarFallo('a'); limitador.registrarFallo('a');
  assert.ok(limitador.segundosDeBloqueo('a') > 0);
  reloj.t = 1001;
  assert.equal(limitador.segundosDeBloqueo('a'), 0);
});

test('las claves son independientes y reiniciar borra los fallos', () => {
  const limitador = new LimitadorIntentos({ maximoFallos: 1 });
  limitador.registrarFallo('a');
  assert.ok(limitador.segundosDeBloqueo('a') > 0);
  assert.equal(limitador.segundosDeBloqueo('b'), 0);
  limitador.reiniciar('a');
  assert.equal(limitador.segundosDeBloqueo('a'), 0);
});
