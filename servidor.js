/*
 * ============================================================================
 *  MIPRES No PBS  -  Reporte de SUMINISTRO por lotes
 *  Web Service:  WSSuministroAPI  (Ministerio de Salud y Proteccion Social)
 *
 *  Autor:  Jander de Jesus Mesa Ojeda
 *  SENA - Analisis y Desarrollo de Software - Ficha 3336146
 *
 *  Que hace este archivo:
 *    - Levanta un servidor web local (solo en tu PC).
 *    - Muestra una pagina donde cargas un archivo (Excel/CSV/TXT/ZIP) con los
 *      registros de suministro y escribes tu NIT y tu token de inscripcion.
 *    - Genera el token de operacion (metodo GenerarToken) UNA sola vez.
 *    - Recorre fila por fila y hace un PUT /api/Suministro/{nit}/{token}
 *      por cada registro, con pausa y reintentos.
 *    - Devuelve el avance en vivo y un reporte final descargable.
 *
 *  No existe un metodo publico "por lotes" en el servicio: el metodo XMany
 *  es POST, es de consulta y es de uso exclusivo del Ministerio. Por eso el
 *  "lote" se resuelve aqui, repitiendo la llamada individual.
 * ============================================================================
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const AdmZip = require('adm-zip');

const PUERTO = 3000;
const CARPETA_PUBLICA = path.join(__dirname, 'public');

/* URLs base conocidas del servicio. La correcta depende del ambiente que te
 * haya indicado el Ministerio (mesa de ayuda MIPRES). Se puede cambiar desde
 * la pagina. La primera es la de la documentacion / Swagger. */
const BASES_SUGERIDAS = [
  'https://tablas.sispro.gov.co/WSSUMMIPRESNOPBS',
  'https://wsmipresnopbs.sispro.gov.co/WSSUMINISTROAPI',
];

/* ==========================================================================
 *  1) LECTURA DE ARCHIVOS  (xlsx / csv / txt / zip)
 * ========================================================================== */

// Quita tildes, espacios y signos para poder comparar nombres de columna.
function normalizarClave(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/* Cada campo del objeto SuministroEntradaAPI y los nombres de columna que
 * aceptamos para ese campo (asi el usuario puede titular como quiera). */
const ALIAS_COLUMNAS = {
  ID: ['id', 'idsuministro', 'idregistro'],
  NoPrescripcionAsociada: [
    'noprescripcionasociada', 'noprescripcion', 'numeroprescripcion',
    'prescripcion', 'nroprescripcion', 'numprescripcion',
  ],
  ConTecAsociada: [
    'contecasociada', 'contec', 'consecutivo', 'consecutivotecnologia',
    'consecutivoordenservicio', 'contecnologia',
  ],
  CantTotEntregada: [
    'canttotentregada', 'cantidadtotalentregada', 'cantidadentregada',
    'cantidad', 'canttot',
  ],
  ValorEntregado: ['valorentregado', 'valor', 'valorentrega'],
  NoLote: ['nolote', 'lote', 'numerolote', 'nrolote'],
  EntregaCompleta: ['entregacompleta', 'completa', 'entregatotal', 'enttotal'],
  UltEntrega: ['ultentrega', 'ultimaentrega', 'esultimaentrega'],
  CausaNoEntrega: [
    'causanoentrega', 'causa', 'causano', 'causadenoentrega', 'motivo',
  ],
};

// Devuelve el nombre canonico del campo a partir del encabezado de una columna.
function campoDeEncabezado(encabezado) {
  const clave = normalizarClave(encabezado);
  for (const [campo, alias] of Object.entries(ALIAS_COLUMNAS)) {
    if (alias.includes(clave)) return campo;
  }
  return null;
}

// Detecta el separador de un archivo de texto mirando la primera linea.
function detectarSeparador(primeraLinea) {
  const candidatos = [';', '\t', '|', ','];
  let mejor = ';';
  let maximo = -1;
  for (const sep of candidatos) {
    const n = primeraLinea.split(sep).length;
    if (n > maximo) { maximo = n; mejor = sep; }
  }
  return mejor;
}

// Parte una linea respetando comillas dobles.
function partirLinea(linea, sep) {
  const celdas = [];
  let actual = '';
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (entreComillas && linea[i + 1] === '"') { actual += '"'; i++; }
      else entreComillas = !entreComillas;
    } else if (c === sep && !entreComillas) {
      celdas.push(actual); actual = '';
    } else {
      actual += c;
    }
  }
  celdas.push(actual);
  return celdas.map((x) => x.trim());
}

