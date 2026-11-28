/* =========================================================================
   consola.js  -  Logica de la consola web del modulo de lotes
   Evidencia GA7-220501096-AA3-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   Es el "cliente" de la arquitectura cliente-servidor: llama a la API REST
   (GET, POST, PUT, DELETE sobre /api/lotes) y muestra los resultados y los
   mensajes de validacion que devuelve el servidor.
   Se usa textContent (no innerHTML) para evitar ataques XSS.
   ========================================================================= */
'use strict';

const API = '/api/lotes';
const $ = (id) => document.getElementById(id);
const CAMPOS = ['idOperador', 'nombreArchivo', 'formato', 'totalFilas', 'exitosos', 'fallidos', 'conError'];

let idEnEdicion = null; // null = modo "crear"; un numero = modo "editar"

/* ---------- Mensajes ---------- */
function mostrarOk(texto) {
  const caja = document.createElement('div');
  caja.className = 'mensaje-ok';
  caja.textContent = texto;
  $('mensajes').replaceChildren(caja);
}

function mostrarErrores(titulo, detalles) {
  const caja = document.createElement('div');
  caja.className = 'mensaje-error';
  caja.setAttribute('role', 'alert');
  const encabezado = document.createElement('strong');
  encabezado.textContent = titulo;
  caja.appendChild(encabezado);
  if (detalles && detalles.length > 0) {
    const lista = document.createElement('ul');
    detalles.forEach((d) => { const li = document.createElement('li'); li.textContent = d; lista.appendChild(li); });
    caja.appendChild(lista);
  }
  $('mensajes').replaceChildren(caja);
}

// Marca en rojo los campos mencionados en los errores del servidor.
function marcarCamposInvalidos(detalles) {
  CAMPOS.forEach((campo) => $(campo).classList.toggle('invalido', (detalles || []).some((d) => d.startsWith(campo))));
}

/* ---------- Llamadas a la API ---------- */
async function llamarApi(metodo, ruta, cuerpo) {
  const opciones = { method: metodo, headers: {} };
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }
  const respuesta = await fetch(ruta, opciones);
  const datos = respuesta.status === 204 ? null : await respuesta.json();
  return { ok: respuesta.ok, estado: respuesta.status, datos };
}

/* ---------- Formulario ---------- */
// Convierte el texto de un campo numerico: vacio -> undefined, numerico -> numero, otro -> texto (el servidor lo rechaza).
function leerNumero(id) {
  const texto = $(id).value.trim();
  if (texto === '') return undefined;
  return /^-?\d+(\.\d+)?$/.test(texto) ? Number(texto) : texto;
}

function leerFormulario() {
  const cuerpo = {
    nombreArchivo: $('nombreArchivo').value,
    formato: $('formato').value,
    modoPrueba: $('modoPrueba').checked,
    totalFilas: leerNumero('totalFilas'),
    exitosos: leerNumero('exitosos'),
    fallidos: leerNumero('fallidos'),
    conError: leerNumero('conError'),
  };
  if (idEnEdicion === null) cuerpo.idOperador = leerNumero('idOperador');
  return cuerpo;
}

function limpiarFormulario() {
  idEnEdicion = null;
  CAMPOS.forEach((c) => { $(c).value = ''; $(c).classList.remove('invalido'); });
  ['exitosos', 'fallidos', 'conError'].forEach((c) => { $(c).value = '0'; });
  $('modoPrueba').checked = true;
  $('idOperador').disabled = false;
  $('titulo-formulario').textContent = 'Registrar lote';
  $('btnGuardar').textContent = 'Guardar lote';
  $('btnCancelar').hidden = true;
}

async function guardar(evento) {
  evento.preventDefault();
  const cuerpo = leerFormulario();
  const respuesta = idEnEdicion === null
    ? await llamarApi('POST', API, cuerpo)
    : await llamarApi('PUT', `${API}/${idEnEdicion}`, cuerpo);
  if (!respuesta.ok) {
    mostrarErrores(`${respuesta.datos.error} (código ${respuesta.estado})`, respuesta.datos.detalles);
    marcarCamposInvalidos(respuesta.datos.detalles);
    return;
  }
  const accion = idEnEdicion === null ? 'registrado' : 'actualizado';
  mostrarOk(`Lote ${respuesta.datos.id_lote} ${accion} correctamente.`);
  limpiarFormulario();
  await consultar();
}

/* ---------- Tabla ---------- */
function crearCelda(texto) {
  const td = document.createElement('td');
  td.textContent = texto;
  return td;
}

function crearBoton(texto, clase, accion) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'pequeno ' + clase;
  boton.textContent = texto;
  boton.addEventListener('click', accion);
  return boton;
}

