# Servicio web de registro e inicio de sesión (caso) — GA7-220501096-AA5-EV01

**Caso:** *"Se requiere realizar un servicio web para un registro y un inicio de sesión. El servicio recibirá un
usuario y una contraseña; si la autenticación es correcta saldrá un mensaje de autenticación satisfactoria,
en caso contrario debe devolver error en la autenticación."*

Servicio web **REST** hecho con **Node.js + Express** (el framework que se usa en el proyecto; equivale al
`@RestController` de Spring Boot) y **MySQL**. El código lleva comentarios y sigue los estándares de
codificación del proyecto.

## 1. Diseño

### Servicios web (API)
| Método y ruta | Recibe (JSON) | Respuesta correcta | Respuestas de error |
|---|---|---|---|
| `POST /api/registro` | `{ "usuario": "...", "contrasena": "..." }` | **201** `{ "mensaje": "Registro exitoso" }` | 400 datos inválidos · 409 el usuario ya existe |
| `POST /api/login` | `{ "usuario": "...", "contrasena": "..." }` | **200** `{ "mensaje": "Autenticación satisfactoria" }` | **401** `{ "error": "Error en la autenticación" }` · 400 datos inválidos · 429 demasiados intentos |

### Flujo del inicio de sesión
```
Cliente ──POST /api/login {usuario, contrasena}──▶ Controlador
                                                    │
                                          ¿datos completos y de tipo texto? ── no ─▶ 400
                                                    │ sí
                                          ¿bloqueado por intentos fallidos? ── sí ─▶ 429
                                                    │ no
                                          buscar usuario en MySQL
                                                    │
                          compara la contraseña con el hash (scrypt)   (si el usuario no existe,
                                                    │                    compara con un hash de relleno)
                              ¿coincide? ── no ─▶ cuenta el fallo ─▶ 401 "Error en la autenticación"
                                                    │ sí
                                          reinicia los fallos ─▶ 200 "Autenticación satisfactoria"
```

### Arquitectura en capas
```
Petición HTTP → ControladorAutenticacion → ServicioAutenticacion → RepositorioUsuarios → MySQL
                (rutas y códigos HTTP)      (reglas y validaciones)   (SQL parametrizado)
```
- `src/ControladorAutenticacion.js` — rutas Express (capa web).
- `src/ServicioAutenticacion.js` — reglas de negocio y validaciones.
- `src/RepositorioUsuarios.js` — acceso a MySQL (`RepositorioUsuariosMemoria.js` es el mismo con datos en memoria).
- `src/clave.js` — hash de contraseñas (scrypt + sal) · `src/LimitadorIntentos.js` — límite de intentos.
- `src/app.js` — configuración de Express y manejo de errores · `src/servidor.js` — arranque.
- `base_datos.sql` — tabla `usuario` (clave única, restricción de longitud).

### Reglas de validación
- **usuario:** 4 a 30 caracteres: letras, números, punto, guion o guion bajo. No distingue mayúsculas (se guarda en minúsculas).
- **contraseña:** 8 a 128 caracteres, con al menos una letra y un número. Sí distingue mayúsculas.

### Seguridad aplicada
- La contraseña **nunca se guarda en texto plano**: se guarda su hash `scrypt` con sal aleatoria.
- El mensaje de error es **el mismo** si el usuario no existe o si la contraseña es incorrecta (nadie puede averiguar qué usuarios existen), y se tarda lo mismo en responder.
- **Límite de intentos:** 5 fallos por usuario y dirección IP bloquean 15 minutos (código 429 con `Retry-After`).
- SQL **parametrizado** (`?`): una inyección SQL se trata como un dato más. Probado.
- `Cache-Control: no-store`, sin cabecera `X-Powered-By`, límite de 10 KB para el cuerpo.
- La respuesta nunca incluye la contraseña ni su hash.

## 2. Cómo ejecutarlo (Node.js 18 o superior)
```bash
npm install
# Con MySQL: crea la base y la tabla (una sola vez) y arranca
mysql -u root < base_datos.sql
npm start                 # http://localhost:8090
# Sin MySQL (modo demostración, usuarios en memoria):
npm run demo
```
Configuración de MySQL por variables de entorno (`AUTH_BD_HOST`, `AUTH_BD_PUERTO`, `AUTH_BD_USUARIO`, `AUTH_BD_CLAVE`, `AUTH_BD_NOMBRE`).

### Ejemplos con curl
```bash
curl -X POST http://localhost:8090/api/registro -H "Content-Type: application/json" -d '{"usuario":"jander","contrasena":"Clave12345"}'
# {"mensaje":"Registro exitoso","usuario":"jander"}

curl -X POST http://localhost:8090/api/login -H "Content-Type: application/json" -d '{"usuario":"jander","contrasena":"Clave12345"}'
# {"mensaje":"Autenticación satisfactoria","usuario":"jander"}

curl -X POST http://localhost:8090/api/login -H "Content-Type: application/json" -d '{"usuario":"jander","contrasena":"incorrecta1"}'
# HTTP 401  {"error":"Error en la autenticación"}
```

## 3. Pruebas
```bash
npm test      # 39 pruebas (ejecutor incluido en Node.js)
```
- `pruebas/clave-y-limitador.test.js` — hash de contraseñas y límite de intentos.
- `pruebas/api.test.js` — el servicio completo por HTTP, con usuarios en memoria (registro, login, validaciones, inyección SQL, 429...).
- `pruebas/mysql.test.js` — el mismo servicio contra **MySQL real** (crea y borra una base temporal; se omite si no hay MySQL).
