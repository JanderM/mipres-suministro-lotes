# MIPRES No PBS — Reporte de Suministro por lotes

Herramienta local para enviar muchos reportes de **Suministro** al Web Service
`WSSuministroAPI` del Ministerio de Salud, sin tener que hacerlos uno por uno
en el Swagger.

Proyecto de: **Jander de Jesús Mesa Ojeda** — SENA, Análisis y Desarrollo de
Software, Ficha 3336146.

---

## ¿Cómo funciona? (resumen)

1. Tú preparas un archivo (Excel, CSV o TXT) con una fila por cada suministro.
2. La herramienta genera **una sola vez** el token de operación (método
   `GenerarToken`, dura 24 horas).
3. Recorre el archivo y envía **un `PUT /api/Suministro/{nit}/{token}` por fila**,
   con una pausa entre cada uno y reintentos automáticos si hay fallos de red.
4. Te muestra el avance en vivo y te deja descargar un **reporte CSV** con el
   resultado de cada fila (estado, código HTTP, `IdSuministro` devuelto y el
   mensaje de error si lo hubo).

> El servicio **no** tiene un método público "por lotes": el `...XMany` es de
> consulta y de uso exclusivo del Ministerio. Por eso el lote se resuelve aquí
> repitiendo la llamada individual.

---

## Requisitos

- **Windows** (probado en Windows 11).
- **Node.js** instalado. Si no lo tienes: descarga la versión **LTS** desde
  <https://nodejs.org>, instala con "Siguiente / Siguiente" y listo.
- Conexión a internet.
- Tu **NIT** (sin dígito de verificación) y tu **token de inscripción** (el que
  te dieron en *miseguridadsocial*).

---

## Cómo usarla

1. Doble clic en **`iniciar.bat`**.
   - La primera vez instala unos componentes (tarda ~1 minuto).
   - Luego abre solo el navegador en `http://localhost:3000`.
   - Si no abre solo, abre tú esa dirección en Chrome/Edge.
2. En la página:
   - **URL base del servicio**: confírmala con la mesa de ayuda de MIPRES según
     tu ambiente. Viene precargada la de la documentación/Swagger.
   - **NIT** y **Token de inscripción**.
   - **Elegir archivos**: tu Excel/CSV/TXT (o un `.zip` que contenga uno).
3. Haz clic en **"Validar archivo"** primero. Revisa que no haya filas con error.
4. Cuando esté todo bien, **"Procesar y enviar"** y confirma.
5. Al terminar, **"Descargar reporte CSV"** para guardar la evidencia.

Para **cerrar**: cierra la ventana negra (consola) que abrió `iniciar.bat`.

---

## El archivo de datos

Una fila por suministro. La primera fila son los títulos de columna.
No importan mayúsculas ni tildes, y se aceptan variantes en los nombres.

| Columna                  | ¿Obligatoria? | Regla |
|--------------------------|---------------|-------|
| `NoPrescripcionAsociada` | Sí            | Número de prescripción, hasta 20 caracteres |
| `ConTecAsociada`         | Sí            | Consecutivo de la tecnología dentro de la prescripción (entero) |
| `CantTotEntregada`       | Sí            | Cantidad, numérica (ej: `30` o `999999,999`), hasta 20 |
| `ValorEntregado`         | Sí            | Valor, **solo números** (sin `$` ni puntos de miles) |
| `NoLote`                 | No            | Número de lote, hasta 20 caracteres |
| `EntregaCompleta`        | Sí            | `0` = No, `1` = Sí |
| `UltEntrega`             | Sí            | `0` = No, `1` = Sí |
| `CausaNoEntrega`         | Sí            | Entero `0`–`99`. Usa `0` cuando hubo entrega completa. Los códigos salen del **Anexo Técnico "Causas de No Entrega"** |
| `ID`                     | No            | `0` para un registro nuevo (es el valor por defecto) |

Formatos aceptados: `.xlsx`, `.csv`, `.txt`, y cualquiera de ellos dentro de un
`.zip`. Los `.rar` **no** se pueden abrir: conviértelos a `.zip`.

Plantillas listas para llenar: `public/plantilla.csv` y `public/plantilla.txt`
(también se descargan desde la propia página).

### Ejemplo (CSV, separado por `;`)

```
NoPrescripcionAsociada;ConTecAsociada;CantTotEntregada;ValorEntregado;NoLote;EntregaCompleta;UltEntrega;CausaNoEntrega;ID
20250100000001;1;30;15000;LOTE-ABC123;1;1;0;0
20250100000002;2;10;8500;LOTE-XYZ999;0;0;5;0
```

---

## Qué significa cada estado en el reporte

| Estado             | Significado |
|--------------------|-------------|
| `VALIDA`           | (Modo prueba) La fila pasó las validaciones locales; no se envió. |
| `ENVIADO_OK`       | El servicio respondió `200`. Se guarda el `IdSuministro` devuelto. |
| `ERROR_VALIDACION` | La fila no cumple una regla local y **no se envió**. Corrige el archivo. |
| `ERROR_ENVIO`      | El servicio la rechazó (400 / 404 / 422) o falló la conexión. Ver el mensaje. |

Códigos del servicio: `200` OK · `400` datos o sintaxis mal (o token/NIT
incorrecto) · `404` faltan parámetros · `422` no pasó una validación del PUT
**o** ese registro ya se había reportado / anulado antes.

---

## Notas técnicas (para sustentar el proyecto)

- **Lenguaje:** Node.js (JavaScript), sin framework. Servidor con el módulo
  `http`; la interfaz es HTML + CSS + JS puro.
- **Dependencias:** `xlsx` (leer Excel) y `adm-zip` (leer ZIP).
- **Cliente HTTP propio** (`pedirConTiempo` en `servidor.js`): se implementó sobre
  sockets `tls`/`net` porque el firewall del SISPRO agrega una cabecera HTTP
  malformada (`Cache Control` con espacio) que hace fallar tanto a `fetch` como
  al módulo `http` estándar de Node con el error `HPE_INVALID_HEADER_TOKEN`.
- **Avance en vivo:** el servidor responde en formato NDJSON (una línea JSON por
  evento) y la página lo va leyendo con `fetch` + `ReadableStream`.
- **Reintentos:** ante error de red o HTTP `5xx`/`429` se reintenta hasta 3 veces
  con espera creciente. Los `4xx` no se reintentan.
- **Seguridad:** las credenciales solo viajan de la página a tu servidor local y
  de ahí al servicio oficial del Ministerio. Nada se guarda en disco ni se envía
  a terceros.

### Probar la lógica sin conexión

```
node pruebas.js
```

Ejecuta pruebas de lectura de archivos (CSV, TXT, XLSX, ZIP) y de validación.

---

## Estructura

```
mipres-suministro-lotes/
├─ iniciar.bat        <- doble clic para arrancar
├─ servidor.js        <- servidor local + lógica (leer archivo, validar, enviar)
├─ pruebas.js         <- pruebas automáticas de la lógica
├─ package.json
└─ public/
   ├─ index.html      <- la página
   ├─ estilos.css
   ├─ app.js          <- lógica de la página (subir archivo, mostrar avance)
   ├─ plantilla.csv
   └─ plantilla.txt
```
