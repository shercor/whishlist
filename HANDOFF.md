# Continuar en otro equipo

Estado del proyecto al **17 de agosto de 2026** y qué hacer para retomarlo en
otra máquina o en una sesión nueva.

`whishlist` es una aplicación Laravel 13 dockerizada. Los usuarios arman listas
de deseos; otros pueden reservar los regalos sin que el dueño se entere, para
no arruinar la sorpresa. Ese detalle es el que manda sobre todo el diseño.

---

## 1. Puesta en marcha en el equipo nuevo

```bash
git clone git@github.com:shercor/whishlist.git
cd whishlist
```

Va por SSH. Si el clon falla, ver «Autenticación con GitHub» más abajo.

### Antes del primer commit: la identidad git

**Esto es lo más fácil de olvidar.** La identidad está configurada *local al
repositorio*, y esa configuración **no viaja con el clon**. En una máquina
nueva heredarás la global, que es la de trabajo, y firmarás commits de un repo
personal con el correo de ideauno.

```bash
git config user.name  "Sebastian Herrera"
git config user.email "sebastian.herreracor@gmail.com"
```

Sin `--global`: la global debe seguir siendo `sebastian.herrera@ideauno.cl`
para los repos de Bitbucket.

Verifica antes de commitear:

```bash
git config user.email    # debe decir sebastian.herreracor@gmail.com
```

### Autenticación con GitHub

El remoto es SSH, así que no hay usuario ni token que escribir: basta con que
la llave SSH del equipo nuevo esté agregada en GitHub (Settings → SSH and GPG
keys de la cuenta `shercor`). `ssh -T git@github.com` debe responder
`Hi shercor!`. Si responde otro usuario, esa llave es de otra cuenta.

### Levantar el entorno

```bash
make setup
```

Eso solo. Hace, en este orden: activa los hooks de git → `.env` de docker → levanta contenedores →
`composer install` dentro del contenedor php → `.env` de Laravel →
`key:generate` → `storage:link` → `migrate` → `seed`. Al terminar imprime la
URL y las credenciales.

Los hooks de git (`.githooks/post-merge`) hacen que cada `git pull` corra
`composer install` si cambió `composer.lock`, y avisen si llegaron migraciones
(no las aplican solos: eso es `make migrate`). Si clonaste antes de que
existieran, actívalos una vez con `make hooks`.

Si los puertos por defecto chocan con otro proyecto, primero
`cp .env.example .env`, ajústalos, y recién ahí `make setup`.

### Comprobar que quedó bien

```bash
curl -o /dev/null -w '%{http_code}\n' http://localhost:8080   # 302 → /login
make test                                                     # 253 passed
curl -o /dev/null -w '%{http_code}\n' http://localhost:4202   # 200: la app Angular
make test-web                                                 # 20 passed
```

Entra a http://localhost:8080: te lleva al login. Puedes crear una cuenta nueva
en `/register` —pide nombre, arroba, correo y contraseña— o entrar con un
usuario de demo, cuyo arroba es la parte del correo antes de la @ (`@ana`,
`@bruno`…): `ana@whishlist.test`,
`bruno@whishlist.test`, `camila@whishlist.test`, `diego@whishlist.test`, todos
con contraseña `password`. Administrador: `admin@whishlist.test` / `admin1234`.

### Qué NO viaja con el repositorio

Esto sorprende al llegar a la máquina nueva, así que conviene saberlo antes:

| No viaja | Consecuencia en el equipo nuevo |
|----------|----------------------------------|
| Los dos `.env` | Los crea `make setup` desde los `.env.example`. La `APP_KEY` será distinta. |
| La base de datos | Empiezas con lo que siembren los seeders: 4 usuarios de demo, no más. |
| `storage/app/public/` | **Todas las fotos subidas** —de perfil y de productos— se quedan acá. Las fichas mostrarán su placeholder. |
| `public/storage` | Es un symlink por entorno. Lo crea `make storage`, que ya corre dentro de `make setup`. |
| `usuarios-de-prueba.md` | Está en `.gitignore`. |

**Los ~100 usuarios de prueba tampoco viajan.** Se generaron con un script
suelto de una sesión, no con un seeder del repositorio, porque son datos de una
máquina y no parte del proyecto. En el equipo nuevo tendrás los cuatro de demo.
Si los quieres allá, hay que convertir ese generador en un seeder y commitearlo
—es una decisión pendiente, no un olvido—.

---

## 2. Estado actual

Commits en `main`:

| Commit    | Qué trae                                                  |
|-----------|-----------------------------------------------------------|
| `5474705` | Entorno dockerizado: PHP 8.4-FPM, nginx, MariaDB 11.4, Redis, Makefile, README |
| `a1b918e` | `db` y `redis` publicados solo en `127.0.0.1`             |
| `0a60c3d` | Modelo de datos: 4 enums, 8 migraciones, 7 modelos, 5 seeders |
| `830d138` | Factories de los 7 modelos y 49 tests del dominio          |
| `476cc54` | Capa de aplicación: policies, controladores, rutas, vistas |
| `b21ec12` | Servicio `scheduler`, sin el que nada programado corría    |
| `dbc046f` | Modo oscuro, estilos de celular, imagen y «me gusta» en productos |
| `d6af2cd` | `@username`, búsqueda de personas, copiar enlace, foto en caja cuadrada |
| `27872c0` | Seguidores, perfil privado y reparto de acceso lista por lista |
| `873d2c5` | «Por enlace» se fusiona en «privada»: una sola lista privada que se invita y se comparte |
| `b51c639` | Modal de detalle del regalo, copiar con ícono dentro del campo y avisos flotantes |
| `a59d261` | Foto de perfil en todas las vistas y buscador de personas con sugerencias |
| `d13d9a2` | Las solicitudes de seguimiento aparecen en «Solicitudes», con contador |
| `9663d7f` | El perfil muestra las listas privadas a las que ya tienes acceso |
| `e7976fa` | Pone al día el HANDOFF y el README para el traslado de equipo |
| `4cf97e9` | Tests de las cinco reglas que se caían en silencio          |
| `117266a` | Cola de trabajos: worker `queue` y achicado de las fotos subidas |
| `85c8de0` | Notificaciones dentro de la app: campana, solicitud de acceso y reserva por vencer |
| `8f8e5d7` | Auditoría: arregla el 500 de «Voy a regalar», el webp que no se podía achicar y la reserva que sobrevivía al regalo |
| `3521c46` | Borra la vista de bienvenida huérfana                       |
| `d673f19` | API v1 con Sanctum: CRUD completo y la sorpresa protegida en los Resource |
| `aed7f69` | El catálogo público acepta fichas de usuarios, con marcha atrás |
| `8d1f402` | Cuatro avisos más: respondieron tu pedido, te compartieron una lista, te siguen, te aceptaron |
| `33549a4` | Las reservas de quien pierde el acceso se sueltan y el regalo vuelve a estar disponible |
| `cdcb5e9` | Auditoría del barrido de reservas: sin sesión ajena, sin huérfanas atascadas y sin avisos de más |
| `e2bb8c3` | Rework de la interfaz: foco de teclado, tarjetas de opción arregladas, avisos coherentes y páginas de error propias |
| `b97bb38` | Cierra la fuga de datos entre tests que hacía fallar el buscador de personas al azar |
| `37b033d` | La foto de perfil se cambia por la API: `PUT`/`DELETE me/avatar` |
| `3c1eb3a` | La API queda documentada en OpenAPI 3.1, con comprobador de desfase |
| `b95eceb` | El remoto pasa de HTTPS a SSH                                |
| `09258fe` | Compose sin repetir los servicios php, `make db` con mariadb y hook `post-merge` |
| `3afcd05` | Base de la app Angular + Ionic: entrar, «Mis listas» y «Nueva lista» |
| `f6c374a` al último | La app Angular suma las demás pantallas, salvo registrarse, el enlace secreto y las páginas de error; la API agrega lo que les faltaba |

