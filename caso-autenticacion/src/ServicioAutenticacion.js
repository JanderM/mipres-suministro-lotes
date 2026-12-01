/* =========================================================================
   ServicioAutenticacion.js  -  Reglas de negocio del registro y el inicio de sesion
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Capa de negocio (no sabe de HTTP ni de SQL). Reglas del caso:
     - REGISTRO: recibe un usuario y una contrasena, los valida y guarda el
       usuario con su contrasena protegida (hash).
     - INICIO DE SESION: recibe un usuario y una contrasena; si son correctos
       responde "Autenticacion satisfactoria"; si no, "Error en la autenticacion".
   Decisiones de seguridad:
     - El mensaje de error es el MISMO si el usuario no existe o si la contrasena
       esta mal (asi nadie puede averiguar que usuarios existen).
     - Se limita el numero de intentos fallidos (LimitadorIntentos).
   ========================================================================= */
'use strict';
const { generarHash, verificarContrasena, HASH_DE_RELLENO } = require('./clave');

const MENSAJE_REGISTRO_OK = 'Registro exitoso';
const MENSAJE_LOGIN_OK = 'Autenticación satisfactoria';
const MENSAJE_LOGIN_ERROR = 'Error en la autenticación';

const PATRON_USUARIO = /^[a-z0-9_.-]{4,30}$/;
const LONGITUD_MINIMA_CLAVE = 8;
const LONGITUD_MAXIMA_CLAVE = 128;

// Error propio del negocio: la capa web lo convierte en un codigo HTTP.
class ErrorServicio extends Error {
  constructor(mensaje, codigoHttp, detalles = [], segundosEspera = 0) {
    super(mensaje);
    this.name = 'ErrorServicio';
    this.codigoHttp = codigoHttp;
    this.detalles = detalles;
    this.segundosEspera = segundosEspera;
  }
}

// El usuario se compara sin distinguir mayusculas ("Jander" y "jander" son el mismo).
const normalizarUsuario = (usuario) => usuario.trim().toLowerCase();

class ServicioAutenticacion {
  // repositorio: objeto con crear() y buscarPorUsuario(); limitador: LimitadorIntentos.
  constructor(repositorio, limitador) {
    this.repositorio = repositorio;
    this.limitador = limitador;
  }

  /* ---------- REGISTRO ---------- */
  async registrar(cuerpo) {
    const errores = [];
    const usuario = typeof cuerpo?.usuario === 'string' ? normalizarUsuario(cuerpo.usuario) : '';
    const contrasena = typeof cuerpo?.contrasena === 'string' ? cuerpo.contrasena : '';

    if (!PATRON_USUARIO.test(usuario)) {
      errores.push('usuario debe tener de 4 a 30 caracteres: letras, numeros, punto, guion o guion bajo.');
    }
    if (contrasena.length < LONGITUD_MINIMA_CLAVE || contrasena.length > LONGITUD_MAXIMA_CLAVE) {
      errores.push(`contrasena debe tener entre ${LONGITUD_MINIMA_CLAVE} y ${LONGITUD_MAXIMA_CLAVE} caracteres.`);
    } else if (!/[A-Za-z]/.test(contrasena) || !/\d/.test(contrasena)) {
      errores.push('contrasena debe tener al menos una letra y un numero.');
    }
    if (errores.length > 0) throw new ErrorServicio('Datos invalidos', 400, errores);

    try {
      await this.repositorio.crear(usuario, await generarHash(contrasena));
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw new ErrorServicio('El usuario ya esta registrado', 409);
      throw error;
    }
    return { mensaje: MENSAJE_REGISTRO_OK, usuario };
  }

  /* ---------- INICIO DE SESION ---------- */
  // claveIntentos identifica a quien intenta (usuario + IP) para el limite de intentos.
  async iniciarSesion(cuerpo, direccionIp = '') {
    if (typeof cuerpo?.usuario !== 'string' || typeof cuerpo?.contrasena !== 'string' ||
        cuerpo.usuario.trim() === '' || cuerpo.contrasena === '' ||
        cuerpo.usuario.length > 100 || cuerpo.contrasena.length > LONGITUD_MAXIMA_CLAVE) {
      throw new ErrorServicio('Datos invalidos', 400, ['usuario y contrasena son obligatorios.']);
    }
    const usuario = normalizarUsuario(cuerpo.usuario);
    const claveIntentos = `${usuario}|${direccionIp}`;

    const espera = this.limitador.segundosDeBloqueo(claveIntentos);
    if (espera > 0) {
      throw new ErrorServicio('Demasiados intentos fallidos. Intenta de nuevo mas tarde.', 429, [], espera);
    }

    const fila = await this.repositorio.buscarPorUsuario(usuario);
    // Si el usuario no existe se compara contra un hash de relleno: tarda lo mismo.
    const hashGuardado = fila ? fila.contrasena_hash : await HASH_DE_RELLENO;
    const coincide = await verificarContrasena(cuerpo.contrasena, hashGuardado);

    if (!fila || !coincide) {
      this.limitador.registrarFallo(claveIntentos);
      throw new ErrorServicio(MENSAJE_LOGIN_ERROR, 401);
    }
    this.limitador.reiniciar(claveIntentos);
    return { mensaje: MENSAJE_LOGIN_OK, usuario: fila.usuario };
  }
}

module.exports = { ServicioAutenticacion, ErrorServicio, MENSAJE_REGISTRO_OK, MENSAJE_LOGIN_OK, MENSAJE_LOGIN_ERROR };
