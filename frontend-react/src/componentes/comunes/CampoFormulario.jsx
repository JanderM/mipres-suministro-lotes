/* =========================================================================
   CampoFormulario.jsx  -  Etiqueta + campo + mensaje de error
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Props:
     id          identificador del campo (une la etiqueta con el campo)
     etiqueta    texto de la etiqueta
     nombre      atributo name (el hook useFormulario lo usa para saber que campo cambio)
     valor       valor actual (campo controlado)
     alCambiar   funcion que se llama en cada cambio (evento onChange)
     error       mensaje de error (opcional)
     opciones    arreglo de textos: si se envia, se dibuja una lista desplegable
     tipo        'text' (por defecto), 'checkbox', etc.
     deshabilitado, ayuda, marcador   opcionales
   Accesibilidad: la etiqueta esta asociada al campo y el error usa role="alert".
   ========================================================================= */
export default function CampoFormulario({
  id, etiqueta, nombre, valor, alCambiar, error, opciones, tipo = 'text', deshabilitado = false, ayuda, marcador,
}) {
  const idError = `${id}-error`;
  const propiedadesComunes = {
    id,
    name: nombre ?? id,
    disabled: deshabilitado,
    onChange: alCambiar,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? idError : undefined,
  };

  // Casilla de verificacion (ej. "Modo de prueba"): la etiqueta va junto a la casilla.
  if (tipo === 'checkbox') {
    return (
      <div className="form-check mb-3">
        <input {...propiedadesComunes} type="checkbox" className="form-check-input" checked={Boolean(valor)} />
        <label htmlFor={id} className="form-check-label">{etiqueta}</label>
      </div>
    );
  }

  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-semibold">{etiqueta}</label>
      {opciones ? (
        <select {...propiedadesComunes} value={valor} className={`form-select${error ? ' is-invalid' : ''}`}>
          <option value="">Seleccione...</option>
          {opciones.map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
        </select>
      ) : (
        <input
          {...propiedadesComunes}
          type={tipo}
          value={valor}
          placeholder={marcador}
          autoComplete="off"
          className={`form-control${error ? ' is-invalid' : ''}`}
        />
      )}
      {ayuda && !error && <div className="form-text">{ayuda}</div>}
      {error && <div id={idError} className="invalid-feedback d-block" role="alert">{error}</div>}
    </div>
  );
}