**Hecho y verificado corriendo:** el entorno completo, el esquema de base de
datos, los seeders de catálogo y de demo, y los invariantes del dominio
(reserva única, sorpresa protegida, producto privado invisible, búsqueda
fulltext), más las cinco reglas que solo sostenía la capa de aplicación. Todo
eso está automatizado en la suite, no solo probado a mano:
`make test` → **253 passed**.

**La aplicación ya se usa de punta a punta.** Probado por HTTP contra el
entorno real: registrarse, crear una lista, agregar un regalo escrito a mano,
entrar con otra cuenta, reservarlo, y verlo en «mis reservas» — mientras el
dueño de la lista no ve ni rastro de esa reserva. Registrarse pide nombre,
arroba, correo y contraseña (mínimo 8, repetida); **no hay verificación de
correo**, y al enviar el formulario quedas dentro.

Lo que trae la capa de aplicación:

| Pieza                          | Qué resuelve                                       |
|--------------------------------|----------------------------------------------------|
| `WishlistPolicy`               | los cuatro caminos para abrir una lista (ver «Quién ve la lista de quién») |
| `Follow` + `FollowController`  | seguir gente; el perfil privado aprueba, el público acepta solo |
| `AccessSource`                 | por dónde entró cada quien, que es lo que decide cuánto dura su acceso |
| `ReservationPolicy`            | la regla que la base no puede: el dueño jamás reserva en su propia lista |
| `WishlistItemPolicy`           | solo el dueño agrega, edita o marca recibido       |
| `ReservationService`           | traduce el choque de dos reservas simultáneas a un mensaje |
| `ReleaseExpiredReservations`   | comando programado cada hora en `routes/console.php` |
| `Product::scopeSearchPrefix()` | buscador del catálogo: «pelu» encuentra «Peluche»  |
| `Product::scopeBestFirst()`    | entre fichas repetidas del mismo producto, primero la más votada |
| `Wishlist::unlockByLink()`     | el enlace secreto se anota en la sesión, para no arrastrar el token por cada URL |
| `GiftState`                    | los cuatro estados con que un tercero ve un regalo |
| `ProductPolicy`                | solo se vota el catálogo público                   |

### La app Angular (en curso)

El 2026-11-24 se decidió reemplazar las vistas Blade por una app **Angular 22 +
Ionic 9 + Tailwind 4** en `app/`, para tener también la app de teléfono
(Capacitor). Es la misma base que `../tracker-gastos/app`, copiada y adaptada.

- **Habla solo con la API v1**, con el token de Sanctum guardado en el
  navegador (`whishlist.token` en localStorage), igual que tracker-gastos.
- **Pantalla por pantalla:** la web Blade sigue funcionando entera mientras
  tanto. Las vistas, rutas web y controladores web se borran recién cuando la
  app tenga todas las pantallas.
- **Diseño propio**: partió del de tracker-gastos (fondo gris, tarjetas,
  controles de 40 px) y ya tiene identidad: el ámbar de los regalos como color
  principal, vidrio en modo oscuro sobre el fondo de regalos, la barrita
  encendida, fotos completas con fondo borroso y modo claro u oscuro elegible.
  Las reglas están en la skill `.claude/skills/diseno-wishlist/SKILL.md`, y los
  estilos en `app/src/tailwind.css` y `app/src/animations.css`.

**Ya migradas:** entrar con correo y contraseña (`/login`), «Mis listas»
(`/listas`), «Nueva lista» (`/listas/nueva`), el detalle de una lista propia
con su enlace para compartir y sus regalos (`/listas/:id`; tocar un regalo
abre una hoja para cambiarle el alias, las notas, la prioridad, marcarlo
recibido o quitarlo), editar y eliminar una lista (`/listas/:id/editar`) y
agregar un regalo del catálogo o escrito a mano con foto
(`/listas/:id/regalos/nuevo`). Y las de quien regala: «Descubrir»
(`/descubrir`: arriba las listas de quienes sigues, todas las que puedes abrir, y
debajo las públicas del resto), buscar personas (`/personas`), el perfil de alguien con
seguir, pedir seguirlo o dejar de seguir (`/u/:username`), la lista de otra
persona para reservar o soltar un regalo (`/regalar/:id`, la misma pantalla
que `/listas/:id` con otra ruta para que el menú no marque «Mis listas») y
«Voy a regalar» (`/reservas`). Y las de la gente y los accesos: «Amigos»
(`/amigos`, antes «Mi gente» en `/mi-gente`: buscar a alguien, quién te sigue y
a quién sigues), «Notificaciones» (`/avisos`, una sola pantalla con dos pestañas:
Avisos, lo que pasó, y Solicitudes, quién quiere seguirte, quién te pidió una lista
y lo que pediste tú; `/solicitudes` lleva a esa pestaña), «Quién
la ve» de una lista privada (`/listas/:id/acceso`: aprobar, quitar y dársela a
un seguidor), la lista privada ajena que no puedes ver, con «Pedir acceso», y
«Mi perfil» (`/perfil`: foto, usuario, nombre, mostrar el nombre y perfil
público). El menú muestra cuántas solicitudes y avisos esperan. Y las de
entrada: crear una cuenta (`/registro`), el enlace secreto de una lista
(`/s/:token`, que la abre y lleva a ella) y «Esta página no existe» para
cualquier dirección desconocida. Sin sesión, toda pantalla manda a entrar
recordando adónde ibas (`/login?volver=...`): el enlace secreto abierto por
alguien sin cuenta sigue funcionando después de crearla. Probadas en el
navegador contra la API real, en escritorio y en teléfono, en claro y en oscuro.
`make test-web` → **26 passed**.

**Ya no falta ninguna pantalla.** El enlace para compartir que muestra la app ya
apunta a la app (`environment.shareUrl`), no a la web Blade.

**Modo claro y oscuro**, como en la web: un botón —en el menú, y suelto en la
esquina de «Entrar» y «Crear cuenta»— cambia entre los dos y lo recuerda
(`whishlist.tema` en localStorage); sin elección sigue al sistema. El oscuro es
la clase `ion-palette-dark` en `<html>`: la pone un script de `app/src/index.html`
antes de dibujar, para que no se vea el destello del tema contrario, y la
mantiene `ThemeService`. Por eso los estilos oscuros van con `dark:` o con
`:where(.ion-palette-dark)`, **nunca** con `@media (prefers-color-scheme: dark)`,
que no se entera de lo que eligió la persona. En modo oscuro, todas las pantallas
llevan de fondo un patrón de regalos naranjas que se oscurece hacia abajo
(`app/src/patron-regalos.svg`). Es uno solo para toda la app: lo lleva `#main` en
`app.ts` (clase `.app-background`) y las pantallas son transparentes, así que queda
quieto mientras ellas se animan.

**Menú de administrador** (botón abajo a la derecha, `features/admin/admin-menu.ts`):
solo aparece mientras se desarrolla (`isDevMode()`), no en el build de
producción. Por ahora sirve para probar otra animación al cambiar de pantalla.
La de la app es «Fundido», la primera de `PAGE_TRANSITIONS` en
`core/transitions/page-transitions.ts`; la que se elija en el menú dura hasta
cerrar la pestaña. Entre las secciones de la barra inferior siempre se desliza,
sin importar la elegida.

«Solicitudes» muestra en «Te pidieron una lista» solo lo que te pidieron; a
diferencia de Blade, deja fuera a quien invitaste o entró con el enlace, que
están en «Quién la ve».

Para estas pantallas la API ganó `GET /discover`, `is_private` y
`follow_status` en `GET /users/{user}`, `my_reservation_id` en cada regalo que
ve quien regala (solo el id de **su** reserva, para soltarla) y la lista con
su dueño en cada reserva de `GET /reservations`. Todo con pruebas en
`tests/Feature/Api/ApiGiverTest.php` y documentado en `docs/openapi.yaml`.

