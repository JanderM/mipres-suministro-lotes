/* =========================================================================
   App.jsx  -  Componente raiz de la aplicacion
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   Arbol de componentes (ver el documento GA7-220501096-AA4-EV02):
     App -> SesionProvider -> Layout -> (Encabezado, BarraNavegacion, Rutas, PiePagina)
   Las rutas conectan cada direccion con su vista (React Router).
   El enrutador (BrowserRouter) se pone en main.jsx; asi las pruebas pueden
   usar otro enrutador (MemoryRouter) sin cambiar este archivo.
   ========================================================================= */
import { Navigate, Route, Routes } from 'react-router-dom';
import SesionProvider from './contexto/SesionProvider.jsx';
import Layout from './componentes/estructura/Layout.jsx';
import VistaHistorial from './vistas/VistaHistorial.jsx';
import VistaLote from './vistas/VistaLote.jsx';
import VistaAyuda from './vistas/VistaAyuda.jsx';

export default function App() {
  return (
    <SesionProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/historial" replace />} />
          <Route path="historial" element={<VistaHistorial />} />
          <Route path="lotes/nuevo" element={<VistaLote />} />
          <Route path="lotes/:id/editar" element={<VistaLote />} />
          <Route path="ayuda" element={<VistaAyuda />} />
          <Route path="*" element={<p>Pagina no encontrada.</p>} />
        </Route>
      </Routes>
    </SesionProvider>
  );
}