function dibujarFila(lote) {
  const fila = document.createElement('tr');
  [lote.id_lote, lote.id_operador, lote.nombre_archivo, lote.formato, lote.modo_prueba ? 'Sí' : 'No',
    lote.total_filas, lote.exitosos, lote.fallidos, lote.con_error].forEach((v) => fila.appendChild(crearCelda(v)));
  const acciones = document.createElement('td');
  acciones.append(
    crearBoton('Ver', 'secundario', () => verDetalle(lote.id_lote)),
    crearBoton('Editar', 'secundario', () => editar(lote.id_lote)),
    crearBoton('Eliminar', 'peligro', () => pedirConfirmacion(acciones, lote.id_lote))
  );
  fila.appendChild(acciones);
  return fila;
}

async function consultar() {
  const parametros = new URLSearchParams();
  if ($('filtroFormato').value) parametros.set('formato', $('filtroFormato').value);
  if ($('filtroOperador').value.trim()) parametros.set('idOperador', $('filtroOperador').value.trim());
  const respuesta = await llamarApi('GET', API + (parametros.toString() ? '?' + parametros : ''));
  if (!respuesta.ok) {
    mostrarErrores(`${respuesta.datos.error} (código ${respuesta.estado})`, respuesta.datos.detalles);
    return;
  }
  $('tabla').tBodies[0].replaceChildren(...respuesta.datos.lotes.map(dibujarFila));
  $('resumen').textContent = `${respuesta.datos.total} lote(s) encontrado(s).`;
}

/* ---------- Ver, editar y eliminar ---------- */
async function verDetalle(idLote) {
  const respuesta = await llamarApi('GET', `${API}/${idLote}`);
  if (!respuesta.ok) return mostrarErrores(respuesta.datos.error, respuesta.datos.detalles);
  const lote = respuesta.datos;
  const filas = [['ID del lote', lote.id_lote], ['ID del operador', lote.id_operador], ['Archivo', lote.nombre_archivo],
    ['Formato', lote.formato], ['Modo de prueba', lote.modo_prueba ? 'Sí' : 'No'], ['Fecha de ejecución', lote.fecha_ejecucion],
    ['Total de filas', lote.total_filas], ['Exitosos', lote.exitosos], ['Fallidos', lote.fallidos], ['Con error', lote.con_error]];
  $('datosDetalle').replaceChildren(...filas.flatMap(([etiqueta, valor]) => {
    const dt = document.createElement('dt'); dt.textContent = etiqueta;
    const dd = document.createElement('dd'); dd.textContent = valor;
    return [dt, dd];
  }));
  $('detalle').hidden = false;
}

async function editar(idLote) {
  const respuesta = await llamarApi('GET', `${API}/${idLote}`);
  if (!respuesta.ok) return mostrarErrores(respuesta.datos.error, respuesta.datos.detalles);
  const lote = respuesta.datos;
  idEnEdicion = lote.id_lote;
  $('idOperador').value = lote.id_operador;
  $('idOperador').disabled = true; // el operador de un lote no se cambia
  $('nombreArchivo').value = lote.nombre_archivo;
  $('formato').value = lote.formato;
  $('modoPrueba').checked = lote.modo_prueba === 1;
  $('totalFilas').value = lote.total_filas;
  $('exitosos').value = lote.exitosos;
  $('fallidos').value = lote.fallidos;
  $('conError').value = lote.con_error;
  $('titulo-formulario').textContent = `Editar lote ${lote.id_lote}`;
  $('btnGuardar').textContent = 'Guardar cambios';
  $('btnCancelar').hidden = false;
  $('mensajes').replaceChildren();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Confirmacion en dos pasos: el boton Eliminar se reemplaza por "Confirmar / Cancelar".
function pedirConfirmacion(celda, idLote) {
  const texto = document.createElement('span');
  texto.textContent = '¿Eliminar? ';
  celda.replaceChildren(
    texto,
    crearBoton('Sí, eliminar', 'peligro', async () => {
      const respuesta = await llamarApi('DELETE', `${API}/${idLote}`);
      if (!respuesta.ok) mostrarErrores(respuesta.datos.error, respuesta.datos.detalles);
      else mostrarOk(`Lote ${idLote} eliminado correctamente.`);
      await consultar();
    }),
    crearBoton('Cancelar', 'secundario', consultar)
  );
}

/* ---------- Eventos ---------- */
$('formulario').addEventListener('submit', guardar);
$('btnCancelar').addEventListener('click', () => { limpiarFormulario(); $('mensajes').replaceChildren(); });
$('btnConsultar').addEventListener('click', consultar);
$('btnLimpiar').addEventListener('click', () => { $('filtroFormato').value = ''; $('filtroOperador').value = ''; consultar(); });
$('btnCerrarDetalle').addEventListener('click', () => { $('detalle').hidden = true; });

// Si el servidor esta en modo demostracion, se avisa en el encabezado.
fetch('/modo').then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.demo) $('modo').textContent = 'MODO DEMOSTRACIÓN (datos en memoria)'; }).catch(() => {});
consultar();