Y para las de la gente y los accesos: el 403 de una lista privada dice de quién
es, si ya pediste acceso y si puedes pedirlo (`owner`, `access_status`,
`can_request`), **nunca su nombre**; `GET /access` tampoco nombra las listas
que pediste y no te dieron; dar una lista se hace por usuario
(`POST /wishlists/{id}/invitations` con `username`) y solo a un seguidor;
`GET /me` trae lo pendiente en `meta` (`unread_notifications`,
`pending_requests`), y `name` sale solo en tu propio perfil. Pruebas en
`tests/Feature/Api/ApiAccessTest.php`.

Y para las de entrada: `POST /users` crea la cuenta y responde como
`POST /tokens` (quedas dentro, sin verificar el correo, como en la web), y
`POST /shared/{token}` abre una lista con su enlace secreto. Pruebas en
`ApiRegistrationTest` y `ApiSharedLinkTest`.

**La app corre en <http://localhost:4202>** (contenedor `web`). La API se le
indica en `app/src/environments/environment.development.ts`: si cambias
`HTTP_PORT`, cámbiala también ahí.

### El catálogo se cura solo

Un producto puede tener foto subida por quien lo creó (`image_path`, disco
`public`) además de la del sitio de la tienda (`image_url`); manda la subida.
Y cualquiera puede darle «me gusta» a una ficha del catálogo público, que es
lo que decide el orden en que se muestran: `bestFirst()` ordena por votos y,
entre las que empatan en cero —el estado inicial de todo—, adelanta a las que
al menos tienen foto. Así, de tres fichas del mismo producto, la bien hecha es
la que la gente ve.

Las fotos van al disco `public` con nombre aleatorio de 40 caracteres. Eso las
deja servidas por nginx sin pasar por PHP, y su privacidad descansa en que la
URL es inadivinable: el mismo trato que ya se le da al enlace secreto de una
lista.

### Cómo se nombra a una persona

Cada cuenta tiene un `username` único —el arroba— que es **lo único por lo que
se puede buscar**. `User::scopeSearchByUsername()` mira esa columna y ninguna
otra: si buscara por `name`, la opción de ocultar el nombre no serviría de
nada, y si mirara el correo bastaría con probar direcciones para saber quién
está registrado. Sin término de búsqueda no devuelve a nadie, a propósito: el
directorio completo de la plataforma no debe poder recorrerse.

Cada cuenta puede tener **foto de perfil** (`avatar_path`, disco `public`,
opcional siempre). Cuando no hay, no se deja el hueco ni un icono genérico: se
dibujan sus iniciales sobre un color sacado de su arroba, así el mismo usuario
tiene siempre el mismo círculo y se reconoce de una lista a otra. Todo eso vive
en el componente `<x-avatar>`, con tres tamaños fijos —`chico`, `normal`,
`grande`—. **Los tamaños son fijos a propósito:** en una lista donde unos
tienen foto y otros no, cualquier variación desalinea todas las filas.

Ojo con las iniciales: salen de `publicName()`, no de `name`. Si la persona
oculta su nombre, sus iniciales reales tampoco deben asomar; en ese caso salen
del arroba.

`AvatarService` es el único lugar donde se guarda y se borra una foto. Existe
para que el borrado de la anterior no se olvide: repartido entre el registro y
el perfil, es justo lo que se escapa y el disco se llena de fotos que ya nadie
muestra.

El nombre real es privado por defecto (`show_name` nace en `false`) y cada
persona decide en `/perfil` si quiere mostrarlo. La regla operativa:

> **Nunca `$user->name` en una vista. Siempre `$user->publicName()`.**

Ese método es el único punto por donde un nombre sale hacia la interfaz, y es
lo que respeta la decisión de cada persona. `handle()` devuelve el arroba
siempre, para cuando se quiere el identificador y no el nombre.

El perfil vive en `/u/{username}` y muestra **exactamente lo que esa persona
puede abrir**: las públicas si el perfil es alcanzable, más las privadas a las
que ya tiene acceso porque la invitaron o porque entró con el enlace. Lo que no
puede abrir no se cuenta ni se insinúa: decir «tiene 2 listas más que no puedes
ver» ya es contar algo de alguien que eligió no contarlo.

`visibleWishlistsFor()` filtra con la **propia policy** en vez de repetir sus
reglas en un `where`. Son cuatro caminos con matices —el acceso por enlace no
exige seguir al dueño, el invitado sí— y tenerlos escritos en dos lugares es
como se desincronizan: o se enseña algo que da 403 al pinchar, o se esconde
algo que sí se puede abrir. `FollowAccessTest::test_what_the_profile_lists_is_exactly_what_can_be_opened`
compara ambas listas y falla si se separan.

Hay una lista de `USERNAMES_RESERVADOS` en el modelo, porque el usuario aparece
en una URL y porque nadie debe poder hacerse pasar por el sistema. La migración
que rellena los usuarios de las cuentas viejas repite esa lista a mano en vez
de leer la constante: una migración ya ejecutada no puede cambiar de
comportamiento porque alguien edite el modelo después.

### Quién ve la lista de quién

Es la regla central del proyecto y tiene tres piezas que se combinan.

**0. La lista es pública o privada, y no hay tercer caso.** Existió un nivel
intermedio `por_enlace` y se eliminó: desde que la privada también lleva
enlace, «por enlace» era una privada a la que su dueño nunca invitaba a nadie
—dos nombres para lo mismo—. Hoy **una lista privada se reparte de las dos
formas a la vez**: se invita a gente elegida *y* se pasa el enlace, sin tener
que elegir entre ambas. La migración `merge_link_visibility_into_private`
convirtió las que había; los enlaces que ya circulaban siguen funcionando
porque `openByLink` busca por token sin mirar la visibilidad.

**1. El perfil** es privado o público, y nace privado. Uno privado se encuentra
por su arroba y hasta ahí: no muestra **ninguna** lista, ni siquiera las
marcadas como públicas, hasta que su dueño acepte que lo sigan. Si mostrara las
públicas igual, «perfil privado» no querría decir nada. Sus listas tampoco
salen en `/discover`.

**2. Los seguidores.** Un perfil público acepta al instante; uno privado deja
la solicitud pendiente. Seguir existe para acotar a quién se le puede dar una
lista privada: sin esto, el dueño tendría que elegir entre *todos* los usuarios
de la plataforma.

**3. El acceso a cada lista privada, una por una.** Los permisos son por lista,
no por persona: que alguien te siga no le abre tus tres listas privadas.

Los cuatro caminos para abrir una lista, y ninguno más:

| Camino | Requisito | Cuánto dura |
|--------|-----------|-------------|
| Ser el dueño | — | siempre |
| El enlace secreto | conocer el enlace | hasta que el dueño lo quite a mano |
| Invitación o solicitud aprobada | seguir al dueño **ahora** | se cae al dejar de seguir |
| Lista pública | perfil del dueño alcanzable | mientras siga siéndolo |

**Lo que hay que entender del tercero:** el acceso no se guarda como «tiene
permiso para siempre». La policy vuelve a preguntar por el seguimiento cada vez
que se abre la lista, así que dejar de seguir corta el acceso en ese instante y
**no hay ninguna tarea que limpie nada**. Está verificado por mutación: si se
quita esa segunda pregunta y se confía solo en la fila aprobada, cae
`FollowAccessTest::test_unfollowing_closes_a_private_wishlist_immediately` y no
cae ningún otro.

`AccessSource` es lo que distingue cuánto dura cada acceso: `invitacion` y
`solicitud` exigen seguir; `enlace` no, porque se sostiene en el enlace. Por eso
el enlace es la puerta de quien no va a seguir a nadie —la tía que no usa la
app— sin obligar al dueño a abrirle todo.

