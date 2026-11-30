# Front-end en React — Módulo de lotes (GA7-220501096-AA4-EV03)

Interfaz web del módulo de **lotes** del proyecto MIPRES Suministro por lotes, hecha con **React 18**
(componentes de función con hooks), **Vite**, **React Router** y el CSS de **Bootstrap 5**.
Consume la API REST de lotes (`/api/lotes`, evidencia GA7-220501096-AA3-EV01).

Es la codificación de los componentes definidos en el documento GA7-220501096-AA4-EV02.

## Qué hace
- **Historial de lotes**: consultar, filtrar por formato y operador, ver detalle, editar y eliminar (con confirmación).
- **Registrar / editar lote**: formulario con validación en el navegador y mensajes de validación del servidor junto a cada campo.
- **Ayuda**: preguntas frecuentes desplegables.

## Cómo ejecutarlo (se necesita Node.js 18 o superior)
Abre **dos terminales** en la carpeta del proyecto:

```bash
# Terminal 1: API en modo demostración (datos en memoria, sin MySQL) -> puerto 8083
npm install
npm run demo
```

```bash
# Terminal 2: front-end React -> http://localhost:5173
cd frontend-react
npm install
npm run dev
```

Con MySQL real: `npm run api` (puerto 8082) y, en el front-end, `MIPRES_API_URL=http://127.0.0.1:8082 npm run dev`.

## Pruebas y calidad
```bash
cd frontend-react
npm test        # 47 pruebas (Vitest + React Testing Library)
npm run lint    # ESLint
npm run build   # empaqueta para producción en dist/
```

## Estructura (nombres según los estándares: componentes en PascalCase, funciones en camelCase, carpetas en minúscula)
```
frontend-react/
├── index.html · vite.config.js · eslint.config.js · package.json
└── src/
    ├── main.jsx · App.jsx            punto de entrada y rutas
    ├── contexto/SesionProvider.jsx   contexto con el operador (Context API)
    ├── hooks/                        useSesion · useLotes · useFormulario
    ├── servicios/apiLotes.js         llamadas fetch a /api/lotes
    ├── componentes/
    │   ├── estructura/               Layout · Encabezado · BarraNavegacion · PiePagina
    │   ├── comunes/                  CampoFormulario · BotonAccion · AlertaError · DialogoConfirmacion · PreguntaFrecuente
    │   └── lotes/                    FiltroLotes · TablaLotes · FilaLote · DetalleLote
    ├── vistas/                       VistaHistorial · VistaLote · VistaAyuda
    ├── estilos/estilos.css
    └── pruebas/                      componentes · servicios y hooks · vistas
```

## Alcance
Este módulo codifica el historial y el registro de lotes. Quedan para etapas siguientes las vistas
de inicio de sesión, envío del lote (panel, progreso y resumen) y registro de operador; por ahora
`SesionProvider` entrega un operador de demostración.
