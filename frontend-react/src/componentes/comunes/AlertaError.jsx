/* =========================================================================
   AlertaError.jsx  -  Mensaje de error accesible
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     mensaje   texto principal (si es null o vacio, no se dibuja nada)
     detalles  arreglo de textos con el detalle de cada error (opcional)
   role="alert" hace que los lectores de pantalla anuncien el error al aparecer.
   ========================================================================= */
export default function AlertaError({ mensaje, detalles = [] }) {
  if (!mensaje) return null;
  return (
    <div className="alert alert-danger" role="alert">
      <strong>{mensaje}</strong>
      {detalles.length > 0 && (
        <ul className="mb-0 mt-1">
          {detalles.map((detalle) => <li key={detalle}>{detalle}</li>)}
        </ul>
      )}
    </div>
  );
}