// Texto delimitado (csv/txt) -> arreglo de objetos {encabezado: valor}
function leerTextoDelimitado(texto) {
  const limpio = texto.replace(/^﻿/, ''); // quita BOM
  const lineas = limpio.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lineas.length < 2) {
    throw new Error('El archivo de texto no tiene encabezado y al menos una fila de datos.');
  }
  const sep = detectarSeparador(lineas[0]);
  const encabezados = partirLinea(lineas[0], sep);
  const filas = [];
  for (let i = 1; i < lineas.length; i++) {
    const celdas = partirLinea(lineas[i], sep);
    const obj = {};
    encabezados.forEach((h, idx) => { obj[h] = celdas[idx] !== undefined ? celdas[idx] : ''; });
    filas.push(obj);
  }
  return filas;
}

// Excel -> arreglo de objetos usando la primera hoja
function leerExcel(buffer) {
  const libro = XLSX.read(buffer, { type: 'buffer' });
  const hoja = libro.Sheets[libro.SheetNames[0]];
  return XLSX.utils.sheet_to_json(hoja, { defval: '', raw: false });
}

/* Punto de entrada: recibe nombre + contenido (Buffer) y devuelve las filas
 * crudas como objetos {encabezado: valor}. Soporta .zip con uno de los otros. */
function leerArchivo(nombre, buffer) {
  const ext = path.extname(nombre).toLowerCase();

  if (ext === '.zip') {
    const zip = new AdmZip(buffer);
    const entradas = zip.getEntries().filter((e) => !e.isDirectory);
    const interna = entradas.find((e) =>
      ['.xlsx', '.xls', '.csv', '.txt'].includes(path.extname(e.entryName).toLowerCase()));
    if (!interna) {
      throw new Error('El ZIP no contiene ningun archivo .xlsx, .csv o .txt.');
    }
    return leerArchivo(interna.entryName, interna.getData());
  }

  if (ext === '.rar') {
    throw new Error('Los archivos .rar no se pueden abrir aqui. Conviertelo a .zip y vuelve a cargarlo.');
  }

  if (ext === '.xlsx' || ext === '.xls') return leerExcel(buffer);
  if (ext === '.csv' || ext === '.txt') return leerTextoDelimitado(buffer.toString('utf8'));

  throw new Error('Extension no soportada: ' + ext + '. Usa .xlsx, .csv, .txt o .zip.');
}

/* ==========================================================================
 *  2) VALIDACION Y ARMADO DE CADA REGISTRO
 * ========================================================================== */

const PATRON_NUMERO = /^\d+([.,]\d+)?$/; // digitos, con coma o punto decimal opcional

function aEntero(valor) {
  if (valor === undefined || valor === null) return null;
  const s = String(valor).trim();
  if (s === '') return null;
  if (!/^-?\d+$/.test(s)) return NaN;
  return parseInt(s, 10);
}

/*
 * Convierte una fila cruda en el objeto que espera el servicio.
 * Devuelve { registro, errores[], avisos[] }.
 *   - errores  -> impiden el envio de esa fila
 *   - avisos   -> solo advertencias, la fila si se envia
 */
