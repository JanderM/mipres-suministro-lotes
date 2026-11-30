/* =========================================================================
   Encabezado.jsx  -  Barra superior de la aplicacion
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Muestra el nombre de la aplicacion y el operador activo (lee la sesion con useSesion).
   ========================================================================= */
import useSesion from '../../hooks/useSesion.js';

export default function Encabezado() {
  const { operador } = useSesion();
  return (
    <header className="encabezado text-white py-3">
      <div className="container d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h1 className="h4 mb-0">MIPRES &middot; Suministro por lotes</h1>
        <span className="small" aria-label="Operador activo">Operador: <strong>{operador.usuario}</strong></span>
      </div>
    </header>
  );
}
