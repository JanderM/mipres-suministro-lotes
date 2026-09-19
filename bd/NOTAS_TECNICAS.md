# Notas técnicas — Evidencia GA7-220501096-AA2-EV01

## Codificación de módulos del software

**Módulo codificado:** gestión de operadores (`bd/OperadorRepositorio.js`), con
las 4 operaciones pedidas por la guía: **inserción, consulta, actualización y
eliminación**, conectado a la base de datos `mipres_lotes` (diseñada en las
evidencias GA6-220501096-AA2-EV02 y GA6-220501096-AA2-EV03).

## Sobre JDBC

La guía pide "realizar conexiones con bases de datos por medio de **JDBC**".
JDBC (*Java Database Connectivity*) es la API estándar de **Java** para
conectarse a bases de datos — no existe en JavaScript/Node.js, porque es
específica de ese lenguaje.

Este proyecto está construido en **Node.js** desde la Guía 5 (ver el informe
técnico de plan de trabajo, GA7-220501096-AA1-EV01, que ya justificó Git +
GitHub para versionamiento y Node.js como plataforma). Por eso se usa el
equivalente directo de JDBC para Node.js: el controlador **[`mysql2`](https://www.npmjs.com/package/mysql2)**,
que cumple exactamente el mismo papel — abrir una conexión (o un *pool* de
conexiones, igual que un `DataSource`/*connection pool* de JDBC), enviar
sentencias SQL con parámetros (`?`, igual que un `PreparedStatement` de JDBC)
y devolver los resultados como objetos JavaScript.

| Concepto en Java / JDBC              | Equivalente usado aquí (Node.js)          |
|---------------------------------------|--------------------------------------------|
| `DriverManager.getConnection(...)`    | `mysql.createPool(config)`                  |
| `PreparedStatement` con `?`           | `pool.execute(sql, [parámetros])`           |
| `ResultSet`                           | Array de filas devuelto por `execute/query` |
| Cerrar conexión (`connection.close()`)| `pool.end()`                                |

## Estándares de codificación aplicados

Siguiendo el documento de la evidencia GA7-220501096-AA1-EV02:

- **Nombramiento de variables:** camelCase (`idOperador`, `contrasenaHash`, `soloActivos`).
- **Nombramiento de métodos:** camelCase, verbo + objeto (`crear`, `consultarTodos`, `consultarPorId`, `actualizar`, `eliminar`).
- **Nombramiento de clases:** PascalCase, sustantivo singular (`OperadorRepositorio`).
- **Nombramiento de paquetes (carpetas):** minúsculas (`bd/`).

## Decisión de diseño: eliminación lógica

`eliminar()` no borra la fila: pone `activo = 0`. Se decidió así porque la
tabla `lote` tiene una llave foránea hacia `operador` con `ON DELETE RESTRICT`
(ver GA6-220501096-AA2-EV03) — borrar físicamente un operador con lotes
asociados fallaría, y además conviene conservar quién registró cada lote
históricamente.

## Cómo ejecutarlo

1. Tener un servidor MySQL corriendo con la base de datos `mipres_lotes` ya
   creada (ejecutar `estructura.sql` o `modelo_fisico.sql` de la evidencia
   GA6-220501096-AA2-EV02/EV03, con MySQL Workbench o `mysql` CLI).
2. `npm install` (ya incluye `mysql2` en `package.json`).
3. `node bd/prueba-operador.js` — ejecuta las 4 operaciones en orden y
   muestra el resultado de cada una en la consola.

Sin un servidor MySQL corriendo, el script se conecta correctamente pero la
conexión de red falla con el error `ECONNREFUSED` — es el comportamiento
esperado (ya se probó así), no un error del código.
