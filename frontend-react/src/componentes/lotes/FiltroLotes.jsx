/* =========================================================================
   FiltroLotes.jsx  -  Filtros del historial (formato y operador)
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     valores     objeto { formato, idOperador } con los filtros actuales
     alCambiar   funcion que recibe el objeto de filtros actualizado
     alLimpiar   funcion para quitar todos los filtros
   Es un componente "controlado": no guarda estado propio, lo recibe del padre.
   ========================================================================= */
import BotonAccion from '../comunes/BotonAccion.jsx';

export const FORMATOS = ['XLSX', 'CSV', 'TXT', 'ZIP'];

export default function FiltroLotes({ valores, alCambiar, alLimpiar }) {
  // onChange: actualiza solo el filtro que cambio, conservando el otro.
  const manejarCambio = (evento) => alCambiar({ ...valores, [evento.target.name]: evento.target.value });

  return (
    <form className="row g-3 align-items-end mb-3" onSubmit={(e) => e.preventDefault()} aria-label="Filtros del historial">
      <div className="col-sm-4 col-md-3">
        <label htmlFor="filtro-formato" className="form-label fw-semibold">Formato</label>
        <select id="filtro-formato" name="formato" className="form-select" value={valores.formato} onChange={manejarCambio}>
          <option value="">Todos</option>
          {FORMATOS.map((formato) => <option key={formato} value={formato}>{formato}</option>)}
        </select>
      </div>
      <div className="col-sm-4 col-md-3">
        <label htmlFor="filtro-operador" className="form-label fw-semibold">ID del operador</label>
        <input
          id="filtro-operador" name="idOperador" className="form-control" inputMode="numeric" autoComplete="off"
          value={valores.idOperador} onChange={manejarCambio}
        />
      </div>
      <div className="col-auto">
        <BotonAccion variante="secundario" alHacerClic={alLimpiar}>Limpiar filtros</BotonAccion>
      </div>
    </form>
  );
}