**El enlace ya no vive solo en la sesión**: al entrar queda anotada una fila con
`source = enlace`, que es lo que le permite al dueño ver quién entró y echarlo
desde «Quién la ve». Un acceso que solo existiera en la sesión del visitante
sería invisible e irrevocable.

Esa fila es también lo que abre la lista desde la app, que no tiene sesión:
`POST /shared/{token}` la anota y después la lista se pide como cualquier otra.
La regla vive en `Wishlist::recordLinkAccess()`, que usan la web y la API: no
pisa un acceso aprobado (si te invitaron, sigues invitado), y uno pendiente,
rechazado o quitado **pasa a aprobado**. Es lo mismo que la web ya hacía en la
práctica —la sesión dejaba entrar igual—, pero ahora queda a la vista en «Quién
la ve». Para cerrarle la puerta a alguien que tiene el enlace hay que cambiar
el enlace (volver la lista pública y otra vez privada genera uno nuevo).

**No vuelvas a agregar un nivel «por enlace».** Ya existió y se quitó por
redundante; `EnumTest::test_a_wishlist_is_public_or_private_and_nothing_else`
está puesto justamente para que el intento falle y obligue a leer esto.

### Las fotos van en caja cuadrada

La caja es siempre cuadrada (`aspect-ratio: 1`) y la foto entra entera dentro
(`object-fit: contain`), con fondo neutro rellenando lo que sobra. Es lo que
permite no exigirle nada a quien sube: casi ninguna foto de celular o de tienda
es cuadrada, y rechazarlas sería quedarse sin fotos.

**No usar `cover`**: llenaría el cuadrado recortando, y a la foto vertical de
un polerón le cortaría media prenda, que es justo lo que hay que ver. Se probó
con una imagen de 200×400 y una de 300×300: las dos tarjetas miden lo mismo y
ninguna imagen se recorta.

La previsualización al subir usa la misma clase `.marco-foto`, para que lo que
se ve antes de guardar sea exactamente lo que va a quedar.

**El modal sí suelta el cuadrado** (`.marco-foto.grande`): en las tarjetas la
caja es cuadrada porque van varias una debajo de otra y deben medir lo mismo,
pero en el detalle hay una sola foto y nada que alinear, así que forzarlo solo
agregaría franjas vacías a una imagen apaisada.

### El buscador de personas sugiere mientras escribes

`/usuarios` trae un menú que carga coincidencias desde tres letras, con
`fetch` contra `users.suggest`. Detalles que importan:

- **El formulario sigue funcionando sin javascript.** El menú se monta encima y
  solo adelanta el resultado; enviar sigue pintando la página en el servidor.
- El endpoint aplica **las mismas reglas** que la búsqueda de siempre —solo
  `username`, nunca `name` ni el correo—: no es una puerta de atrás.
- Devuelve iniciales y tono además de la foto, para que quien no tiene avatar
  se dibuje igual que en el resto de la aplicación sin que el javascript tenga
  que recalcular nada.
- Cancela la petición anterior con `AbortController`: escribiendo rápido salen
  varias en camino y **la última en llegar no es siempre la de lo último que se
  escribió**.
- Espera 250 ms desde la última tecla; sin eso sale una petición por pulsación.

### El detalle de un regalo

El título de cualquier regalo abre un `<dialog>` con la foto en grande y los
datos ordenados, y desde ahí se puede reservar o soltar sin volver a la lista.
Está en todas las pantallas donde aparece un producto: la lista propia, la de
otro, el catálogo y «voy a regalar».

Es un `<dialog>` nativo y no un div con clases: trae gratis el foco atrapado
dentro, cerrar con Escape, el fondo inerte y el backdrop. Reimplementar eso a
mano es de donde salen los modales que no se pueden cerrar con teclado.

El componente es `<x-producto-modal>` y las acciones llegan por su slot, porque
cada pantalla ofrece cosas distintas sobre el mismo producto.

### Los avisos flotantes

`avisar(mensaje)` deja un aviso abajo a la derecha que se va solo a los 2,6
segundos. Flota y no ocupa espacio real a propósito: un aviso en el flujo
empuja el contenido y hace saltar lo que el usuario está mirando justo cuando
acaba de hacer algo.

**Su animación no toca la opacidad, y no es un descuido.** Animarla desde 0
deja el aviso invisible si la animación no llega a correr —pasó de hecho al
renderizar con tiempo virtual— y un aviso invisible es peor que uno sin
animación. Empieza visible y solo se desliza hasta su sitio.

### Modo claro y oscuro

Todo el color vive en variables CSS y el tema solo cambia sus valores, así que
un componente nuevo queda oscuro con solo usar los tokens. Hay **tres** estados,
no dos: claro, oscuro y «lo que diga el sistema», que es el de fábrica. La
elección se guarda en `localStorage` y se aplica en un script del `<head>` —a
propósito bloqueante, para que no se vea el destello del tema contrario.

Los estilos de celular cortan en 640px. Están comprobados a 390px de ancho
real, sin desbordes horizontales.

Los tests que importan y qué vigilan:

| Archivo                            | Qué protege                                        |
|------------------------------------|----------------------------------------------------|
| `ReservationInvariantTest`         | que la base rechace una segunda reserva activa     |
| `SurpriseProtectionTest`           | que el dueño nunca reciba datos de reserva         |
| `WishlistItemTest`                 | disponible/recibido, orden por prioridad, unidades |
| `ProductVisibilityTest`            | catálogo público vs. producto privado ajeno        |
| `ProductSearchTest`                | búsqueda fulltext acotada a lo visible             |
| `WishlistVisibilityTest`           | las dos visibilidades, token de enlace, acceso aprobado |
| `EnumTest`                         | ida y vuelta de `label()` ↔ caso del enum          |
| `FollowAccessTest`                 | **quién ve la lista de quién**: perfil privado, seguidores, invitación, enlace, que dejar de seguir corte el acceso, y que el perfil liste exactamente lo que se puede abrir |
| `AvatarStorageTest`                | que cambiar la foto borre la anterior del disco    |
| `ReservationFlowTest`              | que el dueño no reserve en su lista, y que perder la carrera avise en vez de reventar |
| `ProductLikeTest`                  | que lo privado no se vote, y que el doble clic no sea un 500 |
| `UserSuggestTest`                  | que el endpoint de sugerencias no encuentre a nadie por su nombre ni su correo |
| `ShrinkStoredImageTest`            | que la foto subida se achique, conserve formato y ruta, y que subirla lo encole |
| `NotificationTest`                 | **que el dueño nunca sea avisado de una reserva**, que no se avise dos veces, y que nadie abra la notificación de otro |
| `AuditProbeTest`                   | barrido: toda ruta que muta apretada por un extraño, todo lo que exige sesión, basura en los formularios, escapado del HTML y consultas por página |
| `AuditFlowTest`                    | secuencias: borrar una lista o un regalo reservado, revocar accesos, ciclo del enlace secreto, marcar recibido |
| `Api/ApiSurpriseTest`              | **la sorpresa en json**: que al dueño no le llegue ni el booleano, y que el Resource esconda por su cuenta |
| `Api/ApiAuthTest`                  | tokens: freno de fuerza bruta, 401 sin token, revocar un aparato o todos |
| `Api/ApiAuthorizationTest`         | la API apretada por un extraño **con token válido**, y que el `share_token` no llegue a un invitado |
| `Api/ApiCrudTest`                  | el ciclo completo y los códigos: 201, 204, 409, 422 |
| `Api/ApiAvatarTest`                | la foto de perfil por la API: que reemplazar borre la anterior, que se encole el achicado, y que editar el perfil no la toque |
| `PublicCatalogTest`                | compartir una ficha con el catálogo y retirarla, y que compartirla no delate tu lista |
| `NotificationEventsTest`           | los siete avisos **por web y por API**, lo que no se avisa, y que un aviso cuyo modelo desapareció se descarte en vez de morir en el worker |
| `UnreachableReservationTest`       | que perder el acceso suelte la reserva por los seis caminos, **incluidos los dos que no tocan ninguna fila**, y que el dueño no vea nada |

