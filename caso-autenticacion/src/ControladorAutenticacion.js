/* =========================================================================
   ControladorAutenticacion.js  -  Capa web (rutas HTTP) del servicio
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Define los dos servicios web del caso (Express):

     POST /api/registro   { "usuario": "...", "contrasena": "..." }
          -> 201 { mensaje: "Registro exitoso" }            (registrado)
          -> 400 datos invalidos | 409 el usuario ya existe

     POST /api/login      { "usuario": "...", "contrasena": "..." }
          -> 200 { mensaje: "Autenticación satisfactoria" }  (credenciales correctas)
          -> 401 { error: "Error en la autenticación" }      (credenciales incorrectas)
          -> 400 datos invalidos | 429 demasiados intentos fallidos

   El controlador solo traduce HTTP <-> servicio: no tiene reglas de negocio ni SQL.
   ========================================================================= */
'use strict';
const express = require('express');

// Express 4 no captura los errores de funciones async: este envoltorio los pasa al manejador de errores.
const manejarAsincrono = (manejador) => (req, res, next) =>
  Promise.resolve(manejador(req, res, next)).catch(next);

function crearRouterAutenticacion(servicio) {
  const router = express.Router();

  // Las respuestas de autenticacion no deben guardarse en la cache del navegador.
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/registro', manejarAsincrono(async (req, res) => {
    const resultado = await servicio.registrar(req.body);
    res.status(201).json(resultado);
  }));

  router.post('/login', manejarAsincrono(async (req, res) => {
    const resultado = await servicio.iniciarSesion(req.body, req.ip);
    res.status(200).json(resultado);
  }));

  return router;
}

module.exports = { crearRouterAutenticacion };
