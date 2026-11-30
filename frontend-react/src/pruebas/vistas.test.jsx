/* =========================================================================
   vistas.test.jsx  -  Pruebas de las vistas completas (integracion)
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Se monta la aplicacion completa con MemoryRouter y un "servidor falso"
   (fetch simulado con datos en memoria) y se usa como lo haria una persona.
   ========================================================================= */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';

let lotes;

// Servidor falso: responde a las mismas rutas que la API real.
function instalarServidorFalso() {
  globalThis.fetch = vi.fn(async (ruta, opciones = {}) => {
    const url = new URL(ruta, 'http://localhost');
    const metodo = opciones.method || 'GET';
    const json = (estado, cuerpo) => ({ ok: estado < 300, status: estado, json: async () => cuerpo });
    const id = Number(url.pathname.split('/')[3]);

    if (url.pathname === '/api/lotes' && metodo === 'GET') {
      const formato = url.searchParams.get('formato');
      const filtrados = lotes.filter((l) => !formato || l.formato === formato);
      return json(200, { total: filtrados.length, lotes: filtrados });
    }
    if (url.pathname === '/api/lotes' && metodo === 'POST') {
      const cuerpo = JSON.parse(opciones.body);
      if (cuerpo.formato === 'PDF') return json(400, { error: 'Datos invalidos', detalles: ['formato debe ser XLSX, CSV, TXT o ZIP.'] });
      const nuevo = { id_lote: lotes.length + 10, id_operador: cuerpo.idOperador, nombre_archivo: cuerpo.nombreArchivo, formato: cuerpo.formato,
        modo_prueba: cuerpo.modoPrueba ? 1 : 0, fecha_ejecucion: '2026-11-30 09:00:00', total_filas: cuerpo.totalFilas, exitosos: cuerpo.exitosos, fallidos: cuerpo.fallidos, con_error: cuerpo.conError };
      lotes = [nuevo, ...lotes];
      return json(201, nuevo);
    }
    if (metodo === 'GET') return json(200, lotes.find((l) => l.id_lote === id));
    if (metodo === 'PUT') {
      const cuerpo = JSON.parse(opciones.body);
      lotes = lotes.map((l) => (l.id_lote === id ? { ...l, nombre_archivo: cuerpo.nombreArchivo, formato: cuerpo.formato, total_filas: cuerpo.totalFilas } : l));
      return json(200, lotes.find((l) => l.id_lote === id));
    }
    if (metodo === 'DELETE') { lotes = lotes.filter((l) => l.id_lote !== id); return { ok: true, status: 204, json: async () => null }; }
    return json(404, { error: 'No encontrado' });
  });
}

const abrir = (ruta = '/') => render(<MemoryRouter initialEntries={[ruta]}><App /></MemoryRouter>);

beforeEach(() => {
  lotes = [
    { id_lote: 1, id_operador: 1, nombre_archivo: 'octubre.xlsx', formato: 'XLSX', modo_prueba: 0, fecha_ejecucion: '2026-10-30 16:20:00', total_filas: 120, exitosos: 118, fallidos: 2, con_error: 0 },
    { id_lote: 2, id_operador: 3, nombre_archivo: 'facturados.csv', formato: 'CSV', modo_prueba: 0, fecha_ejecucion: '2026-11-03 09:05:00', total_filas: 48, exitosos: 45, fallidos: 1, con_error: 2 },
  ];
  instalarServidorFalso();
});

describe('Navegacion y estructura', () => {
  it('la ruta raiz lleva al historial y muestra encabezado, navegacion y pie', async () => {
    abrir('/');
    expect(await screen.findByRole('heading', { name: 'Historial de lotes' })).toBeInTheDocument();
    expect(screen.getByText('MIPRES · Suministro por lotes')).toBeInTheDocument();
    expect(screen.getByText('jmesa01')).toBeInTheDocument(); // operador de la sesion (contexto)
    expect(screen.getByRole('navigation', { name: 'Navegacion principal' })).toBeInTheDocument();
    expect(screen.getByText(/Evidencia GA7-220501096-AA4-EV03/)).toBeInTheDocument();
  });

  it('el enlace de la vista actual queda marcado como activo', async () => {
    abrir('/historial');
    await screen.findByText('2 lote(s) encontrado(s).');
    expect(screen.getByRole('link', { name: 'Historial de lotes' })).toHaveClass('active');
  });

  it('se puede navegar a Ayuda con la barra', async () => {
    abrir('/historial');
    await userEvent.click(await screen.findByRole('link', { name: 'Ayuda' }));
    expect(screen.getByRole('heading', { name: 'Ayuda' })).toBeInTheDocument();
  });

  it('una ruta desconocida muestra un aviso', () => {
    abrir('/no-existe');
    expect(screen.getByText('Pagina no encontrada.')).toBeInTheDocument();
  });
});