Verificado por mutación, no solo verde: quitando el índice único caen los
invariantes de la base, y rompiendo a mano el borrado de la foto anterior, la
regla del dueño que no reserva, el filtro de «me gusta», el buscador de
sugerencias y la protección de la sorpresa en las notificaciones, cae
exactamente el test que cada uno dice cuidar.

**El agujero que queda, ya bastante más chico:** además de las catorce reglas
de acceso, ahora tienen red las cinco cosas que se caían en silencio: el
borrado de la foto vieja, el dueño reservando en su propia lista, el voto a un
producto privado, la carrera de dos reservas y el buscador de sugerencias.
Lo que sigue sin un solo test son los formularios de listas y regalos, el
reparto de accesos y el registro, que se verificaron a mano por HTTP y con
capturas, una vez.

**No hecho todavía:** correo saliente.

---

## 3. Decisiones de diseño que conviene no deshacer

Están tomadas con criterio y verificadas. Si algo se va a cambiar, que sea a
propósito y no por desconocer el porqué.

### Las reservas viven en su propia tabla

`reservations` está separada de `wishlist_items`. Si el dato de quién reservó
estuviera en la fila del ítem, el dueño lo traería sin querer en cualquier
consulta de su propia lista y se acabaría la sorpresa. Separado, llegar a esa
información obliga a un join explícito, que nadie hace por accidente.

**El modelo original tenía `reserved_by_user` dentro del ítem. Se corrigió a
propósito.**

### Una sola reserva activa, garantizada por la base

`reservations.active_flag` vale `1` mientras la reserva está viva y `NULL`
cuando termina. MariaDB no considera iguales dos `NULL` en un índice único, así
que `reservations_one_active_per_item` sobre `(wishlist_item_id, active_flag)`
permite todo el historial de un ítem con máximo una reserva activa.

Está probado: el segundo intento de reserva activa lo rechaza la base con
`SQLSTATE 23000`. No depende de que la aplicación valide, ni de que dos
personas no hagan clic a la vez.

Para soltar una reserva, `Reservation::release()` pone `active_flag` en `NULL`.

### Un ítem equivale a una unidad

Por eso `wishlist_items` **no** tiene índice único sobre
`(wishlist_id, product_id)`: repetir el mismo producto es la forma de pedir
tres tazas. No agregues ese índice.

### Catálogo con productos privados

Todo producto vive en `products`. `is_public = true` es el catálogo curado y
buscable; `is_public = false` es lo que un usuario escribió a mano, visible
solo para él. Un solo modelo, sin campos duplicados. Scope: `Product::visibleTo($user)`.

### Los tests corren contra MariaDB, no SQLite

El esquema usa `FULLTEXT` y `FIELD()`, que SQLite no soporta. `phpunit.xml`
apunta a la base `whishlist_db_test`, que se crea sola al inicializar el
volumen (`docker/mysql/init/`). Si el volumen ya existía: `make test-db`.

**No cambies los tests a SQLite.** Probar contra un motor distinto del que usas
en producción da seguridad falsa.

### `db` y `redis` solo en localhost

En `docker-compose.yml` llevan `127.0.0.1:` delante del puerto. Sin ese
prefijo Docker publica en `0.0.0.0` y quedan alcanzables desde toda la red
local — y **ufw no lo impide**, porque el tráfico de contenedores pasa por
`FORWARD` y no por `INPUT`. El `webserver` sí queda abierto, a propósito, para
poder probar desde el celular en la misma wifi.

---

## 4. Convenciones del proyecto

Se siguen las de `ideauno-evaluacion360-backend-laravel`, que es el proyecto de
referencia.

**Commits:** mensaje de **una sola línea**, conciso, en español. **Sin trailer
`Co-Authored-By`.** Ejemplo: `Agrega el modelo de datos de wishlists con
migraciones y seeders`.

**Enums:** enum puro (no backed), con dos métodos de texto que **no** hay que
confundir:

- `label()` es el valor que se guarda en la base: minúscula, sin tildes,
  snake_case. Cambiarlo invalida las filas ya guardadas.
- `title()` es lo que se muestra en pantalla: con mayúscula inicial y tildes.

Vinieron separados después de que la interfaz mostrara «alta» y «por_enlace» en
las etiquetas: se estaba usando el valor de la base como texto de la interfaz.
En las vistas nunca va `label()` salvo dentro de un `value=""`.

```php
enum ReservationStatus
{
    case ACTIVE;
    public function label(): string { return match($this) { self::ACTIVE => 'activa' }; }
    public function title(): string { return match($this) { self::ACTIVE => 'Activa' }; }
}
```

Hay además un enum que no se guarda en ninguna columna, `GiftState`, y que no
debe guardarse: describe cómo ve un regalo **quien pregunta**, y el mismo ítem
es `RESERVED_BY_ME` para uno y `RESERVED` para el resto. Se deduce con
`GiftState::forViewer($item)`.

**Migraciones:** clase anónima, `foreignId()->constrained()->cascadeOnDelete()`,
defaults tomados del enum (`->default(ItemPriority::MEDIUM->label())`), índices
compuestos declarados explícitamente. Comentarios en español explicando el
*porqué* cuando la decisión no sea obvia.

**Vistas compartidas:** componente anónimo (`resources/views/components/`)
cuando hace falta **slot** o props con valor por defecto —hoy `<x-avatar>` y
`<x-producto-modal>`—; `@include` cuando es un trozo de marcado que solo lee las
variables que ya hay alrededor. No hay más criterio que ese.

**Modelos:** `protected $fillable` (no los atributos `#[Fillable]` de Laravel
13, salvo en `User` que viene así del esqueleto). Relaciones con tipo de
retorno. Scopes reutilizables en vez de repetir `where` por todos lados.

**Estructura de `app/`:** `Enums/`, `Models/`, `Models/Scopes/`, `Services/`,
`Traits/`, `Helpers/`, `Http/Requests/`, `Http/Resources/`. Así está en
evaluacion360.

**Seeders:** separados por naturaleza. Datos de referencia (categorías, tags,
catálogo, admin) corren en cualquier entorno; los de demo solo en `local` y
`testing`, controlado en `DatabaseSeeder`. Todos idempotentes con
`updateOrCreate`.

**Idioma:** nombres de tablas, columnas y código en inglés; comentarios,
`label()` de enums y mensajes al usuario en español.

---

## 5. Lo que sigue

La aplicación funciona. Lo que sigue, en orden de importancia:

0. **Retirar la web Blade.** La app Angular ya tiene todas las pantallas. Lo
   que queda: decidir cómo se sirve la app en producción (desde el mismo
   dominio que la API, con `/s/` y las demás rutas llevando a la app), borrar
   las vistas, rutas web y controladores web, y mover a la API las pruebas
   que hoy recorren la web (como `AuditProbeTest` y `AuditFlowTest`) para no
   perder lo que fijan.

1. **Los tests que faltaban: hechos.** Los cinco que estaban en esta lista ya
   están escritos y verificados por mutación —`AvatarStorageTest`,
   `ReservationFlowTest`, `ProductLikeTest` y `UserSuggestTest`—. Lo que sigue
   **sin red**, si se quiere seguir por acá: los formularios de crear y editar
   listas y regalos, el reparto de accesos desde «Quién la ve», y el registro.
   Ninguno de esos es una regla que se caiga en silencio, que es por lo que van
   después y no antes.
2. **Achicar las fotos al subirlas: hecho.** `ShrinkStoredImage` reescribe la
   imagen sobre su propio archivo —avatares a 320 px de lado, fotos de regalo
   a 800— desde la cola, y el servicio `queue` del compose es el worker que la
   ejecuta. Medido de punta a punta: una foto de 4000×3000 y 4,13 MB queda en
   800×600 y 113 KB, en 195 ms. Lo que **no** hace y podría: convertir a webp
   —ahorraría otro tanto, pero cambia la extensión y con ella la ruta ya
   publicada en el HTML— ni guardar varios tamaños.
