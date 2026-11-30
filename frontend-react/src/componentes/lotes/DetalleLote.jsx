/* =========================================================================
   DetalleLote.jsx  -  Panel con todos los datos de un lote
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Props: lote (objeto de la API) y alCerrar (funcion). Si lote es null no dibuja nada.
   ========================================================================= */
import BotonAccion from '../comunes/BotonAccion.jsx';

export default function DetalleLote({ lote, alCerrar }) {
  if (!lote) return null;
  const filas = [
    ['ID del lote', lote.id_lote],
    ['ID del operador', lote.id_operador],
    ['Archivo', lote.nombre_archivo],
    ['Formato', lote.formato],
    ['Modo de prueba', lote.modo_prueba ? 'Sí' : 'No'],
    ['Fecha de ejecución', lote.fecha_ejecucion],
    ['Total de filas', lote.total_filas],
    ['Exitosos', lote.exitosos],
    ['Fallidos', lote.fallidos],
    ['Con error', lote.con_error],
  ];
  return (
    <section className="card mb-4" aria-labelledby="titulo-detalle">
      <div className="card-body">
        <h2 id="titulo-detalle" className="h5">Detalle del lote {lote.id_lote}</h2>
        <dl className="row mb-3">
          {filas.map(([etiqueta, valor]) => (
            <div className="col-sm-6 d-flex" key={etiqueta}>
              <dt className="me-2">{etiqueta}:</dt>
              <dd className="mb-1">{valor}</dd>
            </div>
          ))}
        </dl>
        <BotonAccion variante="secundario" alHacerClic={alCerrar}>Cerrar detalle</BotonAccion>
      </div>
    </section>
  );
}
