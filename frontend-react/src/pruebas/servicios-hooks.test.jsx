/* =========================================================================
   servicios-hooks.test.jsx  -  Pruebas del servicio de API y de los hooks
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   fetch se reemplaza por una funcion falsa (vi.fn) para controlar las respuestas.
   ========================================================================= */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ErrorApi, actualizarLote, crearLote, eliminarLote, listarLotes, obtenerLote } from '../servicios/apiLotes.js';
import useLotes from '../hooks/useLotes.js';
import useFormulario from '../hooks/useFormulario.js';

function respuesta(estado, cuerpo) {
  return { ok: estado >= 200 && estado < 300, status: estado, json: async () => cuerpo };
}

beforeEach(() => { globalThis.fetch = vi.fn(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('apiLotes', () => {
  it('listarLotes arma la consulta con los filtros y devuelve el arreglo', async () => {
    fetch.mockResolvedValue(respuesta(200, { total: 1, lotes: [{ id_lote: 1 }] }));
    const lotes = await listarLotes({ formato: 'CSV', idOperador: ' 3 ' });
    expect(fetch.mock.calls[0][0]).toBe('/api/lotes?formato=CSV&idOperador=3');
    expect(lotes).toEqual([{ id_lote: 1 }]);
  });

  it('listarLotes sin filtros no agrega parametros', async () => {
    fetch.mockResolvedValue(respuesta(200, { total: 0, lotes: [] }));
    await listarLotes();
    expect(fetch.mock.calls[0][0]).toBe('/api/lotes');
  });

  it('crearLote envia POST con el cuerpo en JSON', async () => {
    fetch.mockResolvedValue(respuesta(201, { id_lote: 5 }));
    const lote = await crearLote({ nombreArchivo: 'a.csv' });
    const [ruta, opciones] = fetch.mock.calls[0];
    expect(ruta).toBe('/api/lotes');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(opciones.body)).toEqual({ nombreArchivo: 'a.csv' });
    expect(lote.id_lote).toBe(5);
  });

  it('obtenerLote, actualizarLote y eliminarLote usan los metodos correctos', async () => {
    fetch.mockResolvedValueOnce(respuesta(200, { id_lote: 2 }));
    await obtenerLote(2);
    fetch.mockResolvedValueOnce(respuesta(200, { id_lote: 2 }));
    await actualizarLote(2, { formato: 'ZIP' });
    fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => { throw new Error('sin contenido'); } });
    const resultado = await eliminarLote(2);
    expect(fetch.mock.calls.map(([ruta, op]) => `${op.method} ${ruta}`)).toEqual([
      'GET /api/lotes/2', 'PUT /api/lotes/2', 'DELETE /api/lotes/2',
    ]);
    expect(resultado).toBeNull();
  });

  it('convierte una respuesta de error en un ErrorApi con codigo y detalles', async () => {
    fetch.mockResolvedValue(respuesta(400, { error: 'Datos invalidos', detalles: ['formato debe ser XLSX'] }));
    await expect(crearLote({})).rejects.toMatchObject({ name: 'ErrorApi', estado: 400, message: 'Datos invalidos', detalles: ['formato debe ser XLSX'] });
  });

  it('si no hay conexion lanza un ErrorApi con mensaje claro', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(listarLotes()).rejects.toBeInstanceOf(ErrorApi);
    await expect(listarLotes()).rejects.toMatchObject({ estado: 0 });
  });
});

describe('useLotes', () => {
  it('carga los lotes y deja de estar cargando', async () => {
    fetch.mockResolvedValue(respuesta(200, { total: 2, lotes: [{ id_lote: 1 }, { id_lote: 2 }] }));
    const { result } = renderHook(() => useLotes());
    expect(result.current.cargando).toBe(true);
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.lotes).toHaveLength(2);
    expect(result.current.error).toBeNull();
  });

  it('guarda el error cuando la API falla', async () => {
    fetch.mockResolvedValue(respuesta(500, { error: 'Error interno del servidor', detalles: [] }));
    const { result } = renderHook(() => useLotes());
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.error.message).toBe('Error interno del servidor');
  });

  it('vuelve a consultar con recargar() y cuando cambian los filtros', async () => {
    fetch.mockResolvedValue(respuesta(200, { total: 0, lotes: [] }));
    const { result, rerender } = renderHook(({ filtros }) => useLotes(filtros), { initialProps: { filtros: { formato: '' } } });
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(fetch).toHaveBeenCalledTimes(1);
    act(() => result.current.recargar());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    rerender({ filtros: { formato: 'CSV' } });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    expect(fetch.mock.calls[2][0]).toBe('/api/lotes?formato=CSV');
  });
});

describe('useFormulario', () => {
  const evento = (name, value, extra = {}) => ({ target: { name, value, type: 'text', ...extra } });

  it('actualiza valores con manejarCambio, incluidas las casillas', () => {
    const { result } = renderHook(() => useFormulario({ nombre: '', prueba: false }));
    act(() => result.current.manejarCambio(evento('nombre', 'abc')));
    act(() => result.current.manejarCambio(evento('prueba', '', { type: 'checkbox', checked: true })));
    expect(result.current.valores).toEqual({ nombre: 'abc', prueba: true });
  });

  it('no envia si la validacion del navegador falla', async () => {
    const alEnviar = vi.fn();
    const { result } = renderHook(() => useFormulario({ nombre: '' }, (v) => (v.nombre ? {} : { nombre: 'Obligatorio' })));
    await act(async () => { await result.current.manejarEnvio(alEnviar)({ preventDefault: () => {} }); });
    expect(alEnviar).not.toHaveBeenCalled();
    expect(result.current.errores.nombre).toBe('Obligatorio');
  });

  it('envia los valores y evita la recarga de la pagina (preventDefault)', async () => {
    const alEnviar = vi.fn().mockResolvedValue();
    const preventDefault = vi.fn();
    const { result } = renderHook(() => useFormulario({ nombre: 'x' }));
    await act(async () => { await result.current.manejarEnvio(alEnviar)({ preventDefault }); });
    expect(preventDefault).toHaveBeenCalled();
    expect(alEnviar).toHaveBeenCalledWith({ nombre: 'x' });
  });

  it('asigna los errores del servidor al campo correspondiente', async () => {
    const alEnviar = vi.fn().mockRejectedValue(new ErrorApi('Datos invalidos', 400, ['totalFilas debe ser un entero entre 0 y 1000000.', 'formato debe ser XLSX, CSV, TXT o ZIP.']));
    const { result } = renderHook(() => useFormulario({ totalFilas: '', formato: '' }));
    await act(async () => { await result.current.manejarEnvio(alEnviar)({ preventDefault: () => {} }); });
    expect(result.current.errores.totalFilas).toContain('totalFilas debe ser');
    expect(result.current.errores.formato).toContain('formato debe ser');
    expect(result.current.errorGeneral.estado).toBe(400);
  });
});
