/* =========================================================================
   RepositorioUsuariosMemoria.js  -  Repositorio que guarda en memoria
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   Tiene la MISMA interfaz que RepositorioUsuarios (MySQL). Sirve para las
   pruebas rapidas y para el modo demostracion (npm run demo), sin base de
   datos. Los datos se pierden al cerrar el programa.
   ========================================================================= */
'use strict';

class RepositorioUsuariosMemoria {
  constructor() {
    this.filas = [];
    this.siguienteId = 1;
  }

  async crear(usuario, contrasenaHash) {
    if (this.filas.some((f) => f.usuario === usuario)) {
      const error = new Error('Duplicate entry');
      error.code = 'ER_DUP_ENTRY'; // mismo codigo que usa MySQL
      throw error;
    }
    const fila = { id_usuario: this.siguienteId++, usuario, contrasena_hash: contrasenaHash };
    this.filas.push(fila);
    return fila.id_usuario;
  }

  async buscarPorUsuario(usuario) {
    return this.filas.find((f) => f.usuario === usuario) || null;
  }
}

module.exports = RepositorioUsuariosMemoria;