function armarRegistro(filaCruda, numeroFila) {
  // Mapea encabezados libres -> campos canonicos
  const datos = {};
  for (const [encabezado, valor] of Object.entries(filaCruda)) {
    const campo = campoDeEncabezado(encabezado);
    if (campo) datos[campo] = typeof valor === 'string' ? valor.trim() : valor;
  }

  const errores = [];
  const avisos = [];

  // --- NoPrescripcionAsociada (string, 1..20, obligatorio) ---
  let noPrescripcion = String(datos.NoPrescripcionAsociada ?? '').trim();
  if (noPrescripcion === '') errores.push('Falta el numero de prescripcion (NoPrescripcionAsociada).');
  else if (noPrescripcion.length > 20) errores.push('El numero de prescripcion supera 20 caracteres.');

  // --- ConTecAsociada (entero, obligatorio) ---
  const conTec = aEntero(datos.ConTecAsociada);
  if (conTec === null) errores.push('Falta el consecutivo de tecnologia (ConTecAsociada).');
  else if (Number.isNaN(conTec) || conTec < 0) errores.push('ConTecAsociada debe ser un numero entero.');

  // --- CantTotEntregada (string numerico, <=20, obligatorio) ---
  let cantidad = String(datos.CantTotEntregada ?? '').trim().replace('.', ',');
  if (cantidad === '') errores.push('Falta la cantidad total entregada (CantTotEntregada).');
  else if (!PATRON_NUMERO.test(cantidad.replace(',', '.'))) errores.push('CantTotEntregada debe ser numerica (ej: 30 o 999999,999).');
  else if (cantidad.length > 20) errores.push('CantTotEntregada supera 20 caracteres.');

  // --- ValorEntregado (string, obligatorio, debe ser numero) ---
  let valor = String(datos.ValorEntregado ?? '').trim();
  if (valor === '') errores.push('Falta el valor entregado (ValorEntregado).');
  else if (!PATRON_NUMERO.test(valor.replace(',', '.'))) errores.push('ValorEntregado debe ser un numero (sin letras ni simbolos).');

  // --- NoLote (string, <=20, opcional) ---
  let lote = String(datos.NoLote ?? '').trim();
  if (lote.length > 20) errores.push('NoLote supera 20 caracteres.');

  // --- EntregaCompleta (0 o 1, obligatorio) ---
  const entregaCompleta = aEntero(datos.EntregaCompleta);
  if (entregaCompleta === null) errores.push('Falta EntregaCompleta (0 = No, 1 = Si).');
  else if (![0, 1].includes(entregaCompleta)) errores.push('EntregaCompleta debe ser 0 o 1.');

  // --- UltEntrega (0 o 1, obligatorio) ---
  const ultEntrega = aEntero(datos.UltEntrega);
  if (ultEntrega === null) errores.push('Falta UltEntrega (0 = No, 1 = Si).');
  else if (![0, 1].includes(ultEntrega)) errores.push('UltEntrega debe ser 0 o 1.');

  // --- CausaNoEntrega (entero 0..99, por defecto 0) ---
  let causa = aEntero(datos.CausaNoEntrega);
  if (causa === null) causa = 0;
  if (Number.isNaN(causa) || causa < 0 || causa > 99) errores.push('CausaNoEntrega debe ser un entero entre 0 y 99.');

  // --- ID (entero, por defecto 0 = registro nuevo) ---
  let id = aEntero(datos.ID);
  if (id === null) id = 0;
  if (Number.isNaN(id) || id < 0) errores.push('ID debe ser un entero (0 para registro nuevo).');

  // --- Coherencia (solo avisos) ---
  if (entregaCompleta === 1 && causa && causa !== 0) {
    avisos.push('EntregaCompleta = 1 pero CausaNoEntrega no es 0. Revisa que sea correcto.');
  }
  if (entregaCompleta === 0 && (!causa || causa === 0)) {
    avisos.push('EntregaCompleta = 0 pero CausaNoEntrega = 0. Normalmente debe indicarse una causa.');
  }

  const registro = {
    ID: id,
    UltEntrega: ultEntrega ?? 0,
    EntregaCompleta: entregaCompleta ?? 0,
    CausaNoEntrega: causa,
    NoPrescripcionAsociada: noPrescripcion,
    ConTecAsociada: Number.isFinite(conTec) ? conTec : 0,
    CantTotEntregada: cantidad,
    NoLote: lote,
    ValorEntregado: valor,
  };

  return { numeroFila, registro, errores, avisos };
}

/* ==========================================================================
 *  3) LLAMADAS AL WEB SERVICE
 * ========================================================================== */

function limpiarBase(base) {
  return String(base || '').trim().replace(/\/+$/, '');
}

