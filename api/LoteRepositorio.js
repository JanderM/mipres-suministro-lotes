/* =========================================================================
   LoteRepositorio.js  -  Capa de acceso a datos del modulo "lote"
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Es el equivalente de un @Repository de Spring: solo habla con la base
   de datos (tabla `lote` de mipres_lotes, ver GA6-220501096-AA2-EV02/EV03)
   y no contiene reglas de negocio. Usa mysql2 con sentencias
   parametrizadas (?) para evitar inyeccion SQL.

   Estandares de codificacion (GA7-220501096-AA1-EV02): camelCase para
   variables y metodos, PascalCase para clases, carpetas en minuscula.
   ========================================================================= */
'use strict';
const { obtenerPool } = require('../bd/conexion');

// Columnas que se devuelven siempre (evita repetir el SELECT).
const COLUMNAS =
  'id_lote, id_operador, nombre_archivo, formato, modo_prueba, fecha_ejecucion, ' +
  'total_filas, exitosos, fallidos, con_error';

class LoteRepositorio {
  constructor() {
    // El pool de conexiones es compartido con el modulo de operadores.
    this.pool = obtenerPool();
  }

  /* ---------- Insercion (CREATE) ---------- */
  async crear(lote) {
    const [resultado] = await this.pool.execute(
      `INSERT INTO lote
         (id_operador, nombre_archivo, formato, modo_prueba, total_filas, exitosos, fallidos, con_error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lote.idOperador,
        lote.nombreArchivo,
        lote.formato,
        lote.modoPrueba ? 1 : 0,
        lote.totalFilas,
        lote.exitosos,
        lote.fallidos,
        lote.conError,
      ]
    );
    return resultado.insertId;
  }

  /* ---------- Consulta (READ) ---------- */
  // Filtros opcionales: idOperador y formato. Los mas recientes primero.
  async consultarTodos({ idOperador = null, formato = null } = {}) {
    const condiciones = [];
    const parametros = [];
    if (idOperador !== null) {
      condiciones.push('id_operador = ?');
      parametros.push(idOperador);
    }
    if (formato !== null) {
      condiciones.push('formato = ?');
      parametros.push(formato);
    }
    const where = condiciones.length > 0 ? 'WHERE ' + condiciones.join(' AND ') : '';
    const [filas] = await this.pool.execute(
      `SELECT ${COLUMNAS} FROM lote ${where} ORDER BY fecha_ejecucion DESC, id_lote DESC`,
      parametros
    );
    return filas;
  }

  async consultarPorId(idLote) {
    const [filas] = await this.pool.execute(`SELECT ${COLUMNAS} FROM lote WHERE id_lote = ?`, [idLote]);
    return filas[0] || null;
  }

  /* ---------- Actualizacion (UPDATE) ---------- */
  async actualizar(idLote, cambios) {
    const [resultado] = await this.pool.execute(
      `UPDATE lote
          SET nombre_archivo = ?, formato = ?, modo_prueba = ?,
              total_filas = ?, exitosos = ?, fallidos = ?, con_error = ?
        WHERE id_lote = ?`,
      [
        cambios.nombreArchivo,
        cambios.formato,
        cambios.modoPrueba ? 1 : 0,
        cambios.totalFilas,
        cambios.exitosos,
        cambios.fallidos,
        cambios.conError,
        idLote,
      ]
    );
    return resultado.affectedRows > 0;
  }

  /* ---------- Eliminacion (DELETE) ----------
     Borrado fisico: en la base de datos, los registros del lote se eliminan
     tambien (llave foranea ON DELETE CASCADE, ver estructura.sql). */
  async eliminar(idLote) {
    const [resultado] = await this.pool.execute('DELETE FROM lote WHERE id_lote = ?', [idLote]);
    return resultado.affectedRows > 0;
  }
}

module.exports = LoteRepositorio;
