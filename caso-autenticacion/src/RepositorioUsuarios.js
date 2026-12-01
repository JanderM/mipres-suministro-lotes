/* =========================================================================
   RepositorioUsuarios.js  -  Acceso a la tabla `usuario` en MySQL
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Capa de datos: solo habla con la base de datos (sin reglas de negocio).
   Usa sentencias parametrizadas (?) para evitar la inyeccion SQL.
   Interfaz (la misma del repositorio en memoria):
     crear(usuario, contrasenaHash)  -> id nuevo; lanza un error con code 'ER_DUP_ENTRY' si ya existe
     buscarPorUsuario(usuario)       -> { id_usuario, usuario, contrasena_hash } o null
   ========================================================================= */
'use strict';
const { obtenerPool } = require('./conexion');

class RepositorioUsuarios {
  constructor() {
    this.pool = obtenerPool();
  }

  async crear(usuario, contrasenaHash) {
    const [resultado] = await this.pool.execute(
      'INSERT INTO usuario (usuario, contrasena_hash) VALUES (?, ?)',
      [usuario, contrasenaHash]
    );
    return resultado.insertId;
  }

  async buscarPorUsuario(usuario) {
    const [filas] = await this.pool.execute(
      'SELECT id_usuario, usuario, contrasena_hash FROM usuario WHERE usuario = ?',
      [usuario]
    );
    return filas[0] || null;
  }
}

module.exports = RepositorioUsuarios;
