/* =========================================================================
   BotonAccion.jsx  -  Boton con estilo y estado "cargando"
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     children      texto del boton
     variante      'principal' (verde), 'secundario' (gris), 'peligro' (rojo)
     alHacerClic   funcion para el evento onClick
     tipo          'button' (por defecto) o 'submit'
     cargando      si es true, muestra "Procesando..." y se deshabilita
     deshabilitado, pequeno   opcionales
   ========================================================================= */
const CLASES = {
  principal: 'btn-success',
  secundario: 'btn-secondary',
  peligro: 'btn-danger',
};

export default function BotonAccion({
  children, variante = 'principal', alHacerClic, tipo = 'button', cargando = false, deshabilitado = false, pequeno = false, ...resto
}) {
  return (
    <button
      type={tipo}
      className={`btn ${CLASES[variante]}${pequeno ? ' btn-sm' : ''}`}
      onClick={alHacerClic}
      disabled={deshabilitado || cargando}
      {...resto}
    >
      {cargando ? 'Procesando...' : children}
    </button>
  );
}