3. ~~Borrar `resources/views/welcome.blade.php`.~~ Hecho: estaba huérfana.
4. **Notificaciones: hechas, dentro de la app.** Campana en la barra, tabla
   `notifications` y **siete** avisos, todos encolados y procesados por el worker:

   | Aviso | A quién | Cuándo |
   |-------|---------|--------|
   | `AccessRequested` | al dueño | alguien le pide una lista privada |
   | `AccessAnswered` | a quien pidió | el dueño aprueba o niega |
   | `WishlistShared` | al invitado | el dueño le da una lista sin pedirla |
   | `FollowReceived` | al seguido | alguien lo sigue o quiere seguirlo |
   | `FollowAccepted` | al seguidor | le aceptaron la solicitud |
   | `ReservationExpiring` | a quien reservó | le quedan 3 días |
   | `ReservationReleased` | a quien reservó | perdió el acceso y su reserva se soltó |

   **Lo que no se avisa, a propósito:** revocar un acceso y rechazar un
   seguimiento. Anunciar que le quitaste algo no arregla nada y sí incomoda. El
   aviso de un rechazo de lista tampoco nombra la lista: decirlo sería contar
   algo de una lista que la persona sigue sin poder ver.

   **Cuidado al agregar el séptimo:** los avisos se disparan desde los
   controladores, y hay dos juegos —web y API— para las mismas acciones.
   Agregarlo en uno y olvidarlo en el otro no rompe nada visible. Por eso cada
   aviso tiene su test **por los dos caminos** en `NotificationEventsTest`.

   **No hay correo**: `MAIL_MAILER=log`. Es lo que queda por decidir, y el aviso
   de reserva por vencer solo sirve de verdad si alcanza a quien no está mirando
   la app.
5. **API: hecha, v1 y con CRUD completo.** Vive en `routes/api.php` bajo
   `/api/v1`, con Sanctum por token —sin `statefulApi()`, a propósito: un solo
   camino de autenticación— y controladores en `app/Http/Controllers/Api/V1`.
   Reutiliza las policies y los servicios de la web, así que las reglas no
   están escritas dos veces.

   **Lo que hay que saber antes de tocarla:** la protección de la sorpresa vive
   en `WishlistItemResource`, y está planteada al revés a propósito —esconde
   salvo que pueda demostrar que quien mira no es el dueño—. Escrita de la otra
   forma ya tuvo un agujero: sin usuario autenticado, un anónimo «no era el
   dueño» y la reserva salía. Lo pilló un test. Al dueño no le llega ni el
   booleano `is_reserved`; a quien mira le llega el booleano y nunca el
   `user_id` ni el id de la reserva.

   **La foto de perfil ya se cambia por API:** `PUT me/avatar` la reemplaza y
   `DELETE me/avatar` la quita, ambas contra el mismo `AvatarService` de la web,
   así que borrar la anterior y encolar el achicado no están escritos dos veces.

   Va en su propio endpoint y no dentro de `PATCH me` por dos razones, y
   **ninguna es técnica**: un binario no cabe en un documento json, y quitar la
   foto hay que poder decirlo —en un PATCH, «no mando el campo» y «bórralo» se
   confunden, porque todos sus campos son `sometimes`—. La razón que parecía
   obligar a esto era otra y resultó falsa: que PHP no desarma multipart fuera
   de POST. Ver la trampa del PHP 8.4 en la sección 8.

   **Documentada: hecho.** `docs/openapi.yaml`, OpenAPI 3.1, las 41 operaciones
   —41 y no 40 porque `PUT|PATCH /wishlists/{id}` es una ruta de Laravel pero
   dos operaciones para OpenAPI—. Se lee con `make api-docs`, que levanta un
   Swagger UI en el 8081.

   **Y se comprueba sola:** `make api-docs-check` compara el spec con
   `route:list` y falla si sobra o falta una ruta. La documentación de una API
   se pudre en silencio —alguien agrega una ruta, no toca el spec, y el archivo
   sigue pareciendo correcto—; esto lo pilla. Está verificado por mutación:
   borrando un endpoint del spec, el comprobador lo nombra y sale con error.

   Lo que el comprobador **no** puede ver es que cambie la *forma* de una
   respuesta: si alguien agrega un campo a un `Resource`, el spec se queda
   corto y nadie se entera. Eso sigue dependiendo de que quien lo toque lo
   anote.

   Lo más importante del spec no son las rutas sino la descripción de
   `WishlistItem`, que documenta las **dos formas** con que sale un regalo
   según quién pregunte, con la advertencia de que la ausencia de
   `is_reserved` significa «estás mirando tu propia lista» y no «está libre».
   Está comprobado contra el servidor real, no solo escrito: el mismo
   `GET /wishlists/{id}` devuelve 7 claves por ítem a la dueña y 9 a quien mira.

   **Falta:** el POST del catálogo. Este último
   no lo bloquea la moderación —eso se resolvió: se publica al instante—, sino
   una pregunta que sigue abierta: hoy **no existe forma de publicar una ficha
   sin querer el regalo**. Se publica marcando `share_with_catalog` al escribir
   un regalo propio, en la web y en la API. Un `POST /products` suelto sería una
   capacidad que la web no tiene, y hay que decidir si se quiere antes de
   escribirla.

---

## 6. Decisiones pendientes

**Resuelto:** cómo se encuentra a alguien y cómo se le da una lista privada.
Se busca por arroba, se le sigue, y el dueño reparte lista por lista desde
«Quién la ve». Lo que queda de ese hilo:

**Sigue sin haber forma de pedir una lista privada que no sabes que existe.**
El dueño puede *dártela* sin que la pidas, y ese es el camino previsto. Pero si
sospechas que @ana tiene una lista de cumpleaños y quieres pedírsela, no
puedes: la solicitud se guarda por lista y para crearla hace falta un
`wishlist_id` que no conoces. Mostrarlo en el perfil revelaría que la tiene, y
se decidió no hacerlo.

**Reservas fuera de alcance: resuelto.** Se sueltan. El comando
`reservations:release-unreachable` corre cada hora, y a quien la tenía se le
avisa con `ReservationReleased` —soltarla en silencio sería peor que dejarla:
iría a comprar un regalo que ya no tiene tomado—. Al dueño no le llega nada,
como siempre.

**Por qué barre en vez de engancharse a cada acción.** El acceso se pierde por
diez caminos —dejar de seguir, que te echen, rechazar un seguimiento, revocar un
acceso, cada uno por web y por API— y por dos más que **no tocan ninguna fila**
de seguimiento ni de acceso: que el dueño vuelva privada una lista pública, o
que cierre su perfil. Enganchar diez sitios es cómo se olvida el once. El
barrido le pregunta a la misma policy que decide si la lista se abre, así que la
regla sigue viviendo en un solo lugar.

Se paga con hasta una hora de retraso, despreciable al lado de los 14 días que
duraba antes. Si alguna vez hace falta que sea instantáneo, el barrido ya es una
sola llamada a `ReservationService::releaseUnreachable()` y basta con invocarla
también desde donde se quita el acceso.

**Y ahora se puede hacer sin romper nada, que antes no.** El barrido preguntaba
`can('view', ...)` en nombre de otra persona, y esa pregunta mira la sesión de
quien la hace: desde consola no hay sesión y daba igual, pero llamada desde una
petición habría salvado del barrido las reservas de cualquiera sobre una lista
que quien pulsó el botón tuviera abierta por enlace. Hoy pregunta
`viewDurably()`, que no mira la sesión. Está fijado en
`ReservationSweepHardeningTest`.

