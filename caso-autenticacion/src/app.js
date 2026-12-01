/* =========================================================================
   app.js  -  Configuracion de la aplicacion Express
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Une las capas (peticion HTTP -> controlador -> servicio -> repositorio) y
   define el manejo de errores. Los repositorios y el limitador se reciben
   como parametros, asi las pruebas pueden usar versiones en memoria.
   ========================================================================= */
'use strict';
const express = require('express');
const { ServicioAutenticacion, ErrorServicio, MENSAJE_LOGIN_ERROR } = require('./ServicioAutenticacion');
const { crearRouterAutenticacion } = require('./ControladorAutenticacion');
const LimitadorIntentos = require('./LimitadorIntentos');

function crearApp(repositorio, limitador = new LimitadorIntentos()) {
  const app = express();
  app.disable('x-powered-by');             // no revelar la tecnologia usada
  app.use(express.json({ limit: '10kb' })); // interpreta JSON; limite de tamano del cuerpo

  const servicio = new ServicioAutenticacion(repositorio, limitador);
  app.use('/api', crearRouterAutenticacion(servicio));

  // Ruta no encontrada
  app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

  // Manejo de errores: siempre responde en JSON y nunca muestra detalles internos.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof ErrorServicio) {
      if (error.codigoHttp === 429) res.set('Retry-After', String(error.segundosEspera));
      const cuerpo = { error: error.message };
      if (error.detalles.length > 0) cuerpo.detalles = error.detalles;
      return res.status(error.codigoHttp).json(cuerpo);
    }
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo no es un JSON valido' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'El cuerpo es demasiado grande' });
    console.error('[servicio de autenticacion] Error inesperado:', error.message);
    return res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}

module.exports = { crearApp, MENSAJE_LOGIN_ERROR };
