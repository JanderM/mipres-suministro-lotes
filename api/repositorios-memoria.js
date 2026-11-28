/* =========================================================================
   repositorios-memoria.js  -  Repositorios de prueba que guardan en memoria
   Evidencia GA7-220501096-AA3-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Tienen la MISMA interfaz que los repositorios reales (LoteRepositorio.js y
   bd/OperadorRepositorio.js), pero guardan los datos en memoria en vez de
   MySQL. Se usan en las pruebas automaticas y en el modo demostracion,
   porque en este equipo no hay un servidor MySQL instalado.
   Al cerrar el programa, los datos se pierden.
   ========================================================================= */
'use strict';

class OperadorEnMemoria {
  constructor(filas) {
    this.filas = filas || [
      { id_operador: 1, usuario: 'jmesa01', activo: 1 },
      { id_operador: 2, usuario: 'inactivo', activo: 0 },
    ];
  }

  async consultarPorId(idOperador) {
    return this.filas.find((f) => f.id_operador === idOperador) || null;
  }
}

class LoteEnMemoria {
  constructor(filasIniciales) {
    this.filas = [];
    this.siguienteId = 1;
    (filasIniciales || []).forEach((lote) => this.agregar(lote, lote.fechaEjecucion));
  }

  // Inserta una fila (la usan crear() y los datos de ejemplo).
  agregar(l, fechaEjecucion) {
    const fila = {
      id_lote: this.siguienteId++,
      id_operador: l.idOperador,
      nombre_archivo: l.nombreArchivo,
      formato: l.formato,
      modo_prueba: l.modoPrueba ? 1 : 0,
      fecha_ejecucion: fechaEjecucion || new Date().toISOString().slice(0, 19).replace('T', ' '),
      total_filas: l.totalFilas,
      exitosos: l.exitosos,
      fallidos: l.fallidos,
      con_error: l.conError,
    };
    this.filas.push(fila);
    return fila.id_lote;
  }

  async crear(lote) {
    return this.agregar(lote);
  }

  async consultarTodos({ idOperador = null, formato = null } = {}) {
    return this.filas
      .filter((f) => (idOperador === null || f.id_operador === idOperador) && (formato === null || f.formato === formato))
      .slice()
      .reverse(); // mas recientes primero
  }

  async consultarPorId(idLote) {
    return this.filas.find((f) => f.id_lote === idLote) || null;
  }

  async actualizar(idLote, c) {
    const fila = this.filas.find((f) => f.id_lote === idLote);
    if (!fila) return false;
    Object.assign(fila, {
      nombre_archivo: c.nombreArchivo, formato: c.formato, modo_prueba: c.modoPrueba ? 1 : 0,
      total_filas: c.totalFilas, exitosos: c.exitosos, fallidos: c.fallidos, con_error: c.conError,
    });
    return true;
  }

  async eliminar(idLote) {
    const antes = this.filas.length;
    this.filas = this.filas.filter((f) => f.id_lote !== idLote);
    return this.filas.length < antes;
  }
}

module.exports = { OperadorEnMemoria, LoteEnMemoria };
