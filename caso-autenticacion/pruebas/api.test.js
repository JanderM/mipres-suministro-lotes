/* =========================================================================
   api.test.js  -  Pruebas del servicio web (registro e inicio de sesion)
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Levanta el servicio Express de verdad (puerto temporal) y le envia
   peticiones HTTP reales. Usa el repositorio en memoria (sin base de datos).
   ========================================================================= */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { crearApp } = require('../src/app');
const RepositorioUsuariosMemoria = require('../src/RepositorioUsuariosMemoria');
const LimitadorIntentos = require('../src/LimitadorIntentos');

// Cliente HTTP minimo: devuelve { estado, json, cabeceras }.
function pedir(puerto, metodo, ruta, cuerpo, { crudo = false, tipo = 'application/json' } = {}) {
  return new Promise((resolver, rechazar) => {
    const texto = cuerpo === undefined ? '' : (crudo ? cuerpo : JSON.stringify(cuerpo));
    const cabeceras = texto ? { 'Content-Type': tipo, 'Content-Length': Buffer.byteLength(texto) } : {};
    const req = http.request({ host: '127.0.0.1', port: puerto, method: metodo, path: ruta, headers: cabeceras }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => {
        const bruto = Buffer.concat(partes).toString('utf8');
        let json = null;
        try { json = bruto ? JSON.parse(bruto) : null; } catch (e) { /* no era JSON */ }
        resolver({ estado: res.statusCode, json, bruto, cabeceras: res.headers });
      });
    });
    req.on('error', rechazar);
    req.end(texto);
  });
}

// Crea un servidor nuevo para cada grupo de pruebas.
async function iniciar(limitador) {
  const repositorio = new RepositorioUsuariosMemoria();
  const servidor = crearApp(repositorio, limitador).listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  return { repositorio, servidor, puerto: servidor.address().port };
}

const registro = (puerto, datos) => pedir(puerto, 'POST', '/api/registro', datos);
const login = (puerto, datos) => pedir(puerto, 'POST', '/api/login', datos);

