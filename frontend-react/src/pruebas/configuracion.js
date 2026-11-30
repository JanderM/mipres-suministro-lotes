/* configuracion.js - Preparacion de las pruebas (Vitest)
   Evidencia GA7-220501096-AA4-EV03
   Agrega los comprobadores de jest-dom (toBeInTheDocument, etc.) y limpia la pantalla entre pruebas. */
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());
