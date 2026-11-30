/* =========================================================================
   DialogoConfirmacion.jsx  -  Ventana que pide confirmar una accion delicada
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     abierto      true para mostrarla
     titulo, mensaje   textos de la ventana
     textoConfirmar    texto del boton que confirma (por defecto "Confirmar")
     alConfirmar, alCancelar   funciones de los dos botones
   Accesibilidad: role="dialog" + aria-modal, el foco inicia en "Cancelar"
   (la opcion mas segura) y la tecla Escape cierra la ventana.
   ========================================================================= */
import { useEffect, useRef } from 'react';
import BotonAccion from './BotonAccion.jsx';

export default function DialogoConfirmacion({
  abierto, titulo, mensaje, textoConfirmar = 'Confirmar', alConfirmar, alCancelar,
}) {
  const botonCancelar = useRef(null);

  // Al abrirse, se pone el foco en "Cancelar".
  useEffect(() => {
    if (abierto && botonCancelar.current) botonCancelar.current.focus();
  }, [abierto]);

  if (!abierto) return null;

  return (
    <>
      <div className="modal-backdrop fade show" />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-dialogo"
        tabIndex={-1}
        onKeyDown={(evento) => { if (evento.key === 'Escape') alCancelar(); }}
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title fs-5" id="titulo-dialogo">{titulo}</h2>
            </div>
            <div className="modal-body">{mensaje}</div>
            <div className="modal-footer">
              <button ref={botonCancelar} type="button" className="btn btn-secondary" onClick={alCancelar}>Cancelar</button>
              <BotonAccion variante="peligro" alHacerClic={alConfirmar}>{textoConfirmar}</BotonAccion>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
