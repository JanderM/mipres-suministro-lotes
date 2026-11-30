/* =========================================================================
   VistaLote.jsx  -  Formulario para registrar o editar un lote
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   - Ruta /lotes/nuevo          -> modo "registrar" (POST /api/lotes)
   - Ruta /lotes/:id/editar     -> modo "editar" (GET para cargar y PUT para guardar)
   Usa el hook useFormulario para los valores/errores y CampoFormulario para
   cada campo. Los errores de validacion del servidor se muestran junto al
   campo correspondiente. Al guardar, vuelve al historial con un mensaje.
   ========================================================================= */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import useFormulario from '../hooks/useFormulario.js';
import useSesion from '../hooks/useSesion.js';
import { actualizarLote, crearLote, obtenerLote } from '../servicios/apiLotes.js';
import CampoFormulario from '../componentes/comunes/CampoFormulario.jsx';
import BotonAccion from '../componentes/comunes/BotonAccion.jsx';
import AlertaError from '../componentes/comunes/AlertaError.jsx';
import { FORMATOS } from '../componentes/lotes/FiltroLotes.jsx';

// Convierte el texto de un campo numerico: vacio -> undefined, "12" -> 12, otro texto -> se envia tal cual
// para que el servidor lo rechace con un mensaje claro.
function leerNumero(texto) {
  const limpio = String(texto).trim();
  if (limpio === '') return undefined;
  return /^-?\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : limpio;
}

// Validacion rapida en el navegador (la definitiva la hace el servidor).
function validarFormulario(valores) {
  const errores = {};
  if (!String(valores.idOperador).trim()) errores.idOperador = 'Escribe el ID del operador.';
  if (!valores.nombreArchivo.trim()) errores.nombreArchivo = 'Escribe el nombre del archivo.';
  if (!valores.formato) errores.formato = 'Elige el formato.';
  if (!String(valores.totalFilas).trim()) errores.totalFilas = 'Escribe el total de filas.';
  return errores;
}

export default function VistaLote() {
  const { id } = useParams();                 // undefined al registrar; numero (texto) al editar
  const esEdicion = id !== undefined;
  const navegar = useNavigate();
  const { operador } = useSesion();

  const [cargando, setCargando] = useState(esEdicion);
  const [errorCarga, setErrorCarga] = useState(null);

  const { valores, errores, errorGeneral, enviando, manejarCambio, establecerValores, manejarEnvio } = useFormulario(
    {
      idOperador: String(operador.id), nombreArchivo: '', formato: '', modoPrueba: true,
      totalFilas: '', exitosos: '0', fallidos: '0', conError: '0',
    },
    validarFormulario
  );

  // En modo edicion: se piden los datos del lote al aparecer la vista.
  useEffect(() => {
    if (!esEdicion) return undefined;
    let activo = true; // evita actualizar el estado si la vista ya se cerro
    obtenerLote(id)
      .then((lote) => {
        if (!activo) return;
        establecerValores({
          idOperador: String(lote.id_operador), nombreArchivo: lote.nombre_archivo, formato: lote.formato,
          modoPrueba: lote.modo_prueba === 1, totalFilas: String(lote.total_filas), exitosos: String(lote.exitosos),
          fallidos: String(lote.fallidos), conError: String(lote.con_error),
        });
        setCargando(false);
      })
      .catch((falla) => { if (activo) { setErrorCarga(falla); setCargando(false); } });
    return () => { activo = false; };
  }, [esEdicion, id, establecerValores]);

  async function guardar(datos) {
    const cuerpo = {
      nombreArchivo: datos.nombreArchivo, formato: datos.formato, modoPrueba: datos.modoPrueba,
      totalFilas: leerNumero(datos.totalFilas), exitosos: leerNumero(datos.exitosos),
      fallidos: leerNumero(datos.fallidos), conError: leerNumero(datos.conError),
    };
    if (esEdicion) {
      await actualizarLote(id, cuerpo);
      navegar('/historial', { state: { mensaje: `Lote ${id} actualizado correctamente.` } });
    } else {
      const nuevo = await crearLote({ ...cuerpo, idOperador: leerNumero(datos.idOperador) });
      navegar('/historial', { state: { mensaje: `Lote ${nuevo.id_lote} registrado correctamente.` } });
    }
  }

  if (cargando) return <p role="status">Cargando lote...</p>;
  if (errorCarga) return <AlertaError mensaje={errorCarga.message} detalles={errorCarga.detalles} />;

  return (
    <>
      <h2 className="h4 mb-3">{esEdicion ? `Editar lote ${id}` : 'Registrar lote'}</h2>
      <AlertaError mensaje={errorGeneral ? `${errorGeneral.message} (codigo ${errorGeneral.estado})` : null} />

      <form onSubmit={manejarEnvio(guardar)} noValidate>
        <div className="row">
          <div className="col-md-4">
            <CampoFormulario id="idOperador" etiqueta="ID del operador" valor={valores.idOperador}
              alCambiar={manejarCambio} error={errores.idOperador} deshabilitado={esEdicion} />
          </div>
          <div className="col-md-8">
            <CampoFormulario id="nombreArchivo" etiqueta="Nombre del archivo" valor={valores.nombreArchivo}
              alCambiar={manejarCambio} error={errores.nombreArchivo} marcador="suministros_noviembre.xlsx" />
          </div>
        </div>
        <div className="row">
          <div className="col-md-3">
            <CampoFormulario id="formato" etiqueta="Formato" valor={valores.formato} opciones={FORMATOS}
              alCambiar={manejarCambio} error={errores.formato} />
          </div>
          <div className="col-md-3">
            <CampoFormulario id="totalFilas" etiqueta="Total de filas" valor={valores.totalFilas}
              alCambiar={manejarCambio} error={errores.totalFilas} />
          </div>
          <div className="col-md-2">
            <CampoFormulario id="exitosos" etiqueta="Exitosos" valor={valores.exitosos}
              alCambiar={manejarCambio} error={errores.exitosos} />
          </div>
          <div className="col-md-2">
            <CampoFormulario id="fallidos" etiqueta="Fallidos" valor={valores.fallidos}
              alCambiar={manejarCambio} error={errores.fallidos} />
          </div>
          <div className="col-md-2">
            <CampoFormulario id="conError" etiqueta="Con error" valor={valores.conError}
              alCambiar={manejarCambio} error={errores.conError} />
          </div>
        </div>
        <CampoFormulario id="modoPrueba" tipo="checkbox" etiqueta="Modo de prueba" valor={valores.modoPrueba}
          alCambiar={manejarCambio} />

        <div className="d-flex gap-2">
          <BotonAccion tipo="submit" cargando={enviando}>{esEdicion ? 'Guardar cambios' : 'Guardar lote'}</BotonAccion>
          <BotonAccion variante="secundario" alHacerClic={() => navegar('/historial')}>Cancelar</BotonAccion>
        </div>
      </form>
    </>
  );
}
