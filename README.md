

![](blueHorizon.jpg)

## 📋 Descripción

**BlueHorizon Resort API** es una API REST desarrollada con **NestJS, TypeORM y MySQL** para automatizar la gestión de un hotel boutique frente al mar.

El sistema busca solucionar problemas relacionados con la gestión manual de habitaciones, estadías y consumos, especialmente:

* Sobreventa de habitaciones.
* Dificultad para conocer la disponibilidad real.
* Falta de organización de las habitaciones por categoría.
* Falta de control sobre los huéspedes registrados.
* Falta de control sobre los servicios y consumos adicionales.
* Dificultad para conocer el valor acumulado de la cuenta de un huésped.

La API está diseñada bajo una arquitectura modular y utiliza **DTOs, validación de datos, inyección de dependencias, repositorios de TypeORM y reglas de negocio en el backend**.

---

# 🎯 Objetivo del Proyecto

Desarrollar una API REST que permita automatizar y centralizar la gestión hotelera mediante:

* Gestión de tipos de habitación.
* Gestión de habitaciones físicas.
* Registro y administración de huéspedes.
* Creación y administración de estadías.
* Control de disponibilidad de habitaciones.
* Prevención de sobreventa.
* Registro de consumos adicionales.
* Cálculo automático del costo de las estadías.
* Consulta detallada de la cuenta de los huéspedes.
* Protección de la integridad histórica de la información.

---

# 🛠️ Tecnologías Utilizadas

| Tecnología               | Uso                                         |
| ------------------------ | ------------------------------------------- |
| **Node.js**              | Entorno de ejecución de JavaScript          |
| **NestJS**               | Framework para desarrollar la API REST      |
| **TypeScript**           | Lenguaje principal del backend              |
| **TypeORM**              | ORM para la comunicación con MySQL          |
| **MySQL**                | Sistema gestor de base de datos             |
| **class-validator**      | Validación de datos recibidos por la API    |
| **class-transformer**    | Transformación de datos de los DTOs         |
| **DTOs**                 | Transferencia y validación de datos         |
| **Variables de entorno** | Configuración de credenciales y parámetros  |
| **JWT (@nestjs/jwt)**    | Autenticación con tokens                    |
| **bcryptjs**             | Hash de contraseñas                         |
| **Swagger**              | Documentación interactiva de la API         |
| **Postman**              | Pruebas de los endpoints de la API          |
| **Git / GitHub**         | Control de versiones y trabajo colaborativo |

---

# 🏗️ Arquitectura

El proyecto utiliza la arquitectura modular proporcionada por **NestJS**.

Cada módulo está organizado principalmente mediante:

```text
Module
 ├── Controller
 ├── Service
 ├── Entity
 └── DTOs
```

La responsabilidad de cada componente es:

### Controller

Se encarga de recibir las solicitudes HTTP y enviar las respuestas correspondientes.

Ejemplo:

```text
POST /habitaciones
GET /habitaciones
PATCH /habitaciones/:id
DELETE /habitaciones/:id
```

### Service

Contiene la lógica de negocio de cada módulo.

Por ejemplo:

* Comprobar si una habitación ya existe.
* Comprobar si existe un tipo de habitación.
* Evitar registros duplicados.
* Controlar reglas de eliminación.
* Coordinar consultas entre diferentes entidades.

### Entity

Representa las tablas de la base de datos y sus relaciones mediante TypeORM.

### DTO

Define la estructura de los datos que puede recibir cada endpoint y permite validar la información antes de procesarla.

---

# 🔐 Validación de Datos

El proyecto utiliza `ValidationPipe` de NestJS junto con `class-validator`.

Estas opciones permiten:

* Validar automáticamente los DTOs.
* Eliminar propiedades no declaradas.
* Rechazar propiedades desconocidas.
* Transformar determinados valores recibidos por la API.

---


Antes de realizar un Pull Request, cada integrante debe actualizar su rama con los últimos cambios de `main`.

Ejemplo:

```bash
git checkout main
git pull origin main

git checkout feature/rooms
git merge main
```

---