test('REGISTRO', async (t) => {
  const { repositorio, servidor, puerto } = await iniciar();
  t.after(() => servidor.close());

  await t.test('un registro valido responde 201 y "Registro exitoso"', async () => {
    const r = await registro(puerto, { usuario: 'jander', contrasena: 'Clave12345' });
    assert.equal(r.estado, 201);
    assert.equal(r.json.mensaje, 'Registro exitoso');
    assert.equal(r.json.usuario, 'jander');
  });

  await t.test('la contrasena se guarda como hash, nunca en texto plano', async () => {
    const fila = await repositorio.buscarPorUsuario('jander');
    assert.notEqual(fila.contrasena_hash, 'Clave12345');
    assert.match(fila.contrasena_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  await t.test('la respuesta no incluye la contrasena ni su hash', async () => {
    const r = await registro(puerto, { usuario: 'maria.lopez', contrasena: 'Segura2026' });
    assert.ok(!r.bruto.includes('Segura2026'));
    assert.ok(!/hash/i.test(r.bruto));
  });

  await t.test('un usuario repetido responde 409', async () => {
    const r = await registro(puerto, { usuario: 'jander', contrasena: 'OtraClave123' });
    assert.equal(r.estado, 409);
    assert.equal(r.json.error, 'El usuario ya esta registrado');
  });

  await t.test('el usuario no distingue mayusculas ni espacios en los bordes', async () => {
    const r = await registro(puerto, { usuario: '  JANDER ', contrasena: 'OtraClave123' });
    assert.equal(r.estado, 409);
  });

  await t.test('rechaza datos invalidos con 400 y explica cada error', async () => {
    const casos = [
      [{}, 'cuerpo vacio'],
      [{ usuario: 'abc', contrasena: 'Clave12345' }, 'usuario muy corto'],
      [{ usuario: 'a'.repeat(31), contrasena: 'Clave12345' }, 'usuario muy largo'],
      [{ usuario: 'nombre con espacios', contrasena: 'Clave12345' }, 'usuario con espacios'],
      [{ usuario: 'a<b>c@d', contrasena: 'Clave12345' }, 'usuario con caracteres especiales'],
      [{ usuario: 'nuevo01', contrasena: 'Corta1' }, 'contrasena muy corta'],
      [{ usuario: 'nuevo02', contrasena: 'x'.repeat(129) }, 'contrasena muy larga'],
      [{ usuario: 'nuevo03', contrasena: 'soloLetrasAqui' }, 'contrasena sin numero'],
      [{ usuario: 'nuevo04', contrasena: '1234567890' }, 'contrasena sin letra'],
      [{ usuario: 123456, contrasena: 'Clave12345' }, 'usuario no es texto'],
      [{ usuario: 'nuevo05', contrasena: 12345678 }, 'contrasena no es texto'],
      [{ usuario: null, contrasena: null }, 'valores nulos'],
    ];
    for (const [cuerpo, descripcion] of casos) {
      const r = await registro(puerto, cuerpo);
      assert.equal(r.estado, 400, descripcion);
      assert.ok(Array.isArray(r.json.detalles) && r.json.detalles.length > 0, descripcion);
    }
  });

  await t.test('una inyeccion SQL en el usuario se rechaza como dato invalido', async () => {
    const r = await registro(puerto, { usuario: "admin' OR '1'='1", contrasena: 'Clave12345' });
    assert.equal(r.estado, 400);
  });

  await t.test('un JSON mal formado responde 400', async () => {
    const r = await pedir(puerto, 'POST', '/api/registro', '{no es json', { crudo: true });
    assert.equal(r.estado, 400);
    assert.match(r.json.error, /JSON/);
  });

  await t.test('un cuerpo demasiado grande responde 413', async () => {
    const r = await pedir(puerto, 'POST', '/api/registro', JSON.stringify({ usuario: 'x'.repeat(20000) }), { crudo: true });
    assert.equal(r.estado, 413);
  });
});

test('INICIO DE SESION', async (t) => {
  const { servidor, puerto } = await iniciar(new LimitadorIntentos({ maximoFallos: 3, ventanaMs: 60000 }));
  t.after(() => servidor.close());
  await registro(puerto, { usuario: 'jander', contrasena: 'Clave12345' });

  await t.test('credenciales correctas: 200 y "Autenticación satisfactoria"', async () => {
    const r = await login(puerto, { usuario: 'jander', contrasena: 'Clave12345' });
    assert.equal(r.estado, 200);
    assert.equal(r.json.mensaje, 'Autenticación satisfactoria');
    assert.equal(r.json.usuario, 'jander');
  });

  await t.test('el usuario se acepta sin importar mayusculas', async () => {
    const r = await login(puerto, { usuario: 'JANDER', contrasena: 'Clave12345' });
    assert.equal(r.estado, 200);
  });

  await t.test('la contrasena SI distingue mayusculas', async () => {
    const r = await login(puerto, { usuario: 'jander', contrasena: 'clave12345' });
    assert.equal(r.estado, 401);
  });

  await t.test('contrasena incorrecta: 401 y "Error en la autenticación"', async () => {
    const r = await login(puerto, { usuario: 'jander', contrasena: 'Equivocada1' });
    assert.equal(r.estado, 401);
    assert.equal(r.json.error, 'Error en la autenticación');
  });

  await t.test('usuario inexistente: la MISMA respuesta que contrasena incorrecta', async () => {
    const mala = await login(puerto, { usuario: 'jander', contrasena: 'Equivocada1' });
    const inexistente = await login(puerto, { usuario: 'nadie99', contrasena: 'Equivocada1' });
    assert.equal(inexistente.estado, 401);
    assert.deepEqual(inexistente.json, mala.json);
  });

  await t.test('datos faltantes o de tipo incorrecto: 400', async () => {
    for (const cuerpo of [{}, { usuario: 'jander' }, { contrasena: 'Clave12345' }, { usuario: '', contrasena: 'x' },
      { usuario: 'jander', contrasena: '' }, { usuario: ['jander'], contrasena: 'Clave12345' }, { usuario: 'jander', contrasena: { $ne: '' } }]) {
      const r = await login(puerto, cuerpo);
      assert.equal(r.estado, 400, JSON.stringify(cuerpo));
    }
  });

  await t.test('una inyeccion SQL como contrasena no da acceso', async () => {
    const r = await login(puerto, { usuario: "jander' OR '1'='1", contrasena: "' OR '1'='1" });
    assert.equal(r.estado, 401);
  });

  await t.test('las respuestas no se guardan en cache (Cache-Control: no-store)', async () => {
    const r = await login(puerto, { usuario: 'jander', contrasena: 'Clave12345' });
    assert.equal(r.cabeceras['cache-control'], 'no-store');
    assert.equal(r.cabeceras['x-powered-by'], undefined);
  });

  await t.test('tras varios intentos fallidos el servicio bloquea con 429 y Retry-After', async () => {
    const intento = () => login(puerto, { usuario: 'bloqueado', contrasena: 'Equivocada1' });
    for (let i = 0; i < 3; i += 1) assert.equal((await intento()).estado, 401);
    const bloqueado = await intento();
    assert.equal(bloqueado.estado, 429);
    assert.ok(Number(bloqueado.cabeceras['retry-after']) > 0);
  });

  await t.test('un inicio de sesion correcto reinicia el conteo de fallos', async () => {
    // Usuario propio de esta prueba: el limitador cuenta por usuario y direccion IP.
    await registro(puerto, { usuario: 'ana01', contrasena: 'Clave12345' });
    await login(puerto, { usuario: 'ana01', contrasena: 'mala1111' });
    await login(puerto, { usuario: 'ana01', contrasena: 'mala2222' });
    assert.equal((await login(puerto, { usuario: 'ana01', contrasena: 'Clave12345' })).estado, 200);
    await login(puerto, { usuario: 'ana01', contrasena: 'mala3333' });
    await login(puerto, { usuario: 'ana01', contrasena: 'mala4444' });
    // 2 fallos despues del reinicio (maximo 3): todavia puede entrar.
    assert.equal((await login(puerto, { usuario: 'ana01', contrasena: 'Clave12345' })).estado, 200);
  });
});

test('OTRAS RUTAS', async (t) => {
  const { servidor, puerto } = await iniciar();
  t.after(() => servidor.close());

  await t.test('ruta desconocida: 404 en JSON', async () => {
    const r = await pedir(puerto, 'GET', '/api/otra');
    assert.equal(r.estado, 404);
    assert.equal(r.json.error, 'Ruta no encontrada');
  });

  await t.test('GET a /api/login no existe (solo POST)', async () => {
    const r = await pedir(puerto, 'GET', '/api/login');
    assert.equal(r.estado, 404);
  });
});
