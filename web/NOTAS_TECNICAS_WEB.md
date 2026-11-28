# Notas técnicas — Evidencia GA7-220501096-AA2-EV02

## Módulos de software codificados y probados (web con servlets y JSP)

**Módulo codificado:** interfaz web de gestión de operadores. Reutiliza el módulo de
datos de la evidencia anterior (`bd/OperadorRepositorio.js`) y le agrega la capa web:
formularios HTML, un servlet con `doGet` / `doPost` y vistas JSP.

## Qué pide la guía y cómo se cumplió

| La guía pide                    | Dónde está en el proyecto                                              |
|---------------------------------|-------------------------------------------------------------------------|
| Formularios HTML con servlets   | `web/vistas/operadores.jsp` y `editar.jsp` (formularios) + `web/OperadorServlet.js` |
| Utilizar métodos GET y POST     | GET: listar, buscar (`?q=`) y mostrar el formulario de edición. POST: crear, actualizar y eliminar |
| Utilizar elementos de JSP       | `<% %>` (scriptlets: `if`, `for`), `<%= %>` (expresiones) y `<%@ include %>` (encabezado y pie) en `web/vistas/*.jsp`, ejecutados por `web/MotorJsp.js` |
| Usar herramientas de versionamiento | Git + GitHub (repositorio `JanderM/mipres-suministro-lotes`)        |
| Tener en cuenta los artefactos anteriores | Diseño front-end (vista "Registro de operador"), MER/BD `mipres_lotes`, estándares de codificación (EV02 de la guía 7) |
| Módulo "codificado y probado"   | `web/prueba-web.js`: 29 pruebas automáticas, todas PASS                |

## Sobre servlets y JSP (decisión técnica)

La guía menciona **servlets** y **JSP**, que son tecnologías de **Java**. Este proyecto está
construido en **Node.js** desde la guía 5 (ver el informe técnico de plan de trabajo de la
evidencia GA7-220501096-AA1-EV01), igual que en la evidencia anterior (JDBC → `mysql2`). Por
eso se usó el equivalente directo en Node.js, conservando la misma estructura:

| Concepto en Java                           | Equivalente en este proyecto (Node.js)                         |
|---------------------------------------------|-----------------------------------------------------------------|
| Contenedor de servlets (Tomcat)             | `http.createServer` en `web/servidor-web.js`                    |
| `web.xml` / `@WebServlet("/operadores")`    | Mapeo de la ruta `/operadores` en `servidor-web.js`             |
| Clase que extiende `HttpServlet`            | Clase `OperadorServlet` con `service()`, `doGet()`, `doPost()`  |
| `request.getParameter("x")`                 | `new URLSearchParams(cuerpo).get('x')`                          |
| `response.sendRedirect(...)`                | `redirigir()` (código 303, patrón Post/Redirect/Get)            |
| Página JSP (`<% %>`, `<%= %>`, `<%@ include %>`) | Plantillas `.jsp` + `MotorJsp.js` con la misma sintaxis    |
| JDBC / `PreparedStatement`                  | `mysql2` con sentencias parametrizadas (`bd/`)                  |

## Estándares de codificación aplicados

- Variables y métodos en **camelCase** (`idOperador`, `validarFormulario`, `renderizarLista`).
- Clases en **PascalCase** (`OperadorServlet`, `MotorJsp`, `RepositorioEnMemoria`).
- Carpetas (paquetes) en **minúscula**: `bd/`, `web/`, `web/vistas/`.
- Constantes en MAYÚSCULAS (`TIPOS_DOCUMENTO`, `LIMITE_CUERPO_BYTES`).

## Decisiones de diseño y seguridad

- **Post/Redirect/Get:** tras crear/actualizar/eliminar (POST) se redirige con 303 a un GET.
  Así, si el usuario recarga la página, no se reenvía el formulario.
- **Escape de HTML** en toda expresión `<%= %>` (evita XSS). Probado con `<script>`.
- **Validación en el servidor** (no solo en el navegador): usuario, contraseña, nombres,
  tipo y número de documento, fecha.
- **La contraseña nunca se muestra** en la respuesta, ni al fallar la validación; en la base de
  datos se guarda su hash con sal (ver `OperadorRepositorio.js`).
- **Eliminación lógica** (`activo = 0`), por la llave foránea `ON DELETE RESTRICT` de `lote`.
- **Límite de tamaño** del cuerpo de los formularios (100 KB).
- **Códigos HTTP correctos:** 200, 303, 400 (datos inválidos), 404, 405, 409 (duplicado), 500.

## Cómo ejecutarlo

1. `npm install`
2. Tener MySQL con la base `mipres_lotes` (`estructura.sql` / `modelo_fisico.sql`).
3. `node web/servidor-web.js` y abrir <http://localhost:8081/operadores>.

## Cómo probarlo (sin MySQL)

`node web/prueba-web.js` — levanta el servidor y envía peticiones HTTP reales (GET y POST)
usando un repositorio **en memoria** con la misma interfaz que el repositorio real.
Resultado actual: **29 PASS, 0 FAIL**.

> Nota: en este equipo no hay servidor MySQL instalado, por eso las pruebas usan el
> repositorio en memoria. El acceso real a MySQL se codificó en la evidencia anterior
> (`bd/OperadorRepositorio.js`); no se ha ejecutado contra una base de datos viva.