/*
 * Cliente HTTP/HTTPS propio, hecho sobre sockets (net / tls).
 *
 * Por que no se usa 'fetch' ni el modulo 'http' normal:
 *   El firewall del SISPRO agrega una cabecera malformada
 *   ("Cache Control: must-revalidate", con un espacio en el nombre en lugar
 *   de guion). El analizador de HTTP de Node la considera invalida y aborta
 *   con "HPE_INVALID_HEADER_TOKEN", incluso con 'insecureHTTPParser'.
 *   Analizando la respuesta a mano evitamos por completo ese problema.
 *
 * Soporta: https y http, Content-Length, Transfer-Encoding: chunked y
 * redirecciones 3xx (hasta 4 saltos).
 * Devuelve un objeto parecido al de fetch: { ok, status, text() }.
 */
function pedirConTiempo(urlStr, opciones, msTiempoLimite, saltos = 0) {
  const net = require('net');
  const tls = require('tls');

  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(urlStr); } catch (_) { reject(new Error('URL invalida: ' + urlStr)); return; }
    const esHttps = u.protocol === 'https:';
    const puerto = u.port || (esHttps ? 443 : 80);
    const ruta = (u.pathname || '/') + (u.search || '');

    const cabeceras = Object.assign(
      { Host: u.host, Connection: 'close', 'Accept-Encoding': 'identity', 'User-Agent': 'MIPRES-Suministro-Lotes/1.0' },
      opciones.headers || {}
    );
    const cuerpo = opciones.body ? Buffer.from(opciones.body, 'utf8') : null;
    if (cuerpo) cabeceras['Content-Length'] = String(cuerpo.length);

    let peticion = `${opciones.method || 'GET'} ${ruta} HTTP/1.1\r\n`;
    for (const [k, v] of Object.entries(cabeceras)) peticion += `${k}: ${v}\r\n`;
    peticion += '\r\n';

    const conectar = esHttps ? tls.connect : net.connect;
    const socket = conectar({ host: u.hostname, port: Number(puerto), servername: u.hostname }, () => {
      socket.write(peticion);
      if (cuerpo) socket.write(cuerpo);
    });

    let terminado = false;
    const fin = (fn) => (arg) => { if (terminado) return; terminado = true; fn(arg); };
    const ok = fin(resolve);
    const fallo = fin(reject);

    socket.setTimeout(msTiempoLimite, () => {
      socket.destroy();
      fallo(new Error('Tiempo de espera agotado (timeout).'));
    });

    const partes = [];
    socket.on('data', (d) => partes.push(d));
    socket.on('error', (err) => {
      fallo(new Error('No se pudo conectar con el servicio (' + (err.code || err.message) +
        '). Revisa la URL base y tu conexion a internet.'));
    });
    const procesarRespuesta = () => {
      try {
        const bruto = Buffer.concat(partes);
        const corte = bruto.indexOf('\r\n\r\n');
        if (corte < 0) { fallo(new Error('Respuesta HTTP incompleta del servidor.')); return; }

        const lineas = bruto.slice(0, corte).toString('latin1').split('\r\n');
        const estado = parseInt((lineas[0].split(/\s+/)[1] || '0'), 10);
        const cab = {};
        for (let i = 1; i < lineas.length; i++) {
          const j = lineas[i].indexOf(':');
          if (j > 0) cab[lineas[i].slice(0, j).trim().toLowerCase()] = lineas[i].slice(j + 1).trim();
        }

        let cuerpoBuf = bruto.slice(corte + 4);
        if ((cab['transfer-encoding'] || '').toLowerCase().includes('chunked')) {
          cuerpoBuf = desagruparChunked(cuerpoBuf);
        } else if (cab['content-length'] !== undefined) {
          cuerpoBuf = cuerpoBuf.slice(0, parseInt(cab['content-length'], 10));
        }

        // Redirecciones
        if (estado >= 300 && estado < 400 && cab.location && saltos < 4) {
          const destino = new URL(cab.location, urlStr).toString();
          ok(pedirConTiempo(destino, opciones, msTiempoLimite, saltos + 1));
          return;
        }

        const texto = cuerpoBuf.toString('utf8');
        ok({ ok: estado >= 200 && estado < 300, status: estado, text: async () => texto });
      } catch (e) {
        fallo(new Error('No se pudo interpretar la respuesta del servidor: ' + e.message));
      }
    };
    socket.on('end', procesarRespuesta);
    socket.on('close', procesarRespuesta);
  });
}