# ⚙️ Configuración del Proyecto

## 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
```

Entrar al directorio:

```bash
cd <NOMBRE_DEL_PROYECTO>
```

---

## 2. Instalar dependencias

```bash
npm install
```

Dependencias principales:

```bash
npm install @nestjs/typeorm typeorm mysql2
npm install class-validator class-transformer
npm install @nestjs/mapped-types
```

---

## 3. Crear la base de datos

Con `DB_SYNCHRONIZE=false` (recomendado), TypeORM **no** crea las tablas.

**Base nueva:** ejecuta el esquema completo una sola vez.

```bash
mysql -u root -p < database/hotel_boutique.sql
```

**Base creada con una versión anterior:** aplica las migraciones pendientes de `database/migraciones/`, en orden.

```bash
mysql -u root -p hotel_boutique < database/migraciones/001_autenticacion_y_checkout.sql
mysql -u root -p hotel_boutique < database/migraciones/002_alinear_nombres_con_typeorm.sql
```

Las migraciones se pueden ejecutar varias veces sin efectos secundarios. La 002 deja los índices y las claves foráneas con los nombres que espera TypeORM, así que activar `DB_SYNCHRONIZE=true` no altera la base.

Errores de datos: los duplicados y las violaciones de claves foráneas responden `409` o `400` con un mensaje en español, incluso cuando dos peticiones simultáneas se adelantan a las validaciones. Los errores de validación de los DTOs también se devuelven en español.

---

## 4. Configurar las variables de entorno

Copia `.env.example` como `.env` y ajusta los valores. Las variables se validan al arrancar: si falta una obligatoria o tiene un valor inválido, la API no inicia y muestra cuál corregir.

| Variable | Valor de ejemplo | Descripción |
| -------- | ---------------- | ----------- |
| `PORT` | `3000` | Puerto HTTP de la API |
| `CORS_ORIGIN` | `*` | Orígenes permitidos, separados por coma |
| `TZ` | `America/Bogota` | Zona horaria del hotel: define qué día es "hoy" para el check-out y los consumos |
| `TRUST_PROXY` | `0` | Proxies delante de la API: `0` en local, `1` en Render (el rate limit cuenta por la IP real del cliente) |
| `DB_HOST` / `DB_PORT` | `localhost` / `3306` | Servidor MySQL |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / *(vacío)* | Credenciales de MySQL |
| `DB_DATABASE` | `hotel_boutique` | Nombre de la base |
| `DB_SYNCHRONIZE` | `false` | `true` hace que TypeORM ajuste las tablas a las entidades (solo desarrollo) |
| `DB_LOGGING` | `false` | `true` muestra en consola el SQL ejecutado |
| `DB_SSL` | `false` | `true` para MySQL en la nube (conexión cifrada) |
| `DB_SSL_REJECT_UNAUTHORIZED` | `true` | `false` solo si el proveedor usa un certificado que no se puede verificar |
| `JWT_SECRET` | *(mínimo 32 caracteres)* | Secreto para firmar los tokens. **Cámbialo en cada entorno** |
| `JWT_EXPIRES_IN` | `8h` | Duración del token (`15m`, `8h`, `7d`...) |
| `BCRYPT_SALT_ROUNDS` | `10` | Costo del hash de contraseñas (8 a 15) |
| `ALERTA_CONSUMO_UMBRAL` | `200000` | Un consumo cuyo total supere este valor genera una alerta para los administradores |
| `MAIL_ENABLED` | `false` | Activa los correos de confirmación y cancelación de reservas (RF-03) |
| `MAIL_HOST` / `MAIL_PORT` | `smtp.gmail.com` / `465` | Servidor y puerto SMTP |
| `MAIL_SECURE` | `true` | `true` para TLS implícito (465); `false` para STARTTLS (587) |
| `MAIL_USER` / `MAIL_PASS` | *(vacío)* | Cuenta Gmail y contraseña de aplicación (`MAIL_PASSWORD` también se acepta) |
| `MAIL_FROM` | *(vacío)* | Remitente; si se omite, se usa `MAIL_USER` |
| `ADMIN_USUARIO` / `ADMIN_CORREO` / `ADMIN_PASSWORD` | `admin` / `admin@bluehorizon.com` / `Admin12345` | Administrador que se crea al arrancar si no hay usuarios |
| `SWAGGER_ENABLED` | `true` | Publica la documentación interactiva |
| `SWAGGER_PATH` | `docs` | Ruta de la documentación |

---

## 5. Ejecutar el proyecto

Modo desarrollo:

```bash
npm run start:dev
```

Documentación interactiva (Swagger): `http://localhost:3000/docs`

