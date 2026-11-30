/* =========================================================================
   main.jsx  -  Punto de entrada: monta la aplicacion React en la pagina
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ========================================================================= */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css'; // solo el CSS de Bootstrap (React controla el DOM)
import './estilos/estilos.css';
import App from './App.jsx';

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