**Si algún día el frontend se rehace en Angular (o cualquier SPA).** Se planteó
y conviene dejar anotado lo que se vio, porque no es obvio.

Lo bueno: **la protección de la sorpresa sobrevive intacta**. Vive en los
`Resource`, del lado del servidor, decidiendo qué campos existen según quién
pregunta. Si estuviera resuelta en las vistas Blade —un `@if` que oculta la
reserva— migrar obligaría a reescribirla, y ahí es exactamente donde se filtra
sin que nadie lo note. Las policies y los services tampoco se pueden saltar
desde el navegador. El trabajo duro está en el sitio correcto.

Lo que **bloquea**, y son tres cosas concretas:

1. **No se puede registrar a nadie por API.** `POST /register` existe solo en la
   web. Un cliente Angular no podría dar de alta usuarios.
2. **El enlace secreto no funciona sin sesión.** `unlockByLink()` anota la lista
   en `session()`, y la API es solo token. No es agregar una ruta: hay que
   decidir cómo se sustituye ese mecanismo.
3. **Habría que replantear la autenticación.** Hoy es solo token, a propósito
   —«un solo camino»—. Para un SPA en el navegador eso tiene un costo: un token
   en `localStorage` lo lee cualquier XSS. Sanctum tiene el modo cookie/sesión
   pensado justo para eso, pero activarlo deshace esa decisión y trae CSRF y
   CORS detrás. **Es la decisión más seria de esa migración, y va antes de
   escribir la primera línea de Angular, no después.**

**Decidido el 2026-11-24 y en marcha** (ver «La app Angular» en la sección 2):
el punto 3 se resolvió con el token, como tracker-gastos, aceptando el riesgo de
que un script inyectado en la página lo lea; al empaquetar con Capacitor conviene
moverlo al almacenamiento seguro del teléfono. Los puntos 1 y 2 también están
resueltos: `POST /users` para registrarse, y `POST /shared/{token}`, que anota
el acceso por enlace en vez de la sesión (ver «Quién ve la lista de quién»).

Lo único que la API sigue sin poder hacer —pedir una lista privada que no sabes
que existe, a propósito— está anotado también dentro de `docs/openapi.yaml`,
para que quien lea el contrato lo vea sin tener que abrir este archivo.

**Visibilidad del catálogo: resuelto.** Los usuarios **sí** pueden proponer
productos, y se publican **al instante, sin moderación**. Se pide con la casilla
«Compartir esta ficha con el catálogo» al escribir un regalo a mano
(`share_with_catalog`, también en la API).

Se decidió así a sabiendas de la contrapartida: el catálogo ya tenía fichas
repetidas y esto las va a multiplicar, y no hay quien limpie. La marcha atrás
existe y es lo único que hay contra una ficha publicada por error: su autor la
retira con `DELETE /products/{id}/publication` (o el botón «Retirar del
catálogo» en el buscador). Retirarla no la borra —las listas de quienes ya la
agregaron siguen intactas— pero sí se lleva los votos que juntó.

Lo que **no** cambia: compartir la ficha no cuenta que tú quieras el regalo. La
lista y el deseo siguen siendo privados, y hay un test que lo fija.

Si el catálogo se ensucia, lo siguiente sería moderación: un estado pendiente en
`products`, una pantalla de revisión, y un rol de admin —que hoy no existe: el
usuario admin es uno normal creado por seeder—.

---

## 7. Comandos

`make help` los lista todos.

| Comando           | Qué hace                                              |
|-------------------|-------------------------------------------------------|
| `make setup`      | instalación completa desde cero                       |
| `make up` / `down`| levantar / bajar contenedores                         |
| `make sh`         | shell dentro del contenedor php                       |
| `make artisan …`  | `make artisan migrate:status`                         |
| `make composer …` | `make composer require laravel/sanctum`               |
| `make fresh`      | borrar tablas, migrar y sembrar de nuevo              |
| `make storage`    | enlaza `public/storage` (las fotos que suben)         |
| `make test`       | tests contra MariaDB                                  |
| `make test-web`   | tests de la app Angular (Vitest)                      |
| `make logs-web`   | errores de compilación de la app Angular              |
| `make hooks`      | activar los hooks de git en un clon anterior          |
| `make db`         | cliente mariadb contra la base                        |
| `make queue-logs` | qué está procesando el worker, en vivo                |
| `make queue-restart` | reiniciar el worker (obligatorio tras cambiar un job) |
| `make queue-failed` | los jobs que fallaron sus tres intentos             |
| `make xdebug-on`  | activar Xdebug (se apaga al reconstruir la imagen)    |
| `make destroy`    | borrar contenedores **y la base** (pregunta antes)    |

Con flags, entrecomilla: `make artisan "make:model Gift -m"`.

---

## 8. Cosas con las que tropezar

**Tu UID no es 1000.** El Makefile exporta `id -u` / `id -g` solo, así que
`make` funciona igual. Pero si levantas con `docker compose` a mano, usa
`UID=$(id -u) GID=$(id -g) docker compose up -d --build`, o los archivos que
cree el contenedor quedarán de otro dueño.

**`UID` no va en el `.env`.** Bash la trata como variable de solo lectura y
sourcear el archivo tira un warning. El Makefile la exporta.

**Puertos ocupados.** Ajusta `HTTP_PORT`, `DB_PORT`, `REDIS_PORT`, `VITE_PORT`
en `.env` y `make up`. Por defecto: 8080, 3309, 6380, 5174.

**Xdebug se apaga al reconstruir la imagen.** `make xdebug-on` modifica el
`.ini` dentro del contenedor, no en la imagen. Tras un `make rebuild` hay que
volver a activarlo.

**El test de búsqueda no puede correr dentro de una transacción.** InnoDB
actualiza el índice `FULLTEXT` recién al confirmar, así que con
`RefreshDatabase` —que envuelve cada test en una transacción— `MATCH ... AGAINST`
no encuentra nada de lo que el propio test acaba de insertar. Por eso
`ProductSearchTest` usa `DatabaseTruncation`. Está comprobado: con
`RefreshDatabase` sus tres tests fallan.

**`make test` falla con `TLS/SSL error: certificate is not yet valid`.** No es
el código: es el reloj. MariaDB genera un certificado efímero al arrancar, y si
después el reloj del equipo se atrasa —suspender la máquina, una corrección de
NTP— ese certificado queda fechado en el futuro y el cliente lo rechaza.
Se arregla con `docker compose restart db`. Pista para reconocerlo:
`docker compose ps` muestra todos los contenedores «Up Less than a second»
aunque lleven días arriba.

**Las fotos no se ven y el enlace `public/storage` parece roto.** Desde el host
lo está: apunta a `/var/www/storage/app/public`, que es la ruta *dentro* del
contenedor. Es lo correcto —nginx sirve desde ahí— y por eso `public/storage`
está en `.gitignore` y lo crea `make storage`, que ya corre dentro de
`make setup`. Si las fotos dan 404 en un clon nuevo, es que faltó ese paso.

**Lo programado y lo encolado necesitan cada uno su contenedor.** El servicio
`scheduler` corre `schedule:work`; sin él, `routes/console.php` queda escrito
pero no se ejecuta nunca —hoy son tres comandos: liberar reservas vencidas y
soltar las que quedaron fuera de alcance, cada hora, y avisar de las que están
por vencer a las 10:00—. Ya pasó una vez con las reservas vencidas. El
servicio `queue` corre `queue:work` y es lo mismo para los jobs: sin él se
apilan en redis en silencio.

**El borrado es suave, así que la base no cascadea nada.** `Wishlist`,
`WishlistItem` y `Product` usan `SoftDeletes`. Las migraciones declaran
`cascadeOnDelete`, pero eso solo se dispara en un borrado de verdad: al borrar
suave la fila sigue ahí y los hijos quedan huérfanos. Costó un 500 permanente
en «Voy a regalar» —la reserva sobrevivía al regalo borrado y la vista hacía
`$item->product` sobre un nulo—. Hoy lo resuelven los hooks `deleting` de los
dos modelos. **Si agregas otra relación colgando de estos, revisa que el hook
la contemple: la base de datos no te va a avisar.**

