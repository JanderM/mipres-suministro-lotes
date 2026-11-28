/* =========================================================================
   app.js  -  Configuracion de la aplicacion Express (API de lotes)
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Arma las tres capas (equivale a la configuracion de Spring Boot):

        Peticion HTTP
            |
     LoteControlador  (api/LoteControlador.js)   <- capa web (REST)
            |
       LoteServicio   (api/LoteServicio.js)      <- reglas de negocio
            |
     LoteRepositorio  (api/LoteRepositorio.js)   <- acceso a la base de datos

   Los repositorios se reciben como parametros (inyeccion de dependencias),
   asi las pruebas pueden usar repositorios en memoria.
   ========================================================================= */
'use strict';
const path = require('path');
const express = require('express');
const { LoteServicio, ErrorNegocio } = require('./LoteServicio');
const { crearRouterLotes } = require('./LoteControlador');

function crearApp(loteRepositorio, operadorRepositorio) {
  const app = express();
  app.disable('x-powered-by'); // no revelar que se usa Express
  app.use(express.json({ limit: '100kb' })); // interpreta el cuerpo JSON

  const loteServicio = new LoteServicio(loteRepositorio, operadorRepositorio);
  app.use('/api/lotes', crearRouterLotes(loteServicio));

  // Pagina de la consola web (api/public): sirve index.html, estilos y script.
  app.use(express.static(path.join(__dirname, 'public')));

  // Ruta no encontrada
  app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  // Middleware de errores (equivale a @ControllerAdvice): siempre responde JSON.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof ErrorNegocio) {
      return res.status(error.codigoHttp).json({ error: error.message, detalles: error.detalles });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'El cuerpo no es un JSON valido', detalles: [] });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'El cuerpo es demasiado grande', detalles: [] });
    }
    console.error('[API lotes] Error inesperado:', error.message);
    return res.status(500).json({ error: 'Error interno del servidor', detalles: [] });
  });

  return app;
}

module.exports = { crearApp };