// Reconstruye un cuerpo enviado con Transfer-Encoding: chunked.
function desagruparChunked(buf) {
  const salida = [];
  let i = 0;
  while (i < buf.length) {
    const fin = buf.indexOf('\r\n', i);
    if (fin < 0) break;
    const largo = parseInt(buf.slice(i, fin).toString('latin1').trim(), 16);
    if (!Number.isFinite(largo) || largo === 0) break;
    const inicio = fin + 2;
    salida.push(buf.slice(inicio, inicio + largo));
    i = inicio + largo + 2;
  }
  return Buffer.concat(salida);
}

/* GenerarToken: GET {base}/api/GenerarToken/{nit}/{tokenInscripcionCodificado}
 * Devuelve el token de operacion (24 horas). */
async function generarToken(base, nit, tokenInscripcion) {
  const url = `${limpiarBase(base)}/api/GenerarToken/${encodeURIComponent(nit)}/${encodeURIComponent(tokenInscripcion)}`;
  const resp = await pedirConTiempo(url, { method: 'GET', headers: { Accept: 'application/json' } }, 30000);
  const cuerpo = await resp.text();
  if (!resp.ok) {
    throw new Error(`GenerarToken respondio HTTP ${resp.status}. ${resumenMensaje(cuerpo)}`);
  }
  let token = cuerpo.trim();
  try {
    const j = JSON.parse(cuerpo);
    if (typeof j === 'string') token = j;
    else if (j && typeof j === 'object') token = j.Token || j.token || j.d || token;
  } catch (_) { /* la respuesta no era JSON, se usa el texto plano */ }
  token = token.replace(/^"+|"+$/g, '').trim();
  if (!token) throw new Error('GenerarToken no devolvio ningun token. Revisa NIT y token de inscripcion.');
  return token;
}

/* PUT {base}/api/Suministro/{nit}/{token}  con UN objeto SuministroEntradaAPI.
 * Reintenta ante errores de red o HTTP 5xx / 429. */
async function enviarSuministro(base, nit, token, registro, pausaMs) {
  const url = `${limpiarBase(base)}/api/Suministro/${encodeURIComponent(nit)}/${encodeURIComponent(token)}`;
  const intentosMax = 3;
  let ultimoError = '';

  for (let intento = 1; intento <= intentosMax; intento++) {
    try {
      const resp = await pedirConTiempo(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(registro),
      }, 45000);

      const texto = await resp.text();

      if (resp.ok) {
        let ids = null;
        try { ids = JSON.parse(texto); } catch (_) { /* sin cuerpo JSON */ }
        let idSuministro = '';
        let idReporte = '';
        if (Array.isArray(ids) && ids.length) {
          idSuministro = ids[0].IdSuministro ?? ids[0].idSuministro ?? '';
          idReporte = ids[0].Id ?? ids[0].id ?? '';
        }
        return { ok: true, httpCode: resp.status, idSuministro, idReporte, mensaje: 'OK', intentos: intento };
      }

      // 5xx o 429 -> reintentar; 4xx -> no tiene sentido reintentar
      if (resp.status >= 500 || resp.status === 429) {
        ultimoError = `HTTP ${resp.status}. ${resumenMensaje(texto)}`;
        await esperar(pausaMs * intento + 500);
        continue;
      }

      return { ok: false, httpCode: resp.status, idSuministro: '', idReporte: '', mensaje: resumenMensaje(texto), intentos: intento };
    } catch (err) {
      ultimoError = (err && err.name === 'AbortError') ? 'Tiempo de espera agotado (timeout).' : String(err && err.message || err);
      await esperar(pausaMs * intento + 500);
    }
  }

  return { ok: false, httpCode: 0, idSuministro: '', idReporte: '', mensaje: `Fallo tras ${intentosMax} intentos: ${ultimoError}`, intentos: intentosMax };
}

