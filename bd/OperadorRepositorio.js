/* =========================================================================
   OperadorRepositorio.js  -  Codificacion del modulo "operador"
   Evidencia GA7-220501096-AA2-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Toma como referencia los artefactos ya construidos del proyecto:
     - Diagrama de clases y MER (GA5-220501095-AA1-EV01, GA6-220501096-AA1-EV01/02)
     - Diseno front-end (GA6-220501096-AA4-EV03, vista "Registro de operador")
     - Informe tecnico de plan de trabajo (GA7-220501096-AA1-EV01): Git + GitHub
     - Estandares de codificacion (GA7-220501096-AA1-EV02): camelCase para
       variables/metodos, PascalCase para clases, carpetas en minuscula.

   Funcionalidades pedidas por la guia: insercion, consulta, actualizacion
   y eliminacion (CRUD) sobre la tabla `operador` de la base de datos
   mipres_lotes, usando el equivalente de JDBC para Node.js (mysql2).
   ========================================================================= */
'use strict';
const crypto = require('crypto');
const { obtenerPool } = require('./conexion');

const LONGITUD_SAL = 16;

// Nunca se guarda la contrasena en texto plano: se guarda su hash con sal.
function calcularHashContrasena(contrasena) {
  const sal = crypto.randomBytes(LONGITUD_SAL).toString('hex');
  const hash = crypto.scryptSync(contrasena, sal, 64).toString('hex');
  return `${sal}:${hash}`;
}

class OperadorRepositorio {
  constructor() {
    this.pool = obtenerPool();
  }

  /* ---------- Insercion (CREATE) ---------- */
  async crear(operador) {
    const contrasenaHash = calcularHashContrasena(operador.contrasena);
    const [resultado] = await this.pool.execute(
      `INSERT INTO operador
         (usuario, contrasena_hash, nombres, apellidos, tipo_documento, numero_documento, fecha_nacimiento)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        operador.usuario,
        contrasenaHash,
        operador.nombres,
        operador.apellidos,
        operador.tipoDocumento,
        operador.numeroDocumento,
        operador.fechaNacimiento,
      ]
    );
    return resultado.insertId;
  }

  /* ---------- Consulta (READ) ---------- */
  async consultarTodos({ soloActivos = true } = {}) {
    const sql = soloActivos
      ? 'SELECT id_operador, usuario, nombres, apellidos, tipo_documento, numero_documento, fecha_nacimiento, activo, fecha_creacion FROM operador WHERE activo = 1 ORDER BY apellidos, nombres'
      : 'SELECT id_operador, usuario, nombres, apellidos, tipo_documento, numero_documento, fecha_nacimiento, activo, fecha_creacion FROM operador ORDER BY apellidos, nombres';
    const [filas] = await this.pool.query(sql);
    return filas;
  }

  async consultarPorId(idOperador) {
    const [filas] = await this.pool.execute(
      'SELECT id_operador, usuario, nombres, apellidos, tipo_documento, numero_documento, fecha_nacimiento, activo, fecha_creacion FROM operador WHERE id_operador = ?',
      [idOperador]
    );
    return filas[0] || null;
  }

  /* ---------- Actualizacion (UPDATE) ---------- */
  async actualizar(idOperador, cambios) {
    const [resultado] = await this.pool.execute(
      `UPDATE operador
          SET nombres = ?, apellidos = ?, tipo_documento = ?, numero_documento = ?, fecha_nacimiento = ?
        WHERE id_operador = ?`,
      [
        cambios.nombres,
        cambios.apellidos,
        cambios.tipoDocumento,
        cambios.numeroDocumento,
        cambios.fechaNacimiento,
        idOperador,
      ]
    );
    return resultado.affectedRows > 0;
  }

  /* ---------- Eliminacion (DELETE) ----------
     Se usa eliminacion logica (activo = 0) en vez de borrar la fila: la
     tabla "lote" tiene una llave foranea hacia operador con
     ON DELETE RESTRICT (ver GA6-220501096-AA2-EV03), asi que borrar un
     operador con lotes asociados fallaria; ademas conviene conservar el
     historial de quien registro cada lote. */
  async eliminar(idOperador) {
    const [resultado] = await this.pool.execute(
      'UPDATE operador SET activo = 0 WHERE id_operador = ?',
      [idOperador]
    );
    return resultado.affectedRows > 0;
  }
}

module.exports = OperadorRepositorio;