**Un job encolado guarda una referencia al modelo, no el modelo.** Lo vuelve a
leer al ejecutarse, así que entre encolar y ejecutar cabe que alguien deshaga lo
que se iba a anunciar —dejar de seguir, borrar la lista, soltar la reserva—. Sin
`$deleteWhenMissingModels = true` el job muere **dentro del worker**, donde el
fallo no lo ve nadie. Todas las notificaciones lo declaran. Si escribes un job
nuevo que reciba un modelo, decide qué pasa si ese modelo ya no está.

**Un `use` que se va al refactorizar no lo pilla ningún test de lógica.** Al
extraer `UserProductCreator` se fue el import de `Product` del controlador web y
el formulario de agregar regalo empezó a devolver 500, con la suite en verde:
ningún test abría esa página. Por eso existe
`AuditProbeTest::test_every_screen_actually_renders`, que pide las trece
pantallas y comprueba que responden 200. Si agregas una pantalla, agrégala ahí.

**Recrear el contenedor `app` deja a nginx dando 502.** El upstream le queda
apuntando al contenedor viejo. Se arregla con `docker compose restart
webserver`. Pasa después de cualquier `docker compose up -d --build app`.

**Multipart fuera de POST funciona, pero solo desde PHP 8.4.** `PUT me/avatar`
recibe un archivo porque `Request::createFromGlobals()` de Symfony llama a
`request_parse_body()`, que existe desde PHP 8.4 y desarma el cuerpo sea cual
sea el verbo. En PHP crudo la historia es la de siempre: comprobado con una
sonda, en un PATCH o un PUT `$_POST` y `$_FILES` llegan **vacíos** y el cuerpo
se queda entero en `php://input`. Así que bajar la versión de PHP rompe ese
endpoint —devolvería 422 «el campo foto de perfil es obligatorio»— y **la suite
no se entera**: el cliente de pruebas de Laravel arma la petición por dentro sin
pasar por ese parser, así que `ApiAvatarTest` seguiría verde. Si alguna vez hay
que soportar PHP 8.3, el endpoint vuelve a POST. Lo mismo vale para cualquier
endpoint nuevo que reciba archivos en un verbo que no sea POST: **verifícalo por
HTTP, no solo con `artisan test`.**

**El worker se queda con el código viejo.** `queue:work` carga la aplicación
una vez y la mantiene en memoria, así que después de cambiar un job hay que
hacer `make queue-restart`. El síntoma es desconcertante: el test pasa, el
código está bien, y el worker sigue haciendo lo de antes. Si una foto quedó
sin achicar, `make queue-failed` dice si el job murió y por qué.

Hay una variante peor: el worker **vivo pero sin consumir**. `docker compose ps`
lo muestra «Up», no hay jobs fallidos, y sin embargo la cola crece. Para verla
hay que mirar la cola de verdad, y la clave lleva prefijo:
`docker compose exec redis redis-cli LLEN 'whishlist-database-queues:default'`
—un `LLEN queues:default` a secas devuelve 0 y parece que todo está bien—. Se
arregla igual, con `make queue-restart`.

**Hay dos `.env`.** El de la raíz lo lee docker compose; el de `laravel/` lo
lee Laravel. `make env` sincroniza las credenciales de BD del primero al
segundo, así que edita solo el de la raíz.

**El `.env` real nunca se sube.** Lo que está en GitHub son los `.env.example`
con credenciales de juguete.

**Una foto que existía deja de verse tras clonar.** No está rota la aplicación:
`storage/app/public/` no viaja en git, así que la fila apunta a un archivo que
en esa máquina no existe. Los productos caen en su placeholder y los perfiles
en sus iniciales. Es lo esperable; ver «Qué NO viaja con el repositorio».

**`DatabaseTruncation` limpia al entrar, no al salir.** `ProductSearchTest` es
el único test que lo usa —el índice FULLTEXT obliga a confirmar, así que no
puede correr dentro de una transacción—, y por eso lo que crea su **último**
test queda commiteado. Los demás usan `RefreshDatabase`, que abre una
transacción sobre lo que haya: no limpian, heredan. Se manifestaba una vez cada
tantas corridas y en otro archivo: `UserSuggestTest` comprueba que buscar «ana»
no encuentre a nadie, y `UserFactory` arma el usuario desde un nombre de pila al
azar, así que «Ana» sale `ana_12345`. Cuando a `ProductSearchTest` le tocaba una
Ana, fallaba un test que nadie había tocado. Hoy lo cierra un `tearDown()` que
vuelve a truncar. **Si escribes otro test que no pueda usar `RefreshDatabase`,
tiene que limpiar lo suyo al salir.**

**`view()` de la policy mira la sesión; para decidir por otro, `viewDurably()`.**
`WishlistPolicy::view()` mezcla dos cosas que solo coinciden dentro de una
petición: lo que esa persona tiene concedido, y lo que **esta sesión** abrió con
el enlace. Preguntarla en nombre de un tercero —como hace el barrido de reservas
fuera de alcance— arrastra la sesión de quien pregunta, y una lista que yo abrí
con el enlace parece alcanzable para todo el mundo. En consola no hay sesión y
no se nota; desde una petición, sí. **Cualquier código que decida por otra
persona tiene que preguntar `viewDurably()`.** No pierde a nadie: entrar por el
enlace deja anotado un acceso de origen `enlace`, que es un hecho guardado.

**`with()` seguido de `cursor()` no carga nada.** `cursor()` ignora el eager
loading, así que el `with()` queda de adorno y cada relación de cada fila vuelve
a la base. En el barrido de reservas eran seis consultas por reserva, en un
comando que corre cada hora. Lo que sí respeta el `with()` es `lazy()`, que
además va por lotes. Si escribes un recorrido largo, usa `lazy()`.

**Un `whereHas` en un barrido de limpieza descarta justo lo que hay que
limpiar.** El barrido pedía que la lista del regalo existiera, así que una
reserva colgando de una lista borrada quedaba viva bloqueando el ítem, y ninguna
pasada volvía a mirarla. Los hooks de borrado las sueltan, pero solo si el
borrado pasa por el modelo: un update masivo o SQL a mano no. Ya hizo falta una
migración de una vez (`release_orphaned_reservations`) para limpiar las que
había. En un barrido, carga con `withTrashed()` y **suéltalas**, no las filtres.

**`.campo label` le gana a cualquier clase de un solo nombre.** Es (0,1,1)
contra (0,1,0), así que un `<label class="loquesea">` dentro de un `.campo`
hereda `display: block` y `font-weight: 600` pase lo que pase el orden del
archivo. Las tarjetas de opción —los radios de «Quién puede verla», la casilla
de compartir la ficha— **nunca llegaron a ser flex** por esto: el redondel se
iba a su propia línea y la descripción salía en negrita del mismo gris que el
título. Y no se veía igual en todas partes: el «No cerrar sesión» del login está
fuera de un `.campo` y por eso sí se veía bien. Hoy va como `label.opcion`, que
empata en especificidad y gana por ir después. **Si escribes una clase para un
elemento que también tiene una regla por tipo dentro de un contenedor, cuenta la
especificidad antes de confiar en el orden.**

**Chrome headless miente por debajo de 500px de ancho.** Si vas a verificar
diseño de celular con capturas: `--window-size=390,900` no rinde a 390, deja el
viewport en 500 y **recorta** la imagen, que se ve igual que un desbordamiento
horizontal. Ya llevó una vez a «arreglar» un bug inexistente. La forma correcta
es meter la página en un `<iframe>` del ancho real dentro de una ventana más
grande, y comparar `clientWidth` con `scrollWidth`.
