# whishlist

Listas de deseos: una app Angular + Ionic (`app/`) sobre una API Laravel 13
(`laravel/`), dockerizada desde el primer commit.

> ¿Retomando el proyecto en otra máquina o después de un tiempo?
> Parte por **[HANDOFF.md](HANDOFF.md)**: estado actual, decisiones de diseño
> que conviene no deshacer, convenciones y qué sigue.

## Estructura

```
.
├── docker/              contenedores
│   ├── php/             Dockerfile + php.ini + config de Xdebug
│   ├── nginx/           default.conf
│   └── mysql/           my.cnf
├── laravel/             la API: Laravel, sin vistas ni sesiones
├── app/                 la app Angular 22 + Ionic 9 + Tailwind 4 (habla solo con la API)
├── .githooks/           post-merge: dependencias al día tras cada git pull
├── docker-compose.yml
├── Makefile             atajos: make help
├── .env.example         config de DOCKER (puertos, credenciales)
└── laravel/.env.example config de LARAVEL
```

Siete contenedores: **app** (PHP 8.4-FPM), **webserver** (nginx),
**db** (MariaDB 11.4), **redis**, **scheduler**, **queue** y **web** (`ng serve`
de la app Angular, en <http://localhost:4202>; recarga sola al guardar).

El `scheduler` corre `php artisan schedule:work`. Sin él, todo lo que se
programe en `routes/console.php` queda escrito pero **no se ejecuta nunca**
—hoy, liberar las reservas vencidas—.

El `queue` corre `php artisan queue:work` y es lo mismo para la cola: sin él
los jobs se apilan en redis y no los ejecuta nadie, sin error y sin aviso —hoy,
achicar las fotos recién subidas—. **Carga el código una vez**: después de
tocar un job hay que hacer `make queue-restart` o seguirá corriendo el
anterior. `make queue-logs` muestra lo que está procesando y `make
queue-failed`, lo que se le cayó tres veces.

## La API

Vive bajo `/api/v1` y es solo de token (Sanctum). Se entra creando un token:

```bash
curl -X POST http://localhost:8080/api/v1/tokens \
  -H 'Accept: application/json' -H 'Content-Type: application/json' \
  -d '{"email":"admin@whishlist.test","password":"admin1234","device_name":"curl"}'
```

Y se usa con `Authorization: Bearer <token>`. Códigos: 201 al crear, 204 sin
cuerpo, 409 si otro se te adelantó reservando, 422 en validación, 403 sin
permiso, 401 sin token.

### Documentación

Todas las operaciones están descritas en [`docs/openapi.yaml`](docs/openapi.yaml)
(OpenAPI 3.1). Para leerlas con una interfaz encima:

```bash
make api-docs        # Swagger UI en http://localhost:8081
```

Y para comprobar que el spec no se quedó atrás del código:

```bash
make api-docs-check  # falla si sobra o falta alguna ruta
```

**Lee la descripción de `Gift` antes de escribir un cliente.** Un regalo
sale con **dos formas distintas** según quién pregunta: al dueño le faltan las
claves `is_reserved` y `reserved_by_me` —no vienen en `false`, no existen—,
porque es él justamente quien no debe enterarse. Un cliente que interprete su
ausencia como «está libre» revienta la sorpresa.

Todo viaja en json menos una cosa: la foto de perfil, que va como
`multipart/form-data` en su propio endpoint.

```bash
curl -X PUT http://localhost:8080/api/v1/me/avatar \
  -H 'Accept: application/json' -H "Authorization: Bearer $TOKEN" \
  -F 'avatar=@foto.jpg'          # y DELETE en la misma ruta para quitarla
```

**Antes de tocar los `Resource`, lee el aviso de la sección 5 del HANDOFF:** lo
que un regalo revela depende de quién pregunta, y ahí es donde se filtra una
sorpresa sin que se note en pantalla.

## Los dos `.env` (importante)

Es la parte que más confunde. Son dos archivos con dos dueños distintos:

| Archivo         | Lo lee         | Contiene                                    |
|-----------------|----------------|---------------------------------------------|
| `.env`          | docker compose | puertos del host, nombre de contenedores, credenciales de la BD |
| `laravel/.env`  | Laravel        | `APP_KEY`, conexión a la BD, redis, mail, ...|

Las credenciales tienen que coincidir entre los dos. Para no editarlas dos
veces, **`make env` copia los valores de BD del `.env` de la raíz al de
Laravel**. Tú solo tocas el de la raíz.

## Puesta en marcha

```bash
git clone <repo> whishlist
cd whishlist
make setup
```

`make setup` deja todo andando y te imprime la URL y las credenciales.
También activa los hooks de git: después de cada `git pull` se corre
`composer install` si cambió `composer.lock`, y se avisa si hay migraciones
nuevas (`make migrate`). En un clon anterior, actívalos con `make hooks`.
Si los puertos por defecto (8080, 4202, 3309, 6380) chocan con otro proyecto,
haz `cp .env.example .env`, edítalos, y recién entonces `make setup`.

### El mismo proceso a mano

Por si algo falla y necesitas ver dónde. Este es el orden correcto y el porqué:

```bash
# 1. Clonar
git clone <repo> whishlist && cd whishlist

# 2. .env de la raíz. VA ANTES de levantar: docker compose lo lee para
#    saber los puertos, el nombre de los contenedores y la password de la BD.
cp .env.example .env
$EDITOR .env

# 3. Levantar los contenedores. Con --build la primera vez.
#    UID/GID hacen que los archivos que cree el contenedor sean tuyos.
UID=$(id -u) GID=$(id -g) docker compose up -d --build

# 4. Dependencias. Sí, VA DESPUÉS y VA DENTRO del contenedor php:
#    composer no está instalado en tu máquina, está en la imagen.
docker compose exec app composer install

# 5. .env de Laravel. Después del install porque el paso 6 necesita vendor/.
#    Las credenciales de BD deben coincidir con las del paso 2.
cp laravel/.env.example laravel/.env
$EDITOR laravel/.env

# 6. Llave de encriptación
docker compose exec app php artisan key:generate

# 7. Enlace para las fotos que suben los usuarios (public/storage)
docker compose exec app php artisan storage:link

# 8. Migraciones + seeders (el seeder crea el usuario administrador)
docker compose exec app php artisan migrate
docker compose exec app php artisan db:seed
```

Y listo: <http://localhost:4202> (o el `WEB_PORT` que hayas puesto).

**Resumen del orden que preguntabas:** las credenciales se ajustan **dos
veces, en dos archivos distintos** — nunca la misma dos veces. El `.env` de
docker va *antes* de levantar; el de Laravel va *después* de `composer
install`. Y `composer install` va dentro del contenedor, después de
levantarlo. `make env` colapsa esos dos ajustes en uno.

## Modelo de datos

```
categories ──< products >── product_tag ──> tags
                  │  └──< product_likes ──> users
                  │
users ──< gifts ──< reservations ──> users
            │              └─ (quién reserva: oculto al dueño)
            │
       gift_wishlist       (en qué listas está cada regalo)
            │
users ──< wishlists ──< wishlist_accesses ──> users

users >──< follows ──> users        (quién sigue a quién)
```

| Tabla                | Para qué                                                     |
|----------------------|--------------------------------------------------------------|
| `categories`         | Juguetes, comida, libros. Cerradas y pocas.                  |
| `tags`               | Pokémon, pikachu, café. Abiertos, crecen con el uso.         |
| `products`           | Catálogo. `is_public` separa lo curado de lo que escribe un usuario a mano. |
| `product_tag`        | Pivote. Clave primaria compuesta, sin duplicados posibles.    |
| `wishlists`          | Las listas. `visibility` + `share_token` para el enlace.      |
| `gifts`              | Algo que una persona quiere. Es suyo y no de una lista. `received_at` = "ya me llegó". |
| `gift_wishlist`      | En qué listas está cada regalo, y en qué lugar de cada una. Puede ser ninguna. |
| `wishlist_accesses`  | Quién entró a una lista privada y **por dónde** (`source`).   |
| `reservations`       | Quién reservó qué. **Tabla aparte a propósito.**              |
| `follows`            | Quién sigue a quién. Acota a quién se le puede dar una lista privada. |
| `product_likes`      | Votos a las fichas del catálogo. Ordenan las repetidas.       |

### Las tres decisiones que sostienen el dominio

**1. Las reservas viven en su propia tabla.** Si el dato de quién reservó
estuviera en `gifts`, el dueño lo traería sin querer en cualquier
consulta de su propia lista y se acabaría la sorpresa. Separado, llegar a esa
información obliga a un join explícito, que nadie hace por accidente.

**2. Un solo regalo reservado a la vez, garantizado por la base.** La columna
`active_flag` vale `1` mientras la reserva está viva y `NULL` cuando termina.
Como MariaDB no considera iguales dos `NULL` en un índice único, el índice
`reservations_one_active_per_gift` deja convivir todo el historial de un regalo
con, como máximo, una reserva activa. No depende de que la aplicación se
acuerde de validar, ni de que dos personas no hagan clic a la vez.

**3. Un regalo equivale a una unidad.** Por eso `gifts` no tiene índice único
sobre `(user_id, product_id)`: repetir el mismo producto es cómo se piden tres
tazas. Es distinto de tener el mismo regalo en tres listas: ahí es una sola taza,
y si alguien la reserva desde una, aparece reservada en las tres.

### Datos que siembra `make seed`

Referencia (todos los entornos): 12 categorías, 36 tags, 25 productos de
catálogo y el usuario administrador.

Demo (solo en `local` y `testing`): cuatro usuarios —`@ana`, `@bruno`,
`@camila`, `@diego`—, cinco listas cubriendo las dos visibilidades, regalos
disponibles, reservados y ya recibidos, uno en dos listas y uno en ninguna, solicitudes de acceso en cada estado,
un producto privado y una reserva vencida. La contraseña de todos es
`password`, y se entra con el correo.

## Credenciales por defecto

Todas viven en `.env` / `laravel/.env` y conviene cambiarlas.

- **Aplicación** — `admin@whishlist.test` / `admin1234`
  (`ADMIN_EMAIL` y `ADMIN_PASSWORD` en `laravel/.env`).
  Si cambias la contraseña o la olvidas: `make admin`.
- **Base de datos** — host `localhost`, puerto `3309`, usuario `whishlist`,
  password `secret`, base `whishlist_db`. Root: `root_secret`.

## Comandos

`make help` los lista todos. Los que más vas a usar:

| Comando          | Qué hace                                              |
|------------------|-------------------------------------------------------|
| `make setup`     | instalación completa desde cero                       |
| `make up`        | levantar contenedores                                 |
| `make down`      | bajar contenedores (la BD se conserva)                |
| `make sh`        | shell dentro del contenedor php                       |
| `make artisan …` | `make artisan migrate:status`                         |
| `make composer …`| `make composer require laravel/sanctum`               |
| `make migrate`   | migraciones pendientes                                |
| `make fresh`     | borrar todo, migrar y sembrar de nuevo                |
| `make storage`   | enlazar `public/storage` (fotos de perfil y productos)|
| `make admin`     | recrear / resetear el usuario administrador           |
| `make db`        | cliente mariadb contra la base                        |
| `make test`      | correr los tests de Laravel                           |
| `make test-web`  | correr los tests de la app Angular (Vitest)           |
| `make logs-web`  | salida de `ng serve`: errores de compilación de la app|
| `make hooks`     | activar los hooks de git en un clon anterior          |
| `make optimize`  | limpiar todas las cachés de Laravel                   |
| `make destroy`   | borrar contenedores **y la base de datos** (pregunta) |

Para comandos con flags, entrecomilla el argumento para que make no se los
quede: `make artisan "make:model Wish -m"`. O usa `make sh` y trabaja dentro.

## Puertos y exposición

| Servicio    | Puerto | Alcance                              |
|-------------|--------|--------------------------------------|
| `webserver` | 8080   | toda la red                          |
| `web`       | 4202   | **solo esta máquina** (en el celular, con el reenvío de puertos de VS Code) |
| `db`        | 3309   | **solo esta máquina**                |
| `redis`     | 6380   | **solo esta máquina**                |

La base y Redis llevan `127.0.0.1:` delante del puerto en
`docker-compose.yml`. Sin ese prefijo Docker publica en `0.0.0.0`, es decir en
todas las interfaces, y quedarían alcanzables desde cualquier equipo de la red
local con las credenciales del `.env`.

Ojo con esto: **ufw no lo impide**. Docker mete sus propias reglas de iptables
en la cadena `DOCKER`, colgada de `nat/PREROUTING` y `FORWARD`; las reglas de
ufw viven en `INPUT`, que ese tráfico nunca toca. Un `ufw deny 3309` no serviría
de nada — el prefijo `127.0.0.1:` sí.

No afecta a Laravel: la app llega a `db` y `redis` por la red interna de
Docker, resolviendo por nombre de servicio, sin pasar por los puertos
publicados. Y desde el host te sigues conectando con `localhost:3309`.

## Xdebug

Viene instalado pero apagado, para no penalizar el rendimiento a diario.

```bash
make xdebug-on     # activar
make xdebug-off    # desactivar
```

Se apaga al reconstruir la imagen. En VS Code, `.vscode/launch.json`:

```json
{
  "name": "Listen for Xdebug",
  "type": "php",
  "request": "launch",
  "port": 9003,
  "pathMappings": { "/var/www": "${workspaceFolder}/laravel" }
}
```

## Problemas comunes

**Puerto ocupado** — cambia `HTTP_PORT` / `WEB_PORT` / `DB_PORT` /
`REDIS_PORT` en `.env` y `make up`.

**Permisos en `storage/`** — no debería pasar, porque la imagen se construye
con tu UID/GID. Si pasa (por ejemplo cambiaste de usuario):

```bash
make sh-root
chown -R www:www /var/www/storage /var/www/bootstrap/cache
```

**"Class not found" tras crear archivos**

```bash
make composer dump-autoload
```

**Empezar la BD de cero** — `make fresh` (vacía las tablas) o `make destroy`
seguido de `make setup` (borra el volumen entero).
