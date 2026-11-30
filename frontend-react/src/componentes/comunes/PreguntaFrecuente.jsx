/* =========================================================================
   PreguntaFrecuente.jsx  -  Pregunta que se despliega para mostrar la respuesta
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Props: pregunta (texto) y children (la respuesta).
   Usa useState para recordar si esta abierta. aria-expanded informa el estado.
   ========================================================================= */
import { useState } from 'react';

export default function PreguntaFrecuente({ pregunta, children }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="card mb-2">
      <h3 className="h6 mb-0">
        <button
          type="button"
          className="btn btn-link text-start w-100 text-decoration-none fw-semibold"
          aria-expanded={abierta}
          onClick={() => setAbierta(!abierta)}
        >
          {abierta ? '▾' : '▸'} {pregunta}
        </button>
      </h3>
      {abierta && <div className="card-body pt-0">{children}</div>}
    </div>
  );
}
