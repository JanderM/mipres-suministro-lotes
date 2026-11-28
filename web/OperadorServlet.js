/* =========================================================================
   OperadorServlet.js  -  "Servlet" del modulo de operadores (web)
   Evidencia GA7-220501096-AA2-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Un servlet de Java es una clase que recibe una peticion HTTP, ejecuta
   la logica y responde. Se programa con los metodos doGet() y doPost().
   Este proyecto esta hecho en Node.js, asi que la clase OperadorServlet
   cumple el mismo papel con la misma estructura:

     service(req, res)   ->  decide si llamar a doGet o doPost (como HttpServlet)
     doGet(req, res)     ->  METODO GET : consultar / buscar / mostrar formularios
     doPost(req, res)    ->  METODO POST: insertar, actualizar y eliminar

   Los formularios HTML (vistas/*.jsp) envian los datos con method="get"
   (busqueda) y method="post" (crear, actualizar, eliminar). La respuesta
   se arma con el motor JSP (MotorJsp.js).

   Estandares de codificacion (GA7-220501096-AA1-EV02): camelCase para
   variables y metodos, PascalCase para clases, carpetas en minuscula.
   ========================================================================= */
'use strict';
const { URL, URLSearchParams } = require('url');

const TIPOS_DOCUMENTO = ['CC', 'CE', 'TI', 'PA'];
const LIMITE_CUERPO_BYTES = 100 * 1024;

const MENSAJES_OK = {
  creado: 'Operador registrado correctamente.',
  actualizado: 'Operador actualizado correctamente.',
  eliminado: 'Operador desactivado correctamente.',
};

