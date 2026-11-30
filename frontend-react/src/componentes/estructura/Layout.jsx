/* =========================================================================
   Layout.jsx  -  Estructura comun de todas las paginas
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   Dibuja encabezado, navegacion, el contenido de la vista actual (<Outlet />)
   y el pie. Se escribe una sola vez y lo comparten todas las vistas.
   ========================================================================= */
import { Outlet } from 'react-router-dom';
import Encabezado from './Encabezado.jsx';
import BarraNavegacion from './BarraNavegacion.jsx';
import PiePagina from './PiePagina.jsx';

export default function Layout() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <Encabezado />
      <BarraNavegacion />
      <main className="container py-4 flex-grow-1">
        <Outlet />
      </main>
      <PiePagina />
    </div>
  );
}
