/* =========================================================================
   BarraNavegacion.jsx  -  Enlaces para moverse entre las vistas
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   NavLink (React Router) cambia de vista sin recargar la pagina y marca con la
   clase "active" (y aria-current) el enlace de la vista actual.
   ========================================================================= */
import { NavLink } from 'react-router-dom';

const ENLACES = [
  { ruta: '/historial', texto: 'Historial de lotes' },
  { ruta: '/lotes/nuevo', texto: 'Registrar lote' },
  { ruta: '/ayuda', texto: 'Ayuda' },
];

export default function BarraNavegacion() {
  return (
    <nav className="navbar navbar-expand bg-light border-bottom" aria-label="Navegacion principal">
      <ul className="navbar-nav container gap-2">
        {ENLACES.map((enlace) => (
          <li className="nav-item" key={enlace.ruta}>
            <NavLink to={enlace.ruta} className={({ isActive }) => `nav-link${isActive ? ' active fw-bold' : ''}`}>
              {enlace.texto}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