// Lee el cuerpo de una peticion POST (datos del formulario).
function leerCuerpo(req) {
  return new Promise((resolver, rechazar) => {
    let total = 0;
    const partes = [];
    req.on('data', (parte) => {
      total += parte.length;
      if (total > LIMITE_CUERPO_BYTES) {
        rechazar(new Error('El formulario es demasiado grande'));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => resolver(Buffer.concat(partes).toString('utf8')));
    req.on('error', rechazar);
  });
}

// Valida los datos del formulario. Devuelve { errores, datos }.
function validarFormulario(params, { exigirUsuario }) {
  const texto = (nombre) => (params.get(nombre) || '').trim();
  const datos = {
    usuario: texto('usuario'),
    contrasena: params.get('contrasena') || '',
    nombres: texto('nombres'),
    apellidos: texto('apellidos'),
    tipoDocumento: texto('tipoDocumento').toUpperCase(),
    numeroDocumento: texto('numeroDocumento'),
    fechaNacimiento: texto('fechaNacimiento'),
  };
  const errores = [];

  if (exigirUsuario) {
    if (!/^[A-Za-z0-9_.-]{4,30}$/.test(datos.usuario)) {
      errores.push('El usuario debe tener de 4 a 30 caracteres (letras, numeros, punto, guion).');
    }
    if (datos.contrasena.length < 8) {
      errores.push('La contrasena debe tener al menos 8 caracteres.');
    }
  }
  if (datos.nombres.length < 2) errores.push('Escribe los nombres.');
  if (datos.apellidos.length < 2) errores.push('Escribe los apellidos.');
  if (!TIPOS_DOCUMENTO.includes(datos.tipoDocumento)) {
    errores.push('El tipo de documento debe ser CC, CE, TI o PA.');
  }
  if (!/^[0-9]{5,15}$/.test(datos.numeroDocumento)) {
    errores.push('El numero de documento debe tener de 5 a 15 digitos.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fechaNacimiento) || Number.isNaN(Date.parse(datos.fechaNacimiento))) {
    errores.push('La fecha de nacimiento no es valida.');
  }
  return { errores, datos };
}

class OperadorServlet {
  // repositorio: objeto con crear/consultarTodos/consultarPorId/actualizar/eliminar
  // motorJsp:    objeto MotorJsp que arma el HTML
  constructor(repositorio, motorJsp) {
    this.repositorio = repositorio;
    this.motorJsp = motorJsp;
  }

  /* Equivalente a HttpServlet.service(): reparte segun el metodo HTTP. */
  async service(req, res) {
    try {
      if (req.method === 'GET') return await this.doGet(req, res);
      if (req.method === 'POST') return await this.doPost(req, res);
      res.writeHead(405, { Allow: 'GET, POST', 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Metodo no permitido');
    } catch (error) {
      console.error('[OperadorServlet] Error:', error.message);
      return this.enviarHtml(res, 500, this.motorJsp.renderizar('operadores.jsp', {
        operadores: [], busqueda: '', mensajeOk: '', errores: ['Error del servidor: ' + error.message],
        formulario: {}, tiposDocumento: TIPOS_DOCUMENTO,
      }));
    }
  }

  /* ---------- METODO GET: consultar y mostrar formularios ---------- */
  async doGet(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const accion = url.searchParams.get('accion') || 'listar';

    if (accion === 'editar') {
      const idOperador = Number(url.searchParams.get('id'));
      const operador = Number.isInteger(idOperador) ? await this.repositorio.consultarPorId(idOperador) : null;
      if (!operador) return this.enviarHtml(res, 404, await this.renderizarLista({ errores: ['El operador no existe.'] }));
      return this.enviarHtml(res, 200, this.motorJsp.renderizar('editar.jsp', {
        operador, errores: [], tiposDocumento: TIPOS_DOCUMENTO,
      }));
    }

    // Listar (con busqueda opcional por el formulario GET: ?q=texto)
    const busqueda = (url.searchParams.get('q') || '').trim().toLowerCase();
    const claveOk = url.searchParams.get('ok');
    return this.enviarHtml(res, 200, await this.renderizarLista({
      busqueda: url.searchParams.get('q') || '',
      filtro: busqueda,
      mensajeOk: MENSAJES_OK[claveOk] || '',
    }));
  }

  /* ---------- METODO POST: insertar, actualizar y eliminar ---------- */
  async doPost(req, res) {
    const params = new URLSearchParams(await leerCuerpo(req));
    const accion = params.get('accion');

    if (accion === 'crear') {
      const { errores, datos } = validarFormulario(params, { exigirUsuario: true });
      if (errores.length > 0) {
        datos.contrasena = ''; // nunca se devuelve la contrasena al navegador
        return this.enviarHtml(res, 400, await this.renderizarLista({ errores, formulario: datos }));
      }
      try {
        await this.repositorio.crear(datos);
      } catch (error) {
        const duplicado = error && error.code === 'ER_DUP_ENTRY';
        datos.contrasena = '';
        return this.enviarHtml(res, duplicado ? 409 : 500, await this.renderizarLista({
          errores: [duplicado ? 'Ya existe un operador con ese usuario o documento.' : 'No se pudo guardar: ' + error.message],
          formulario: datos,
        }));
      }
      return this.redirigir(res, '/operadores?ok=creado');
    }

    if (accion === 'actualizar') {
      const idOperador = Number(params.get('idOperador'));
      const { errores, datos } = validarFormulario(params, { exigirUsuario: false });
      if (errores.length > 0) {
        const operador = { id_operador: idOperador, usuario: params.get('usuario') || '', ...this.aFilaBd(datos) };
        return this.enviarHtml(res, 400, this.motorJsp.renderizar('editar.jsp', {
          operador, errores, tiposDocumento: TIPOS_DOCUMENTO,
        }));
      }
      const hecho = Number.isInteger(idOperador) && (await this.repositorio.actualizar(idOperador, datos));
      if (!hecho) return this.enviarHtml(res, 404, await this.renderizarLista({ errores: ['El operador no existe.'] }));
      return this.redirigir(res, '/operadores?ok=actualizado');
    }

    if (accion === 'eliminar') {
      const idOperador = Number(params.get('idOperador'));
      const hecho = Number.isInteger(idOperador) && (await this.repositorio.eliminar(idOperador));
      if (!hecho) return this.enviarHtml(res, 404, await this.renderizarLista({ errores: ['El operador no existe.'] }));
      return this.redirigir(res, '/operadores?ok=eliminado');
    }

    return this.enviarHtml(res, 400, await this.renderizarLista({ errores: ['Accion no reconocida.'] }));
  }

  /* ---------- Utilidades privadas ---------- */
  aFilaBd(datos) {
    return {
      nombres: datos.nombres,
      apellidos: datos.apellidos,
      tipo_documento: datos.tipoDocumento,
      numero_documento: datos.numeroDocumento,
      fecha_nacimiento: datos.fechaNacimiento,
    };
  }

  // Carga los operadores del repositorio (consulta) y arma la vista de lista.
  async renderizarLista(extra = {}) {
    let operadores = await this.repositorio.consultarTodos();
    const filtro = (extra.filtro || '').toLowerCase();
    if (filtro) {
      operadores = operadores.filter((o) =>
        [o.usuario, o.nombres, o.apellidos, o.numero_documento].join(' ').toLowerCase().includes(filtro)
      );
    }
    return this.motorJsp.renderizar('operadores.jsp', {
      operadores,
      busqueda: '', filtro: '', mensajeOk: '', errores: [], formulario: {},
      tiposDocumento: TIPOS_DOCUMENTO,
      ...extra,
    });
  }

  enviarHtml(res, codigo, html) {
    res.writeHead(codigo, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }

  redirigir(res, destino) {
    res.writeHead(303, { Location: destino });
    res.end();
  }
}

module.exports = { OperadorServlet, validarFormulario, TIPOS_DOCUMENTO };
