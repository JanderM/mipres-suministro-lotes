/* =========================================================================
   TablaLotes.jsx  -  Tabla del historial de lotes
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props: lotes (arreglo), alVer, alEditar, alEliminar (se pasan a cada FilaLote).
   Recorre el arreglo con map(): se dibuja un <FilaLote> por cada lote.
   "key" ayuda a React a identificar cada fila cuando la lista cambia.
   ========================================================================= */
import FilaLote from './FilaLote.jsx';

export default function TablaLotes({ lotes, alVer, alEditar, alEliminar }) {
  if (lotes.length === 0) {
    return <p className="text-muted">No hay lotes para mostrar.</p>;
  }
  return (
    <div className="table-responsive">
      <table className="table table-bordered table-hover align-middle">
        <thead className="table-light">
          <tr>
            <th>ID</th><th>Operador</th><th>Archivo</th><th>Formato</th><th>Prueba</th>
            <th className="text-end">Total</th><th className="text-end">Exitosos</th>
            <th className="text-end">Fallidos</th><th className="text-end">Con error</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {lotes.map((lote) => (
            <FilaLote key={lote.id_lote} lote={lote} alVer={alVer} alEditar={alEditar} alEliminar={alEliminar} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