// Extrae un texto legible del cuerpo de error (el 422 trae Id + lista de errores)
function resumenMensaje(texto) {
  if (!texto) return 'Sin detalle en la respuesta.';
  try {
    const j = JSON.parse(texto);
    if (typeof j === 'string') return j;
    const partes = [];
    if (j.Message || j.message) partes.push(j.Message || j.message);
    const lista = j.Errores || j.errores || j.Errors || j.errors || j.ModelState;
    if (Array.isArray(lista)) partes.push(lista.join(' | '));
    else if (lista && typeof lista === 'object') {
      for (const v of Object.values(lista)) partes.push(Array.isArray(v) ? v.join(' ') : String(v));
    }
    if (j.IdMensaje || j.idMensaje) partes.unshift('IdMensaje ' + (j.IdMensaje || j.idMensaje));
    return partes.filter(Boolean).join(' - ') || texto.slice(0, 300);
  } catch (_) {
    return texto.slice(0, 300);
  }
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/* ==========================================================================
 *  4) PROCESO COMPLETO  (con avance en vivo via NDJSON)
 * ========================================================================== */

async function procesar(config, emitir) {
  const { base, nit, tokenInscripcion, modoPrueba } = config;
  const pausaMs = Math.max(0, Number(config.pausaMs) || 300);

  // 4.1 Leer y combinar todos los archivos cargados
  let filasCrudas = [];
  for (const arch of config.archivos) {
    const buffer = Buffer.from(arch.contenidoBase64, 'base64');
    const filas = leerArchivo(arch.nombre, buffer);
    filasCrudas = filasCrudas.concat(filas);
  }
  if (!filasCrudas.length) throw new Error('No se encontraron filas de datos en el/los archivo(s).');

  // 4.2 Validar y armar registros
  const preparados = filasCrudas.map((f, i) => armarRegistro(f, i + 1));
  const conError = preparados.filter((p) => p.errores.length);
  const listos = preparados.filter((p) => !p.errores.length);

  emitir({
    tipo: 'inicio',
    total: preparados.length,
    validos: listos.length,
    conError: conError.length,
    modoPrueba: !!modoPrueba,
  });

  // Reporta primero las filas que no pasaron validacion
  for (const p of conError) {
    emitir({
      tipo: 'fila',
      numeroFila: p.numeroFila,
      noPrescripcion: p.registro.NoPrescripcionAsociada,
      conTec: p.registro.ConTecAsociada,
      estado: 'ERROR_VALIDACION',
      httpCode: '',
      idSuministro: '',
      idReporte: '',
      mensaje: p.errores.join(' | '),
      avisos: p.avisos.join(' | '),
    });
  }

  // 4.3 Modo prueba: no se genera token ni se envia nada
  if (modoPrueba) {
    for (const p of listos) {
      emitir({
        tipo: 'fila',
        numeroFila: p.numeroFila,
        noPrescripcion: p.registro.NoPrescripcionAsociada,
        conTec: p.registro.ConTecAsociada,
        estado: 'VALIDA',
        httpCode: '',
        idSuministro: '',
        idReporte: '',
        mensaje: 'Fila valida (no se envio: modo prueba).',
        avisos: p.avisos.join(' | '),
      });
    }
    emitir({ tipo: 'fin', enviados: listos.length, exitosos: 0, fallidos: 0, conError: conError.length, modoPrueba: true });
    return;
  }

  // 4.4 Generar token de operacion (una sola vez)
  emitir({ tipo: 'paso', mensaje: 'Generando token de operacion...' });
  let token;
  try {
    token = await generarToken(base, nit, tokenInscripcion);
  } catch (err) {
    emitir({ tipo: 'error_fatal', mensaje: 'No se pudo generar el token: ' + (err.message || err) });
    return;
  }
  emitir({ tipo: 'token', mensaje: 'Token de operacion generado. Enviando registros...' });

  // 4.5 Enviar uno por uno
  let exitosos = 0;
  let fallidos = 0;
  for (const p of listos) {
    const r = await enviarSuministro(base, nit, token, p.registro, pausaMs);
    if (r.ok) exitosos++; else fallidos++;
    emitir({
      tipo: 'fila',
      numeroFila: p.numeroFila,
      noPrescripcion: p.registro.NoPrescripcionAsociada,
      conTec: p.registro.ConTecAsociada,
      estado: r.ok ? 'ENVIADO_OK' : 'ERROR_ENVIO',
      httpCode: r.httpCode,
      idSuministro: r.idSuministro,
      idReporte: r.idReporte,
      mensaje: r.mensaje,
      avisos: p.avisos.join(' | '),
    });
    await esperar(pausaMs);
  }

  emitir({
    tipo: 'fin',
    enviados: listos.length,
    exitosos,
    fallidos,
    conError: conError.length,
    modoPrueba: false,
  });
}

/* ==========================================================================
 *  5) SERVIDOR HTTP
 * ========================================================================== */

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function servirEstatico(req, res) {
  let ruta = req.url === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0]);
  const rutaAbs = path.join(CARPETA_PUBLICA, path.normalize(ruta).replace(/^(\.\.[/\\])+/, ''));
  if (!rutaAbs.startsWith(CARPETA_PUBLICA) || !fs.existsSync(rutaAbs)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }
  res.writeHead(200, { 'Content-Type': TIPOS_MIME[path.extname(rutaAbs)] || 'application/octet-stream' });
  fs.createReadStream(rutaAbs).pipe(res);
}