Datos de demostración (ver la sección **Datos de demostración**):

```bash
npm run seed
```

Pruebas unitarias:

```bash
npm test
```

Las pruebas están centralizadas en la carpeta `test/`, separadas de los módulos de `src/`:

```text
test/
 ├── unitarias/            Una carpeta por módulo (auth, estadia, consumo, tiempo-real...)
 │    └── <modulo>/*.spec.ts
 └── e2e/                  Pruebas de punta a punta (npm run test:e2e)
```

---

# 🔑 Autenticación y roles

Todas las rutas exigen un token JWT, excepto `GET /` y `POST /auth/login`.

1. Inicia sesión con `POST /auth/login` y el cuerpo `{ "usuario": "admin", "password": "Admin12345" }`. Sirve el nombre de usuario o el correo.
2. Envía el token recibido en cada petición: `Authorization: Bearer <access_token>`. En Swagger, usa el botón **Authorize**.
3. Cambia la contraseña del administrador inicial con `PATCH /auth/password`.

| Rol | Permisos |
| --- | -------- |
| `ADMIN` | Todo, incluida la gestión de usuarios, crear/editar/eliminar tipos de habitación y habitaciones, y eliminar huéspedes, estadías y consumos |
| `RECEPCIONISTA` | Consultar todo; registrar y editar huéspedes, estadías y consumos; consultar la disponibilidad y la cuenta; cancelar estadías y hacer check-out |

Los usuarios no se borran: `DELETE /usuarios/:id` los desactiva, y un usuario desactivado pierde el acceso de inmediato, aunque su token no haya expirado.

---

# 🔗 Endpoints

| Recurso | Rutas |
| ------- | ----- |
| Autenticación | `POST /auth/login`, `GET /auth/perfil`, `PATCH /auth/password` |
| Usuarios (ADMIN) | `POST/GET /usuarios`, `GET/PATCH/DELETE /usuarios/:id` |
| Tipos de habitación | `POST/GET /tipos-habitacion`, `GET/PATCH/DELETE /tipos-habitacion/:id` |
| Habitaciones | `POST/GET /habitaciones`, `GET/PATCH/DELETE /habitaciones/:id` |
| Disponibilidad | `GET /habitaciones/disponibles?fecha_entrada=YYYY-MM-DD&fecha_salida=YYYY-MM-DD[&tipo_habitacion_id=N]` |
| Huéspedes | `POST/GET /huespedes`, `GET/PATCH/DELETE /huespedes/:id` |
| Estadías | `POST/GET /estadias`, `GET/PATCH/DELETE /estadias/:id` |
| Check-out y cancelación | `POST /estadias/:id/check-out`, `POST /estadias/:id/cancelar` |
| Consumos | `POST/GET /consumos`, `GET/PATCH/DELETE /consumos/:id` |
| Cuenta del huésped | `GET /consumos/cuenta/:estadiaId` |

Al crear (`POST /estadias`) o cancelar (`POST /estadias/:id/cancelar`) una reserva, la respuesta incluye `notificacion.enviado` y, cuando no se envía el correo, `notificacion.motivo`. El correo se intenta después de guardar la operación; un fallo de SMTP no revierte la reserva ni la cancelación.

Reglas de negocio principales:

