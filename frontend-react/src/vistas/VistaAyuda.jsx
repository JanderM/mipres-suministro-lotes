/* =========================================================================
   VistaAyuda.jsx  -  Preguntas frecuentes sobre el modulo de lotes
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Usa el componente reutilizable PreguntaFrecuente para cada pregunta.
   ========================================================================= */
import PreguntaFrecuente from '../componentes/comunes/PreguntaFrecuente.jsx';

export default function VistaAyuda() {
  return (
    <>
      <h2 className="h4 mb-3">Ayuda</h2>
      <PreguntaFrecuente pregunta="¿Qué es un lote?">
        Un lote es el conjunto de registros de suministro que se envían juntos a MIPRES desde un archivo (XLSX, CSV, TXT o ZIP).
        El historial guarda cuántos se enviaron bien, cuántos fallaron y cuántos tuvieron error.
      </PreguntaFrecuente>
      <PreguntaFrecuente pregunta="¿Qué significa el modo de prueba?">
        En modo de prueba el envío no afecta el sistema real. Se usa para revisar el archivo antes del envío definitivo.
      </PreguntaFrecuente>
      <PreguntaFrecuente pregunta="¿Por qué el sistema rechaza mi formulario?">
        El servidor revisa los datos: el formato debe ser XLSX, CSV, TXT o ZIP; los totales deben ser números enteros desde 0;
        y la suma de exitosos, fallidos y con error no puede ser mayor que el total de filas.
      </PreguntaFrecuente>
      <PreguntaFrecuente pregunta="¿Puedo recuperar un lote eliminado?">
        No. La eliminación es definitiva, por eso el sistema pide confirmación antes de borrar.
      </PreguntaFrecuente>
    </>
  );
}