function leerCuerpoJSON(req) {
  return new Promise((resolve, reject) => {
    const trozos = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > 80 * 1024 * 1024) { reject(new Error('El archivo es demasiado grande (limite 80 MB).')); req.destroy(); return; }
      trozos.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(trozos).toString('utf8'))); }
      catch (e) { reject(new Error('Cuerpo de la peticion invalido.')); }
    });
    req.on('error', reject);
  });
}

const servidor = http.createServer(async (req, res) => {
  // Configuracion sugerida para la pagina
  if (req.method === 'GET' && req.url === '/api/config') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ basesSugeridas: BASES_SUGERIDAS }));
    return;
  }

  // Proceso principal: responde NDJSON (una linea JSON por evento)
  if (req.method === 'POST' && req.url === '/api/procesar') {
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    });
    const emitir = (obj) => { res.write(JSON.stringify(obj) + '\n'); };
    try {
      const config = await leerCuerpoJSON(req);
      if (!config.nit || !String(config.nit).trim()) throw new Error('Falta el NIT.');
      if (!config.modoPrueba && !String(config.tokenInscripcion || '').trim()) {
        throw new Error('Falta el token de inscripcion (obligatorio para enviar).');
      }
      if (!Array.isArray(config.archivos) || !config.archivos.length) throw new Error('No se cargo ningun archivo.');
      if (!String(config.base || '').trim()) config.base = BASES_SUGERIDAS[0];
      await procesar(config, emitir);
    } catch (err) {
      emitir({ tipo: 'error_fatal', mensaje: String(err && err.message || err) });
    } finally {
      res.end();
    }
    return;
  }

  if (req.method === 'GET') { servirEstatico(req, res); return; }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Metodo no permitido');
});

if (require.main === module) {
  servidor.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error('\n  [ERROR] El puerto ' + PUERTO + ' ya esta en uso.');
      console.error('  Probablemente ya tienes esta herramienta abierta en otra ventana.');
      console.error('  Cierra esa ventana (o abre http://localhost:' + PUERTO + ' en el navegador) y vuelve a intentar.\n');
    } else {
      console.error('\n  [ERROR] No se pudo iniciar el servidor: ' + err.message + '\n');
    }
    process.exitCode = 1;
  });
  servidor.listen(PUERTO, () => {
    const url = `http://localhost:${PUERTO}`;
    console.log('\n  MIPRES - Reporte de Suministro por lotes');
    console.log('  ----------------------------------------');
    console.log('  Servidor local activo en: ' + url);
    console.log('  (Para cerrar: cierra esta ventana)\n');
    // Abrir el navegador automaticamente en Windows
    try {
      const { exec } = require('child_process');
      exec('cmd /c start "" "' + url + '"');
    } catch (_) { /* si falla, el usuario abre el navegador a mano */ }
  });
} else {
  // Exporta las funciones puras para pruebas automatizadas.
  module.exports = { leerArchivo, armarRegistro, generarToken, enviarSuministro, procesar };
}
