/* =========================================================================
   VistaHistorial.jsx  -  Pagina del historial de lotes
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Funciones (historias de usuario del modulo de lotes):
     - Consultar el historial (GET /api/lotes)         -> useLotes
     - Filtrar por formato y operador                  -> FiltroLotes
     - Ver el detalle de un lote                       -> DetalleLote
     - Editar un lote (va a la vista VistaLote)
     - Eliminar un lote con confirmacion (DELETE)      -> DialogoConfirmacion
   Estado que maneja esta vista: filtros, lote seleccionado, lote por eliminar y mensajes.
   ========================================================================= */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useLotes from '../hooks/useLotes.js';
import { eliminarLote } from '../servicios/apiLotes.js';
import FiltroLotes from '../componentes/lotes/FiltroLotes.jsx';
import TablaLotes from '../componentes/lotes/TablaLotes.jsx';
import DetalleLote from '../componentes/lotes/DetalleLote.jsx';
import AlertaError from '../componentes/comunes/AlertaError.jsx';
import DialogoConfirmacion from '../componentes/comunes/DialogoConfirmacion.jsx';

const FILTROS_VACIOS = { formato: '', idOperador: '' };

export default function VistaHistorial() {
  const navegar = useNavigate();
  const ubicacion = useLocation();

  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [seleccionado, setSeleccionado] = useState(null);   // lote que se muestra en el detalle
  const [porEliminar, setPorEliminar] = useState(null);     // lote que espera confirmacion
  // El mensaje de exito puede venir de otra vista (ej. "Lote registrado") por el estado de la ruta.
  const [mensajeOk, setMensajeOk] = useState(ubicacion.state?.mensaje ?? '');
  const [errorAccion, setErrorAccion] = useState(null);

  const { lotes, cargando, error, recargar } = useLotes(filtros);

  async function confirmarEliminacion() {
    const lote = porEliminar;
    setPorEliminar(null);
    try {
      await eliminarLote(lote.id_lote);
      setMensajeOk(`Lote ${lote.id_lote} eliminado correctamente.`);
      setErrorAccion(null);
      if (seleccionado?.id_lote === lote.id_lote) setSeleccionado(null);
      recargar();
    } catch (falla) {
      setMensajeOk('');
      setErrorAccion(falla);
    }
  }

  return (
    <>
      <h2 className="h4 mb-3">Historial de lotes</h2>

      {mensajeOk && <div className="alert alert-success" role="status">{mensajeOk}</div>}
      <AlertaError mensaje={error?.message} detalles={error?.detalles} />
      <AlertaError mensaje={errorAccion?.message} detalles={errorAccion?.detalles} />

      <FiltroLotes valores={filtros} alCambiar={setFiltros} alLimpiar={() => setFiltros(FILTROS_VACIOS)} />

      <DetalleLote lote={seleccionado} alCerrar={() => setSeleccionado(null)} />

      {cargando ? (
        <p role="status">Cargando lotes...</p>
      ) : (
        <>
          <p className="text-muted" role="status">{lotes.length} lote(s) encontrado(s).</p>
          <TablaLotes
            lotes={lotes}
            alVer={setSeleccionado}
            alEditar={(lote) => navegar(`/lotes/${lote.id_lote}/editar`)}
            alEliminar={setPorEliminar}
          />
        </>
      )}

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        titulo="Eliminar lote"
        mensaje={porEliminar ? `Se eliminara el lote ${porEliminar.id_lote} (${porEliminar.nombre_archivo}). Esta accion no se puede deshacer.` : ''}
        textoConfirmar="Si, eliminar"
        alConfirmar={confirmarEliminacion}
        alCancelar={() => setPorEliminar(null)}
      />
    </>
  );
}
