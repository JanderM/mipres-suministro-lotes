/* =========================================================================
   LoteServicio.js  -  Capa de negocio del modulo "lote"
   Evidencia GA7-220501096-AA3-EV01 - Codificacion de modulos del software
   ---------------------------------------------------------------------
   Es el equivalente de un @Service de Spring: aqui estan las REGLAS DE
   NEGOCIO y las validaciones. No sabe nada de HTTP (eso es del
   controlador) ni de SQL (eso es del repositorio).

   Reglas (tomadas del diseno de la base de datos, estructura.sql):
     - formato: XLSX, CSV, TXT o ZIP
     - totales: enteros >= 0
     - exitosos + fallidos + conError no puede superar totalFilas
     - el operador del lote debe existir y estar activo
   ========================================================================= */
'use strict';

const FORMATOS_VALIDOS = ['XLSX', 'CSV', 'TXT', 'ZIP'];
const LONGITUD_MAXIMA_NOMBRE = 255;
const MAXIMO_FILAS = 1000000;
const MAXIMO_ID = 2147483647; // valor maximo de una columna INT de MySQL

// Error propio del negocio: el controlador lo convierte en un codigo HTTP.
class ErrorNegocio extends Error {
  constructor(mensaje, codigoHttp = 400, detalles = []) {
    super(mensaje);
    this.name = 'ErrorNegocio';
    this.codigoHttp = codigoHttp;
    this.detalles = detalles;
  }
}

// Convierte "7" o 7 en entero; devuelve null si no es un entero valido.
function aEnteroNoNegativo(valor) {
  // Solo se aceptan numeros o textos numericos (null, true, [] etc. no valen).
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  if (typeof valor === 'string' && !/^\d+$/.test(valor.trim())) return null;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 0 && numero <= MAXIMO_FILAS ? numero : null;
}

// Los identificadores (id de lote y de operador) son enteros positivos de hasta
// 2.147.483.647 (INT de MySQL); no se les aplica el limite de filas de un archivo.
function aIdValido(valor) {
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  if (typeof valor === 'string' && !/^\d+$/.test(valor.trim())) return null;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 && numero <= MAXIMO_ID ? numero : null;
}

class LoteServicio {
  // loteRepositorio y operadorRepositorio se reciben por el constructor
  // (inyeccion de dependencias, igual que en Spring).
  constructor(loteRepositorio, operadorRepositorio) {
    this.loteRepositorio = loteRepositorio;
    this.operadorRepositorio = operadorRepositorio;
  }

  /* Valida y normaliza el cuerpo recibido. Devuelve el lote limpio. */
  validarLote(cuerpo, { exigirOperador }) {
    const errores = [];
    const datos = cuerpo && typeof cuerpo === 'object' ? cuerpo : {};

    const nombreArchivo = typeof datos.nombreArchivo === 'string' ? datos.nombreArchivo.trim() : '';
    if (nombreArchivo.length === 0 || nombreArchivo.length > LONGITUD_MAXIMA_NOMBRE) {
      errores.push('nombreArchivo es obligatorio (maximo 255 caracteres).');
    } else if (/[\\/:*?"<>|\u0000-\u001f]/.test(nombreArchivo)) {
      errores.push('nombreArchivo contiene caracteres no permitidos.');
    }

    const formato = typeof datos.formato === 'string' ? datos.formato.trim().toUpperCase() : '';
    if (!FORMATOS_VALIDOS.includes(formato)) {
      errores.push('formato debe ser XLSX, CSV, TXT o ZIP.');
    }

    if (datos.modoPrueba !== undefined && typeof datos.modoPrueba !== 'boolean') {
      errores.push('modoPrueba debe ser true o false.');
    }

    const totalFilas = aEnteroNoNegativo(datos.totalFilas);
    const exitosos = aEnteroNoNegativo(datos.exitosos ?? 0);
    const fallidos = aEnteroNoNegativo(datos.fallidos ?? 0);
    const conError = aEnteroNoNegativo(datos.conError ?? 0);
    if (totalFilas === null) errores.push('totalFilas debe ser un entero entre 0 y 1000000.');
    if (exitosos === null) errores.push('exitosos debe ser un entero entre 0 y 1000000.');
    if (fallidos === null) errores.push('fallidos debe ser un entero entre 0 y 1000000.');
    if (conError === null) errores.push('conError debe ser un entero entre 0 y 1000000.');
    if ([totalFilas, exitosos, fallidos, conError].every((n) => n !== null) &&
        exitosos + fallidos + conError > totalFilas) {
      errores.push('exitosos + fallidos + conError no puede ser mayor que totalFilas.');
    }

    let idOperador = null;
    if (exigirOperador) {
      idOperador = aIdValido(datos.idOperador);
      if (idOperador === null) errores.push('idOperador debe ser un entero positivo.');
    }

    if (errores.length > 0) throw new ErrorNegocio('Datos invalidos', 400, errores);

    return {
      idOperador,
      nombreArchivo,
      formato,
      modoPrueba: datos.modoPrueba === undefined ? true : datos.modoPrueba,
      totalFilas,
      exitosos,
      fallidos,
      conError,
    };
  }

  /* Valida que el id de la URL sea un entero positivo. */
  validarId(valor) {
    const id = aIdValido(valor);
    if (id === null) throw new ErrorNegocio('El id debe ser un entero positivo', 400);
    return id;
  }

  async listar(filtros = {}) {
    const consulta = {};
    if (filtros.idOperador !== undefined) consulta.idOperador = this.validarId(filtros.idOperador);
    if (filtros.formato !== undefined) {
      const formato = String(filtros.formato).toUpperCase();
      if (!FORMATOS_VALIDOS.includes(formato)) throw new ErrorNegocio('formato debe ser XLSX, CSV, TXT o ZIP', 400);
      consulta.formato = formato;
    }
    return this.loteRepositorio.consultarTodos(consulta);
  }

  async obtener(valorId) {
    const lote = await this.loteRepositorio.consultarPorId(this.validarId(valorId));
    if (!lote) throw new ErrorNegocio('El lote no existe', 404);
    return lote;
  }

  async crear(cuerpo) {
    const lote = this.validarLote(cuerpo, { exigirOperador: true });
    const operador = await this.operadorRepositorio.consultarPorId(lote.idOperador);
    if (!operador || operador.activo === 0) {
      throw new ErrorNegocio('El operador no existe o esta desactivado', 422);
    }
    const idLote = await this.loteRepositorio.crear(lote);
    return this.loteRepositorio.consultarPorId(idLote);
  }

  async actualizar(valorId, cuerpo) {
    const idLote = this.validarId(valorId);
    const cambios = this.validarLote(cuerpo, { exigirOperador: false });
    const hecho = await this.loteRepositorio.actualizar(idLote, cambios);
    if (!hecho) throw new ErrorNegocio('El lote no existe', 404);
    return this.loteRepositorio.consultarPorId(idLote);
  }

  async eliminar(valorId) {
    const hecho = await this.loteRepositorio.eliminar(this.validarId(valorId));
    if (!hecho) throw new ErrorNegocio('El lote no existe', 404);
  }
}

module.exports = { LoteServicio, ErrorNegocio, FORMATOS_VALIDOS };
