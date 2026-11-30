/* =========================================================================
   SesionProvider.jsx  -  Contexto con el operador que esta usando la app
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Usa la Context API de React para compartir el operador con cualquier
   componente, sin pasarlo de padre a hijo por props (evita el "prop drilling").

   NOTA: la vista de inicio de sesion (VistaLogin) no hace parte de este
   modulo. Mientras tanto, el proveedor entrega un operador de demostracion
   que coincide con el operador 1 de la base de datos de ejemplo.
   ========================================================================= */
import { createContext, useMemo, useState } from 'react';

export const SesionContexto = createContext(null);

const OPERADOR_DEMO = { id: 1, usuario: 'jmesa01', nombre: 'Jander Mesa' };

export default function SesionProvider({ children }) {
  const [operador, setOperador] = useState(OPERADOR_DEMO);

  // useMemo evita crear un objeto nuevo en cada dibujo (y repintar a los consumidores sin necesidad).
  const valor = useMemo(() => ({ operador, cambiarOperador: setOperador }), [operador]);

  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>;
}
