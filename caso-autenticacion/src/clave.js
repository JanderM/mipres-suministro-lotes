/* =========================================================================
   clave.js  -  Manejo seguro de contrasenas (hash con sal)
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Una contrasena nunca se guarda tal como la escribe la persona. Se guarda
   su "hash": un resultado que no se puede convertir de nuevo en la contrasena.
   - Se usa scrypt (algoritmo disenado para contrasenas, incluido en Node.js).
   - Cada contrasena lleva una "sal" aleatoria, asi dos personas con la misma
     contrasena tienen hashes distintos.
   - Formato guardado:  "sal:hash"  (ambos en hexadecimal).
   - La comparacion usa timingSafeEqual para que el tiempo de respuesta no
     revele cuantos caracteres coincidieron.
   ========================================================================= */
'use strict';
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt); // version asincrona: no bloquea el servidor
const LONGITUD_SAL = 16;
const LONGITUD_HASH = 64;

// Crea el texto "sal:hash" que se guarda en la base de datos.
async function generarHash(contrasena) {
  const sal = crypto.randomBytes(LONGITUD_SAL).toString('hex');
  const hash = (await scrypt(contrasena, sal, LONGITUD_HASH)).toString('hex');
  return `${sal}:${hash}`;
}

// Devuelve true si la contrasena coincide con el hash guardado.
async function verificarContrasena(contrasena, almacenado) {
  const [sal, hashGuardado] = String(almacenado).split(':');
  if (!sal || !hashGuardado) return false;
  const calculado = await scrypt(contrasena, sal, LONGITUD_HASH);
  const esperado = Buffer.from(hashGuardado, 'hex');
  return esperado.length === calculado.length && crypto.timingSafeEqual(calculado, esperado);
}

// Hash de relleno: se compara contra el cuando el usuario NO existe, para que
// responder "usuario inexistente" tarde lo mismo que responder "contrasena
// incorrecta" (evita que alguien descubra que usuarios existen midiendo tiempos).
const HASH_DE_RELLENO = generarHash('relleno-sin-uso');

module.exports = { generarHash, verificarContrasena, HASH_DE_RELLENO };
