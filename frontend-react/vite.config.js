/* =========================================================================
   vite.config.js  -  Configuracion de Vite (servidor de desarrollo y pruebas)
   Evidencia GA7-220501096-AA4-EV03 - Componente front-end del proyecto
   ---------------------------------------------------------------------
   - plugin de React: permite escribir JSX y recarga la pagina al guardar.
   - proxy: las peticiones a /api se reenvian a la API de lotes (Express).
     Por defecto apunta al modo demostracion (npm run demo, puerto 8083);
     con MySQL real se puede cambiar con MIPRES_API_URL (ej. http://localhost:8082).
   - test: configuracion de Vitest (pruebas de componentes con jsdom).
   ========================================================================= */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const URL_API = process.env.MIPRES_API_URL || 'http://127.0.0.1:8083';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': URL_API } },
  preview: { port: 4173, proxy: { '/api': URL_API } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/pruebas/configuracion.js',
  },
});