* Las fechas de las estadías se envían como `YYYY-MM-DD`.
* Una habitación no puede tener dos estadías con fechas solapadas. Las reservas se procesan dentro de una transacción con bloqueo sobre la habitación, así que dos solicitudes simultáneas no pueden ocupar el mismo cuarto.
* La estadía guarda el precio por noche vigente al reservar (`precio_noche_aplicado`).
* Un consumo solo puede registrarse entre la fecha de entrada y la de salida de su estadía.
* **Estados de la estadía:** `ACTIVA` (reservada o en curso), `CANCELADA` y `FINALIZADA`. Una estadía cancelada no ocupa la habitación ni cuenta para la disponibilidad.
* **Cancelación:** solo se cancelan estadías activas sin consumos. Si el huésped ya consumió algo, la estadía se cierra con check-out.
* **Check-out:** cierra la estadía (`estado = FINALIZADA`) y devuelve la cuenta final. No se puede hacer antes de la fecha de entrada. Si el huésped se va antes de lo previsto, la fecha de salida se acorta al día del check-out (mínimo una noche): se cobran solo las noches usadas y la habitación queda disponible. Después del check-out o de la cancelación no se puede modificar ni eliminar la estadía, ni sus consumos.
* No se pueden eliminar registros con historial: un tipo con habitaciones, una habitación o un huésped con estadías, ni una estadía con consumos. En esos casos la API responde `409 Conflict`.

---

# ⚡ Tiempo real (WebSocket)

Canal Socket.IO en el espacio de nombres `/tiempo-real` (RF-01). Solo se conecta personal autenticado: el token JWT se envía en `auth.token` (también se acepta la cabecera `Authorization: Bearer <token>`). Los orígenes permitidos son los mismos de `CORS_ORIGIN`.

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/tiempo-real', { auth: { token } });

socket.on('connect_error', (error) => {
  // error.message === 'No autorizado'; el motivo viene en error.data.motivo
});

