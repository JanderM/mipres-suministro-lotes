/* =========================================================================
   componentes.test.jsx  -  Pruebas de los componentes reutilizables y de lotes
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Se prueba lo que ve y hace la persona: textos, botones y mensajes.
   ========================================================================= */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CampoFormulario from '../componentes/comunes/CampoFormulario.jsx';
import BotonAccion from '../componentes/comunes/BotonAccion.jsx';
import AlertaError from '../componentes/comunes/AlertaError.jsx';
import DialogoConfirmacion from '../componentes/comunes/DialogoConfirmacion.jsx';
import PreguntaFrecuente from '../componentes/comunes/PreguntaFrecuente.jsx';
import FiltroLotes from '../componentes/lotes/FiltroLotes.jsx';
import FilaLote from '../componentes/lotes/FilaLote.jsx';
import TablaLotes from '../componentes/lotes/TablaLotes.jsx';
import DetalleLote from '../componentes/lotes/DetalleLote.jsx';

const LOTE = {
  id_lote: 7, id_operador: 1, nombre_archivo: 'suministros.xlsx', formato: 'XLSX', modo_prueba: 1,
  fecha_ejecucion: '2026-11-30 10:00:00', total_filas: 100, exitosos: 90, fallidos: 6, con_error: 4,
};

