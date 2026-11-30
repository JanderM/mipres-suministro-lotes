/* =========================================================================
   useFormulario.js  -  Hook que maneja los valores, errores y envio de un formulario
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Parametros:
     valoresIniciales  objeto con los valores de partida de los campos.
     validar           funcion (valores) => objeto { campo: 'mensaje' } con los errores (vacio si todo esta bien).
   Devuelve:
     valores, errores, errorGeneral, enviando,
     manejarCambio(evento)      -> para el onChange de cada campo (usa el atributo name).
     establecerValores(obj)     -> carga valores (por ejemplo, al editar).
     manejarEnvio(alEnviar)     -> devuelve el onSubmit del formulario.
   La validacion del navegador es una ayuda; la validacion definitiva la hace
   el servidor, y sus mensajes se muestran en el campo correspondiente.
   ========================================================================= */
import { useCallback, useState } from 'react';
import { ErrorApi } from '../servicios/apiLotes.js';

// Convierte los detalles del servidor ("totalFilas debe ser...") en { totalFilas: 'mensaje' }.
function detallesAErrores(detalles, campos) {
  const errores = {};
  detalles.forEach((detalle) => {
    const campo = campos.find((c) => detalle.startsWith(c));
    if (campo && !errores[campo]) errores[campo] = detalle;
  });
  return errores;
}

export default function useFormulario(valoresIniciales, validar = () => ({})) {
  const [valores, setValores] = useState(valoresIniciales);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // Actualiza un campo. Sirve para texto, listas y casillas (checkbox).
  const manejarCambio = useCallback((evento) => {
    const { name, value, type, checked } = evento.target;
    setValores((anteriores) => ({ ...anteriores, [name]: type === 'checkbox' ? checked : value }));
    setErrores((anteriores) => ({ ...anteriores, [name]: undefined })); // quita el error al corregir
  }, []);

  const establecerValores = useCallback((nuevos) => setValores((anteriores) => ({ ...anteriores, ...nuevos })), []);

  const manejarEnvio = (alEnviar) => async (evento) => {
    evento.preventDefault(); // evita que el navegador recargue la pagina
    setErrorGeneral(null);

    const erroresCliente = validar(valores);
    if (Object.keys(erroresCliente).length > 0) {
      setErrores(erroresCliente);
      return;
    }

    setEnviando(true);
    try {
      await alEnviar(valores);
    } catch (falla) {
      if (falla instanceof ErrorApi) {
        setErrorGeneral(falla);
        setErrores(detallesAErrores(falla.detalles, Object.keys(valores)));
      } else {
        throw falla;
      }
    } finally {
      setEnviando(false);
    }
  };

  return { valores, errores, errorGeneral, enviando, manejarCambio, establecerValores, manejarEnvio };
}