socket.on('ocupacion.actualizada', (cambio) => {
  // Actualizar el tablero de ocupación
});
```

El evento `ocupacion.actualizada` se emite después de confirmar en la base de datos cada vez que una estadía se crea, se modifica, se cancela, hace check-out o se elimina. Las operaciones rechazadas no generan eventos y el contenido no incluye datos personales del huésped:

```json
{
  "accion": "CREADA | MODIFICADA | CANCELADA | CHECKOUT | ELIMINADA",
  "estadia": { "id": 25, "estado": "ACTIVA", "fecha_entrada": "2026-12-10", "fecha_salida": "2026-12-12" },
  "habitacion": { "id": 1, "numero": "101" },
  "habitacion_anterior": null,
  "realizado_por": { "id": 2, "usuario": "laura" },
  "fecha": "2026-12-03T15:42:00.000Z"
}
```

`habitacion_anterior` indica la habitación que quedó libre cuando una estadía cambia de habitación.

### Salas y alertas por rol (RF-02)

Al conectarse, el servidor ubica a cada usuario en tres salas: `personal` (todo el personal), la de su rol (`rol:ADMIN` o `rol:RECEPCIONISTA`, según el rol guardado en la base de datos) y una individual. El cliente no elige sus salas: si pide unirse a una que no le corresponde con el mensaje `sala.unirse`, el servidor responde en el evento `exception` con «No tienes permiso para esta sala».

```js
socket.emit('sala.unirse', { sala: 'rol:ADMIN' }, (respuesta) => {
  // { sala: 'rol:ADMIN', unido: true } si la sala corresponde a su rol
});
socket.on('exception', (error) => {
  // { status: 'error', message: 'No tienes permiso para esta sala' }
});
```

Solo la sala `rol:ADMIN` recibe el evento `alerta.operativa`, que se emite después de confirmar la operación ante tres hechos:

| Tipo | Cuándo | `monto` |
| ---- | ------ | ------- |
| `CHECKOUT` | Se registra un check-out | Total facturado de la cuenta final |
| `CANCELACION` | Se cancela una estadía | `null` |
| `CONSUMO_ALTO` | Se registra un consumo cuyo total supera `ALERTA_CONSUMO_UMBRAL` | Valor del consumo (también se envía `umbral`) |

```json
{
  "tipo": "CHECKOUT",
  "estadia_id": 28,
  "habitacion": { "id": 3, "numero": "203" },
  "monto": 850000,
  "umbral": null,
  "detalle": "Check-out de la habitación 203: 3 noches, 4 consumos, total facturado $ 850.000",
  "realizado_por": { "id": 2, "usuario": "laura" },
  "fecha": "2026-12-03T15:38:00.000Z"
}
```

Si un administrador desactiva una cuenta o cambia su rol, el servidor cierra las conexiones abiertas de ese usuario y antes le envía `sesion.cerrada` con el motivo (`DESACTIVADO` o `ROL_CAMBIADO`). Si sigue activo, al reconectarse queda en las salas de su rol nuevo.

Los cambios de estadía se publican internamente como el evento de dominio `estadia.cambiada` (`src/estadia/eventos`). Otros módulos, como las notificaciones por correo, pueden escucharlo con `@OnEvent('estadia.cambiada')` sin modificar `EstadiaService`. Del mismo modo existen `consumo.registrado` (`src/consumo/eventos`) y `usuario.acceso-cambiado` (`src/usuario/eventos`).

---

# 🧪 Datos de demostración

`npm run seed` carga datos para probar o presentar el sistema. No borra ni modifica nada: crea lo que falta y se puede ejecutar varias veces sin duplicar.

* Catálogo de 20 tipos y 20 habitaciones en 6 pisos (si ya existe, lo reutiliza).
* Usuarios `laura` y `andres` (recepción) y `valentina` (administración). Su contraseña está en `src/database/semilla/datos-demo.ts`.
* 16 huéspedes con correos `@example.com`, un dominio reservado que nunca entrega correos.
* Estadías desde hace 18 días hasta dentro de 10, calculadas desde la fecha de ejecución: finalizadas con consumos, huéspedes alojados hoy, salidas pendientes de check-out, reservas futuras y algunas canceladas.

Para probar los correos (RF-03 y RF-04), registra un huésped con tu propio correo y configura `MAIL_USER`, `MAIL_PASS` y `MAIL_FROM`.

---

# 🚀 Despliegue en Render

El archivo `render.yaml` describe el servicio. En Render: **New + → Blueprint**, elige el repositorio y completa las variables que pide (las marcadas `sync: false`).

1. **Base de datos.** Render no ofrece MySQL: usa uno externo (por ejemplo Aiven, Railway o TiDB Cloud). Crea las tablas ejecutando `database/hotel_boutique.sql` contra esa base y deja `DB_SSL=true`.
2. **Variables.** Completa `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `CORS_ORIGIN` (dominios del frontend, separados por coma; en producción no se admite `*`), `ADMIN_*` y las de correo. `JWT_SECRET` lo genera Render.
3. **Compilación y arranque.** Render ejecuta `npm ci --include=dev && npm run build` y luego `npm run start:prod`. La API escucha en el puerto que asigna Render y responde el chequeo de salud en `/`.
4. **Datos de demostración (opcional).** Desde tu equipo, con las variables de la base de Render en tu `.env` (o en la línea de comandos), ejecuta `npm run seed`.

Notas:

* `TRUST_PROXY=1` hace que el rate limit cuente las peticiones por la IP real de cada cliente y no por la del balanceador de Render.
* El plan gratuito se suspende tras un rato sin uso y tarda unos segundos en despertar: abre la API un momento antes de presentar.
* Node 22.12 o superior (Render usa Node 24 por `NODE_VERSION`).

---

# 👥 Equipo de Desarrollo

El proyecto es desarrollado de manera colaborativa por un equipo de cuatro integrantes.

| Integrante | Área de responsabilidad            | Rama                         |
| ---------- | ---------------------------------- | ---------------------------- |
| **Sebas**  | Base de datos y modelado           | `feature/modeloDB`           |
| **Edwin**  | Tipos de habitación y habitaciones | `feature/habitaciones`       |
| **Dayra**  | Huéspedes y estadías               | `feature/huespedesYestadias` |
| **Paula**  | Consumos y cuenta del huésped      | `feature/consumosYcuentas`   |

