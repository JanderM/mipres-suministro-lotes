/* =========================================================================
   FilaLote.jsx  -  Una fila de la tabla del historial
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     lote         objeto del lote tal como lo devuelve la API (id_lote, nombre_archivo, ...)
     alVer, alEditar, alEliminar   funciones que reciben el lote
   Cada boton usa el evento onClick con una funcion flecha para enviar el lote.
   ========================================================================= */
import BotonAccion from '../comunes/BotonAccion.jsx';

export default function FilaLote({ lote, alVer, alEditar, alEliminar }) {
  return (
    <tr>
      <td>{lote.id_lote}</td>
      <td>{lote.id_operador}</td>
      <td>{lote.nombre_archivo}</td>
      <td>{lote.formato}</td>
      <td>{lote.modo_prueba ? 'Sí' : 'No'}</td>
      <td className="text-end">{lote.total_filas}</td>
      <td className="text-end">{lote.exitosos}</td>
      <td className="text-end">{lote.fallidos}</td>
      <td className="text-end">{lote.con_error}</td>
      <td className="text-nowrap">
        <span className="d-inline-flex gap-1">
          <BotonAccion pequeno variante="secundario" alHacerClic={() => alVer(lote)} aria-label={`Ver el lote ${lote.id_lote}`}>Ver</BotonAccion>
          <BotonAccion pequeno variante="secundario" alHacerClic={() => alEditar(lote)} aria-label={`Editar el lote ${lote.id_lote}`}>Editar</BotonAccion>
          <BotonAccion pequeno variante="peligro" alHacerClic={() => alEliminar(lote)} aria-label={`Eliminar el lote ${lote.id_lote}`}>Eliminar</BotonAccion>
        </span>
      </td>
    </tr>
  );
}