describe('CampoFormulario', () => {
  it('asocia la etiqueta con el campo', () => {
    render(<CampoFormulario id="nombre" etiqueta="Nombre" valor="" alCambiar={() => {}} />);
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
  });

  it('muestra el error con role="alert" y marca el campo como invalido', () => {
    render(<CampoFormulario id="nombre" etiqueta="Nombre" valor="" alCambiar={() => {}} error="Campo obligatorio" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Campo obligatorio');
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true');
  });

  it('llama a alCambiar cuando la persona escribe', async () => {
    const alCambiar = vi.fn();
    render(<CampoFormulario id="nombre" etiqueta="Nombre" valor="" alCambiar={alCambiar} />);
    await userEvent.type(screen.getByLabelText('Nombre'), 'a');
    expect(alCambiar).toHaveBeenCalledTimes(1);
  });

  it('dibuja una lista desplegable cuando recibe opciones', () => {
    render(<CampoFormulario id="formato" etiqueta="Formato" valor="" opciones={['CSV', 'ZIP']} alCambiar={() => {}} />);
    expect(screen.getByRole('combobox', { name: 'Formato' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'ZIP' })).toBeInTheDocument();
  });

  it('dibuja una casilla cuando el tipo es checkbox', () => {
    render(<CampoFormulario id="prueba" tipo="checkbox" etiqueta="Modo de prueba" valor alCambiar={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Modo de prueba' })).toBeChecked();
  });
});

describe('BotonAccion', () => {
  it('ejecuta alHacerClic al presionarlo', async () => {
    const alHacerClic = vi.fn();
    render(<BotonAccion alHacerClic={alHacerClic}>Guardar</BotonAccion>);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(alHacerClic).toHaveBeenCalledTimes(1);
  });

  it('se deshabilita y muestra "Procesando..." mientras carga', () => {
    render(<BotonAccion cargando>Guardar</BotonAccion>);
    const boton = screen.getByRole('button', { name: 'Procesando...' });
    expect(boton).toBeDisabled();
  });
});

describe('AlertaError', () => {
  it('no dibuja nada si no hay mensaje', () => {
    const { container } = render(<AlertaError mensaje={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra el mensaje y la lista de detalles', () => {
    render(<AlertaError mensaje="Datos invalidos" detalles={['formato debe ser XLSX', 'totalFilas debe ser un entero']} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Datos invalidos');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('DialogoConfirmacion', () => {
  it('no se dibuja si esta cerrado', () => {
    render(<DialogoConfirmacion abierto={false} titulo="T" mensaje="M" alConfirmar={() => {}} alCancelar={() => {}} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pone el foco en Cancelar y confirma o cancela con los botones', async () => {
    const alConfirmar = vi.fn();
    const alCancelar = vi.fn();
    render(<DialogoConfirmacion abierto titulo="Eliminar" mensaje="Seguro?" textoConfirmar="Si, eliminar" alConfirmar={alConfirmar} alCancelar={alCancelar} />);
    expect(screen.getByRole('dialog', { name: 'Eliminar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Si, eliminar' }));
    expect(alConfirmar).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(alCancelar).toHaveBeenCalledTimes(1);
  });

  it('se cierra con la tecla Escape', async () => {
    const alCancelar = vi.fn();
    render(<DialogoConfirmacion abierto titulo="Eliminar" mensaje="Seguro?" alConfirmar={() => {}} alCancelar={alCancelar} />);
    await userEvent.keyboard('{Escape}');
    expect(alCancelar).toHaveBeenCalledTimes(1);
  });
});

describe('PreguntaFrecuente', () => {
  it('muestra la respuesta solo despues de hacer clic', async () => {
    render(<PreguntaFrecuente pregunta="Que es un lote?">Es un grupo de registros.</PreguntaFrecuente>);
    expect(screen.queryByText('Es un grupo de registros.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Que es un lote/ }));
    expect(screen.getByText('Es un grupo de registros.')).toBeInTheDocument();
  });
});

describe('FiltroLotes', () => {
  it('avisa el filtro que cambio (onChange) conservando el otro', async () => {
    const alCambiar = vi.fn();
    render(<FiltroLotes valores={{ formato: '', idOperador: '3' }} alCambiar={alCambiar} alLimpiar={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText('Formato'), 'CSV');
    expect(alCambiar).toHaveBeenCalledWith({ formato: 'CSV', idOperador: '3' });
  });

  it('llama a alLimpiar con el boton', async () => {
    const alLimpiar = vi.fn();
    render(<FiltroLotes valores={{ formato: 'CSV', idOperador: '' }} alCambiar={() => {}} alLimpiar={alLimpiar} />);
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(alLimpiar).toHaveBeenCalledTimes(1);
  });
});

describe('FilaLote y TablaLotes', () => {
  it('FilaLote muestra los datos del lote y envia el lote a cada accion', async () => {
    const alVer = vi.fn(); const alEditar = vi.fn(); const alEliminar = vi.fn();
    render(<table><tbody><FilaLote lote={LOTE} alVer={alVer} alEditar={alEditar} alEliminar={alEliminar} /></tbody></table>);
    expect(screen.getByText('suministros.xlsx')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver el lote 7' }));
    await userEvent.click(screen.getByRole('button', { name: 'Editar el lote 7' }));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar el lote 7' }));
    expect(alVer).toHaveBeenCalledWith(LOTE);
    expect(alEditar).toHaveBeenCalledWith(LOTE);
    expect(alEliminar).toHaveBeenCalledWith(LOTE);
  });

  it('TablaLotes dibuja una fila por lote', () => {
    const lotes = [LOTE, { ...LOTE, id_lote: 8, nombre_archivo: 'otro.csv' }];
    render(<TablaLotes lotes={lotes} alVer={() => {}} alEditar={() => {}} alEliminar={() => {}} />);
    expect(screen.getAllByRole('row')).toHaveLength(3); // encabezado + 2 filas
  });

  it('TablaLotes muestra un aviso cuando no hay lotes', () => {
    render(<TablaLotes lotes={[]} alVer={() => {}} alEditar={() => {}} alEliminar={() => {}} />);
    expect(screen.getByText('No hay lotes para mostrar.')).toBeInTheDocument();
  });
});

describe('DetalleLote', () => {
  it('no dibuja nada si no hay lote', () => {
    const { container } = render(<DetalleLote lote={null} alCerrar={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra los datos del lote y se puede cerrar', async () => {
    const alCerrar = vi.fn();
    render(<DetalleLote lote={LOTE} alCerrar={alCerrar} />);
    expect(screen.getByRole('heading', { name: 'Detalle del lote 7' })).toBeInTheDocument();
    expect(screen.getByText('2026-11-30 10:00:00')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });
});
