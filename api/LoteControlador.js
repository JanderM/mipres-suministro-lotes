/* =========================================================================
   LoteControlador.js  -  Capa web (API REST) del modulo "lote"
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Framework: Express (el framework web mas usado de Node.js).
   Es el equivalente de un @RestController de Spring Boot:

     Spring Boot                          Express (este archivo)
     -----------------------------------  --------------------------------
     @RestController @RequestMapping      express.Router()
     @GetMapping("/{id}")                 router.get('/:id', ...)
     @PostMapping                         router.post('/', ...)
     @PutMapping("/{id}")                 router.put('/:id', ...)
     @DeleteMapping("/{id}")              router.delete('/:id', ...)
     @RequestBody                         req.body (express.json())
     @PathVariable / @RequestParam        req.params / req.query
     @ControllerAdvice (errores)          middleware de errores (app.js)

   El controlador solo traduce HTTP <-> servicio: no tiene reglas de
   negocio ni SQL.
   ========================================================================= */
'use strict';
const express = require('express');

// Envuelve un manejador asincrono para que cualquier error llegue al
// middleware de errores (Express 4 no captura las promesas rechazadas).
const manejarAsincrono = (manejador) => (req, res, next) =>
  Promise.resolve(manejador(req, res, next)).catch(next);

function crearRouterLotes(loteServicio) {
  const router = express.Router();

  // GET /api/lotes?idOperador=1&formato=CSV  -> lista (con filtros opcionales)
  router.get('/', manejarAsincrono(async (req, res) => {
    const lotes = await loteServicio.listar(req.query);
    res.status(200).json({ total: lotes.length, lotes });
  }));

  // GET /api/lotes/:id  -> un lote
  router.get('/:id', manejarAsincrono(async (req, res) => {
    res.status(200).json(await loteServicio.obtener(req.params.id));
  }));

  // POST /api/lotes  -> crea un lote (201 + cabecera Location)
  router.post('/', manejarAsincrono(async (req, res) => {
    const lote = await loteServicio.crear(req.body);
    res.status(201).location(`/api/lotes/${lote.id_lote}`).json(lote);
  }));

  // PUT /api/lotes/:id  -> actualiza un lote
  router.put('/:id', manejarAsincrono(async (req, res) => {
    res.status(200).json(await loteServicio.actualizar(req.params.id, req.body));
  }));

  // DELETE /api/lotes/:id  -> elimina un lote (204 sin contenido)
  router.delete('/:id', manejarAsincrono(async (req, res) => {
    await loteServicio.eliminar(req.params.id);
    res.status(204).end();
  }));

  return router;
}

module.exports = { crearRouterLotes };
