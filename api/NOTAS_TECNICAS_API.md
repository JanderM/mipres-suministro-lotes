# Notas técnicas — Evidencia GA7-220501096-AA3-EV01

## Codificación de módulos del software (aplicando un framework)

**Módulo codificado:** API REST de **lotes** (historial de los envíos por lotes de MIPRES),
construida con el framework **Express** sobre Node.js. Opera sobre la tabla `lote` de la base
de datos `mipres_lotes` (diseñada en GA6-220501096-AA2-EV02 / EV03) y se apoya en el módulo de
operadores de las evidencias anteriores (cada lote pertenece a un operador).

## Sobre el framework (decisión técnica)

La guía habla de "frameworks de Java para el desarrollo ágil" (por ejemplo, Spring Boot). El
proyecto está hecho en **Node.js** (ver GA7-220501096-AA1-EV01), igual que en las evidencias
anteriores (JDBC → `mysql2`, servlets/JSP → servlet + motor JSP). Por eso se aplicó el framework
equivalente de Node.js: **Express 4**, con la misma arquitectura en tres capas que se usa en Spring Boot.

| Spring Boot (Java)                   | Este proyecto (Node.js + Express)                   |
|--------------------------------------|------------------------------------------------------|
| `@RestController` + `@RequestMapping`| `api/LoteControlador.js` (`express.Router()`)        |
| `@Service`                           | `api/LoteServicio.js` (reglas de negocio)            |
| `@Repository` (JDBC / JPA)           | `api/LoteRepositorio.js` (`mysql2`)                  |
| `@GetMapping` / `@PostMapping` / `@PutMapping` / `@DeleteMapping` | `router.get` / `post` / `put` / `delete` |
| `@RequestBody`, `@PathVariable`, `@RequestParam` | `req.body`, `req.params`, `req.query`    |
| `@ControllerAdvice` (errores)        | Middleware de errores en `api/app.js`                |
| Inyección de dependencias            | Los repositorios se pasan por el constructor / `crearApp()` |
| `application.properties`             | Variables de entorno (`MIPRES_API_PUERTO`, `MIPRES_BD_*`) |

## Arquitectura

```
Peticion HTTP  ->  LoteControlador  ->  LoteServicio  ->  LoteRepositorio  ->  MySQL (tabla lote)
                   (capa web, REST)     (negocio)         (datos)
```

## Servicios que ofrece (API REST)

| Método y ruta           | Qué hace                                  | Respuesta                    |
|-------------------------|-------------------------------------------|------------------------------|
| `GET /api/lotes`        | Lista lotes (filtros `?idOperador=&formato=`) | 200 + `{ total, lotes }`   |
| `GET /api/lotes/:id`    | Consulta un lote                          | 200 / 404                    |
| `POST /api/lotes`       | Crea un lote (inserción)                  | 201 + cabecera `Location`    |
| `PUT /api/lotes/:id`    | Actualiza un lote                         | 200 / 404                    |
| `DELETE /api/lotes/:id` | Elimina un lote (y sus registros: `ON DELETE CASCADE`) | 204 / 404       |

Ejemplo de cuerpo para `POST` / `PUT` (JSON):

```json
{ "idOperador": 1, "nombreArchivo": "suministros_noviembre.xlsx", "formato": "XLSX",
  "modoPrueba": true, "totalFilas": 100, "exitosos": 90, "fallidos": 6, "conError": 4 }
```

## Reglas de negocio y validaciones

- `formato` ∈ {XLSX, CSV, TXT, ZIP}; `nombreArchivo` obligatorio, máx. 255, sin caracteres especiales (`\ / : * ? " < > |`).
- Totales: enteros entre 0 y 1.000.000 (se rechazan negativos, decimales, texto y `null`).
- `exitosos + fallidos + conError ≤ totalFilas`.
- El operador debe existir y estar activo (422 si no).
- Errores siempre en JSON: `{ "error": "...", "detalles": [...] }` con el código HTTP correcto (400, 404, 413, 422, 500).
- `x-powered-by` desactivado y límite de 100 KB para el cuerpo.

## Estándares de codificación aplicados

- Variables y métodos en **camelCase** (`crearRouterLotes`, `validarLote`, `consultarPorId`).
- Clases en **PascalCase** (`LoteServicio`, `LoteRepositorio`, `ErrorNegocio`).
- Constantes en **MAYÚSCULAS** (`FORMATOS_VALIDOS`, `MAXIMO_FILAS`).
- Carpetas (paquetes) en **minúscula**: `api/`, `bd/`, `web/`.
- Todo el código lleva **comentarios** que explican la función de cada capa y de cada decisión.

## Cómo ejecutarlo

1. `npm install` (incluye `express` y `mysql2`).
2. Tener MySQL con la base `mipres_lotes` (`estructura.sql` / `modelo_fisico.sql`).
3. `npm run api` (o `node api/servidor-api.js`) → <http://localhost:8082/api/lotes>.

## Cómo probarlo (sin MySQL)

`npm run prueba-api` (o `node api/prueba-api.js`): levanta la aplicación Express y envía peticiones
HTTP reales con repositorios **en memoria** de la misma interfaz que los reales.
Resultado actual: **34 PASS, 0 FAIL**.

> Nota: `npm run prueba-api` usa repositorios en memoria. Para probar el SQL real existe
> `npm run prueba-mysql` (`api/prueba-mysql.js`): ejecuta la API con `LoteRepositorio` y
> `OperadorRepositorio` contra un servidor MySQL (se probó con MySQL 8.4.9) y verifica también las
> restricciones de la base de datos (CHECK, llaves foráneas, `ON DELETE RESTRICT` y `ON DELETE CASCADE`).
> Resultado: **20 PASS, 0 FAIL**. Se recomienda usar una base separada:
> `MIPRES_BD_NOMBRE=mipres_lotes_prueba npm run prueba-mysql` (en Windows PowerShell:
> `$env:MIPRES_BD_NOMBRE='mipres_lotes_prueba'; npm run prueba-mysql`).

---

## Consola web y modo demostración (evidencia GA7-220501096-AA3-EV02)

Para probar el módulo con una interfaz se agregó una **consola web** (`api/public/`: `index.html`,
`estilos.css`, `consola.js`) que consume la API con `fetch` (GET, POST, PUT y DELETE). Muestra los
mensajes de validación que devuelve el servidor y usa `textContent` (no `innerHTML`) contra XSS.
`api/app.js` la sirve con `express.static`.

- `npm run demo` → `api/servidor-demo.js`: la misma aplicación con repositorios **en memoria**
  (`api/repositorios-memoria.js`) y tres lotes de ejemplo. Abrir <http://localhost:8083>.
  No necesita MySQL; al cerrarlo se pierden los datos.
- `npm run api` → con MySQL real (<http://localhost:8082>, que también sirve la consola).
- `npm run prueba-api` → 34 pruebas automáticas (usan los mismos repositorios en memoria).
