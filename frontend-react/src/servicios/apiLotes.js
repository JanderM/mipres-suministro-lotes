/* =========================================================================
   apiLotes.js  -  Servicio que habla con la API REST de lotes
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Reune en un solo lugar las llamadas fetch a /api/lotes (construida en la
   evidencia GA7-220501096-AA3-EV01). Los componentes no usan fetch
   directamente: llaman a estas funciones, lo que facilita cambiar la API o
   simularla en las pruebas.
   ========================================================================= */

const RUTA_BASE = '/api/lotes';

// Error de la API: guarda el codigo HTTP y la lista de detalles de validacion.
export class ErrorApi extends Error {
  constructor(mensaje, estado, detalles = []) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
    this.detalles = detalles;
  }
}

// Envia una peticion y convierte la respuesta; si falla, lanza un ErrorApi.
async function pedir(metodo, ruta, cuerpo, senal) {
  const opciones = { method: metodo, headers: {}, signal: senal };
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }

  let respuesta;
  try {
    respuesta = await fetch(ruta, opciones);
  } catch (error) {
    if (error.name === 'AbortError') throw error; // la consulta fue cancelada a proposito
    throw new ErrorApi('No se pudo conectar con el servidor. Revisa que la API este encendida.', 0);
  }

  if (respuesta.status === 204) return null; // eliminacion correcta: sin contenido
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new ErrorApi(datos.error || 'Error inesperado', respuesta.status, datos.detalles || []);
  }
  return datos;
}

/* GET /api/lotes?formato=&idOperador=  -> arreglo de lotes */
export async function listarLotes({ formato = '', idOperador = '' } = {}, senal) {
  const parametros = new URLSearchParams();
  if (formato) parametros.set('formato', formato);
  if (String(idOperador).trim()) parametros.set('idOperador', String(idOperador).trim());
  const consulta = parametros.toString();
  const datos = await pedir('GET', RUTA_BASE + (consulta ? `?${consulta}` : ''), undefined, senal);
  return datos.lotes;
}

/* GET /api/lotes/:id */
export const obtenerLote = (idLote) => pedir('GET', `${RUTA_BASE}/${idLote}`);

/* POST /api/lotes */
export const crearLote = (lote) => pedir('POST', RUTA_BASE, lote);

/* PUT /api/lotes/:id */
export const actualizarLote = (idLote, lote) => pedir('PUT', `${RUTA_BASE}/${idLote}`, lote);

/* DELETE /api/lotes/:id */
export const eliminarLote = (idLote) => pedir('DELETE', `${RUTA_BASE}/${idLote}`);
