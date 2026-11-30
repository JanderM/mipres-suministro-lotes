/* =========================================================================
   useSesion.js  -  Hook para leer la sesion del operador
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Devuelve { operador, cambiarOperador }. Solo funciona dentro de <SesionProvider>.
   ========================================================================= */
import { useContext } from 'react';
import { SesionContexto } from '../contexto/SesionProvider.jsx';

export default function useSesion() {
  const sesion = useContext(SesionContexto);
  if (sesion === null) {
    throw new Error('useSesion debe usarse dentro de un <SesionProvider>');
  }
  return sesion;
}