describe('Historial de lotes', () => {
  it('lista los lotes que devuelve la API', async () => {
    abrir('/historial');
    expect(await screen.findByText('octubre.xlsx')).toBeInTheDocument();
    expect(screen.getByText('facturados.csv')).toBeInTheDocument();
    expect(screen.getByText('2 lote(s) encontrado(s).')).toBeInTheDocument();
  });

  it('filtra por formato (onChange) y consulta de nuevo la API', async () => {
    abrir('/historial');
    await screen.findByText('octubre.xlsx');
    await userEvent.selectOptions(screen.getByLabelText('Formato'), 'CSV');
    await waitFor(() => expect(screen.getByText('1 lote(s) encontrado(s).')).toBeInTheDocument());
    expect(screen.queryByText('octubre.xlsx')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await screen.findByText('2 lote(s) encontrado(s).');
  });

  it('muestra y cierra el detalle de un lote', async () => {
    abrir('/historial');
    await userEvent.click(await screen.findByRole('button', { name: 'Ver el lote 2' }));
    expect(screen.getByRole('heading', { name: 'Detalle del lote 2' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByRole('heading', { name: 'Detalle del lote 2' })).not.toBeInTheDocument();
  });

  it('elimina un lote solo despues de confirmar', async () => {
    abrir('/historial');
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar el lote 1' }));
    const dialogo = screen.getByRole('dialog', { name: 'Eliminar lote' });
    expect(dialogo).toHaveTextContent('Se eliminara el lote 1');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('octubre.xlsx')).toBeInTheDocument(); // cancelar no borra

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar el lote 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Si, eliminar' }));
    expect(await screen.findByText('Lote 1 eliminado correctamente.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('octubre.xlsx')).not.toBeInTheDocument());
  });

  it('muestra un error accesible si la API no responde', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    abrir('/historial');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor');
  });
});

describe('Registrar y editar lotes', () => {
  it('valida en el navegador los campos obligatorios', async () => {
    abrir('/lotes/nuevo');
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar lote' }));
    expect(screen.getByText('Escribe el nombre del archivo.')).toBeInTheDocument();
    expect(screen.getByText('Elige el formato.')).toBeInTheDocument();
    expect(screen.getByText('Escribe el total de filas.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled(); // no se envio nada al servidor
  });

  it('registra un lote y vuelve al historial con el mensaje de confirmacion', async () => {
    abrir('/lotes/nuevo');
    await userEvent.type(await screen.findByLabelText('Nombre del archivo'), 'noviembre.xlsx');
    await userEvent.selectOptions(screen.getByLabelText('Formato'), 'XLSX');
    await userEvent.type(screen.getByLabelText('Total de filas'), '100');
    await userEvent.clear(screen.getByLabelText('Exitosos'));
    await userEvent.type(screen.getByLabelText('Exitosos'), '90');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar lote' }));
    expect(await screen.findByText('Lote 12 registrado correctamente.')).toBeInTheDocument();
    expect(screen.getByText('noviembre.xlsx')).toBeInTheDocument();
    const cuerpo = JSON.parse(fetch.mock.calls.find(([, o]) => o?.method === 'POST')[1].body);
    expect(cuerpo).toMatchObject({ idOperador: 1, nombreArchivo: 'noviembre.xlsx', formato: 'XLSX', totalFilas: 100, exitosos: 90, modoPrueba: true });
  });

  it('muestra los errores que devuelve el servidor junto al campo', async () => {
    abrir('/lotes/nuevo');
    await userEvent.type(await screen.findByLabelText('Nombre del archivo'), 'x.pdf');
    // Se fuerza un formato no permitido: el servidor falso lo rechaza como la API real.
    const formato = screen.getByLabelText('Formato');
    formato.innerHTML += '<option value="PDF">PDF</option>';
    await userEvent.selectOptions(formato, 'PDF');
    await userEvent.type(screen.getByLabelText('Total de filas'), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar lote' }));
    expect(await screen.findByText('formato debe ser XLSX, CSV, TXT o ZIP.')).toBeInTheDocument();
    expect(screen.getByText('Datos invalidos (codigo 400)')).toBeInTheDocument();
  });

  it('carga los datos de un lote para editarlo y guarda los cambios', async () => {
    abrir('/historial');
    await userEvent.click(await screen.findByRole('button', { name: 'Editar el lote 2' }));
    expect(await screen.findByRole('heading', { name: 'Editar lote 2' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre del archivo')).toHaveValue('facturados.csv');
    expect(screen.getByLabelText('ID del operador')).toBeDisabled(); // el operador no se cambia
    await userEvent.clear(screen.getByLabelText('Nombre del archivo'));
    await userEvent.type(screen.getByLabelText('Nombre del archivo'), 'corregido.csv');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Lote 2 actualizado correctamente.')).toBeInTheDocument();
    expect(screen.getByText('corregido.csv')).toBeInTheDocument();
  });
});

describe('Ayuda', () => {
  it('muestra las preguntas y despliega la respuesta', async () => {
    abrir('/ayuda');
    await userEvent.click(screen.getByRole('button', { name: /Qué es un lote/ }));
    expect(screen.getByText(/conjunto de registros de suministro/)).toBeInTheDocument();
  });
});
