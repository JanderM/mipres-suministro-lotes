/* =========================================================================
   useLotes.js  -  Hook que consulta la lista de lotes a la API
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Uso:  const { lotes, cargando, error, recargar } = useLotes({ formato, idOperador });
   - Pide los datos cuando el componente aparece y cada vez que cambian los filtros.
   - Cancela la consulta anterior si los filtros cambian antes de que termine
     (AbortController), para que una respuesta lenta no pise a la nueva.
   ========================================================================= */
import { useCallback, useEffect, useState } from 'react';
import { listarLotes } from '../servicios/apiLotes.js';

export default function useLotes({ formato = '', idOperador = '' } = {}) {
  const [lotes, setLotes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0); // al subir este numero se vuelve a consultar

  useEffect(() => {
    const controlador = new AbortController();
    setCargando(true);
    setError(null);

    listarLotes({ formato, idOperador }, controlador.signal)
      .then((datos) => {
        setLotes(datos);
        setCargando(false);
      })
      .catch((falla) => {
        if (falla.name === 'AbortError') return; // consulta cancelada: no es un error
        setError(falla);
        setCargando(false);
      });

    // Limpieza: se cancela la consulta si el componente se quita o cambian los filtros.
    return () => controlador.abort();
  }, [formato, idOperador, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  return { lotes, cargando, error, recargar };
}
