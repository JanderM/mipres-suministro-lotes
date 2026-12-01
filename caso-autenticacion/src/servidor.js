/* =========================================================================
   servidor.js  -  Arranque del servicio web de registro e inicio de sesion
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Uso:
     npm start          con MySQL (base servicio_autenticacion, ver base_datos.sql)
     npm run demo       sin base de datos (usuarios en memoria)
   Puerto: 8090 (se cambia con la variable AUTH_PUERTO).
   ========================================================================= */
'use strict';
const { crearApp } = require('./app');

const PUERTO = Number(process.env.AUTH_PUERTO || 8090);
const usarMemoria = process.argv.includes('--memoria');

// El repositorio de MySQL solo se carga si se usa (asi el modo demo no necesita MySQL).
const repositorio = usarMemoria
  ? new (require('./RepositorioUsuariosMemoria'))()
  : new (require('./RepositorioUsuarios'))();

crearApp(repositorio).listen(PUERTO, '127.0.0.1', () => {
  console.log(`Servicio de autenticacion en http://localhost:${PUERTO}  (${usarMemoria ? 'MODO DEMO: usuarios en memoria' : 'MySQL'})`);
  console.log('  POST /api/registro   y   POST /api/login');
});
