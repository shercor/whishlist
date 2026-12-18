# Continuar en otro equipo

Estado del proyecto al **4 de diciembre de 2026** y qué hacer para retomarlo en
otra máquina o en una sesión nueva.

`whishlist` es una app Angular + Ionic (`app/`) sobre una API Laravel 13
(`laravel/`), todo dockerizado. Los usuarios arman listas de deseos; otros pueden reservar los regalos sin que el dueño se entere, para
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
curl -o /dev/null -w '%{http_code}\n' http://localhost:4202             # 200: la app
curl -o /dev/null -w '%{http_code}\n' http://localhost:8080/api/v1/me   # 401: la API, sin token
make test                                                               # la API
make test-web                                                           # la app
```

Entra a http://localhost:4202: te lleva a entrar. Puedes crear una cuenta nueva
en `/registro` —pide nombre, arroba, correo y contraseña— o entrar con un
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
eso está automatizado en la suite (`make test`), no solo probado a mano.

**La aplicación ya se usa de punta a punta.** Probado por HTTP contra el
entorno real: registrarse, crear una lista, agregar un regalo escrito a mano,
entrar con otra cuenta, reservarlo, y verlo en «mis reservas» — mientras el
dueño de la lista no ve ni rastro de esa reserva. Registrarse pide nombre,
arroba, correo y contraseña (mínimo 8, repetida); **no hay verificación de
correo**, y al enviar el formulario quedas dentro.

Lo que trae la capa de aplicación:

| Pieza                          | Qué resuelve                                       |
|--------------------------------|----------------------------------------------------|
| `WishlistPolicy`               | los caminos para abrir una lista (ver «Quién ve la lista de quién») |
| `Follow` + `FollowController`  | seguir gente; el perfil privado aprueba, el público acepta solo |
| `Group` + `GroupService`       | grupos: quienes comparten uno ven sus listas públicas; invitar, entrar, salir y administrar |
| `SecretSanta` + `SecretSantaService` | el amigo secreto de un grupo: quién participa, el sorteo en una sola ronda y a quién le toca regalar cuando alguien sale |
| `RemindSecretSantas`           | comando programado cada día a las 10:00: recuerda el amigo secreto desde tres días antes, una vez |
| `AccessSource`                 | por dónde entró cada quien, que es lo que decide cuánto dura su acceso |
| `ReservationPolicy`            | la regla que la base no puede: el dueño jamás reserva en su propia lista |
| `GiftPolicy`                   | solo el dueño edita, elimina o marca recibido su regalo |
| `ReservationService`           | traduce el choque de dos reservas simultáneas a un mensaje |
| `ReleaseExpiredReservations`   | comando programado cada hora en `routes/console.php` |
| `Product::scopeSearchPrefix()` | buscador del catálogo: «pelu» encuentra «Peluche»  |
| `Product::scopeBestFirst()`    | entre fichas repetidas del mismo producto, primero la más votada |
| `AppPath`                      | las rutas de la app que guardan los avisos (`/regalar/5`) |
| `ProductPolicy`                | solo se vota el catálogo público                   |

### La app Angular

El 2026-11-24 se decidió reemplazar las vistas Blade por una app **Angular 22 +
Ionic 9 + Tailwind 4** en `app/`, para tener también la app de teléfono
(Capacitor). Es la misma base que `../tracker-gastos/app`, copiada y adaptada.

- **Habla solo con la API v1**, con el token de Sanctum guardado en el
  navegador (`whishlist.token` en localStorage), igual que tracker-gastos.
- **La web Blade se retiró el 2026-12-03.** Laravel es solo la API: no hay
  vistas, sesiones ni `routes/web.php`, y todo lo que responde es json. Los
  avisos guardan la ruta de la app que abren (`App\Support\AppPath`).
- **Falta decidir cómo se sirve la app en producción** (desde el mismo dominio
  que la API o desde otro). Sus rutas, como `/s/{token}`, tienen que llegar al
  `index.html` de la app.
- **Diseño propio**: partió del de tracker-gastos (fondo gris, tarjetas,
  controles de 40 px) y ya tiene identidad: el ámbar de los regalos como color
  principal, vidrio en modo oscuro sobre el fondo de regalos, la barrita
  encendida, fotos completas con fondo borroso y modo claro u oscuro elegible.
  Las reglas están en la skill `.claude/skills/diseno-wishlist/SKILL.md`, y los
  estilos en `app/src/tailwind.css` y `app/src/animations.css`.

**Las pantallas:** entrar con correo y contraseña (`/login`), «Mis regalos»
(`/regalos`, con dos pestañas: Regalos, todos los tuyos con las listas en que
está cada uno, y Listas; `/listas` lleva a la segunda), «Agregar un regalo»
del catálogo o escrito a mano con foto, eligiendo en qué listas va
(`/regalos/nuevo`), «Nueva lista» (`/listas/nueva`), el detalle de una lista
propia con su enlace para compartir y sus regalos (`/listas/:id`), editar y
eliminar una lista (`/listas/:id/editar`) y agregarle un regalo
(`/listas/:id/regalos/nuevo`: la misma pantalla, con esa lista marcada y una
pestaña más para sumar los que ya tienes). Tocar un regalo propio abre una hoja
para elegir sus listas, cambiarle el alias, las notas y la prioridad, marcarlo
recibido, sacarlo de la lista que se mira o eliminarlo. Y las de quien regala: «Descubrir»
(`/descubrir`: arriba las listas de quienes sigues, todas las que puedes abrir, y
las públicas de quienes están en tus grupos; debajo, las públicas del resto), buscar personas (`/personas`), el perfil de alguien con
seguir, pedir seguirlo o dejar de seguir (`/u/:username`), la lista de otra
persona para reservar o soltar un regalo (`/regalar/:id`, la misma pantalla
que `/listas/:id` con otra ruta para que el menú no marque «Mis regalos») y
«Voy a regalar» (`/reservas`, con arriba a quién te tocó en un amigo secreto). Y las de la gente y los accesos: «Amigos»
(`/amigos`, antes «Mi gente» en `/mi-gente`: a quién sigues y quién te sigue, y
el botón «Buscar amigos», que se abre también con `/amigos?ver=buscar`), los
grupos (la pestaña Grupos de Amigos, `/amigos?ver=grupos`; crear uno en
`/grupos/nuevo`; sus listas y su gente en `/grupos/:id`; y, para quien
administra, `/grupos/:id/invitar` y `/grupos/:id/editar`), su amigo secreto (una
tarjeta destacada arriba de las pestañas del grupo; cada uno en
`/grupos/:id/amigo-secreto/:santa`, con a quién le regalas tapado hasta tocar el
regalo, y para quien administra, `.../amigo-secreto/nuevo` y
`.../amigo-secreto/:santa/editar`), el enlace para unirse
a uno (`/g/:token`), «Notificaciones» (`/avisos`, una sola pantalla con dos pestañas:
Avisos, lo que pasó, y Solicitudes, quién quiere seguirte, quién te pidió una lista,
quién te invitó a un grupo o a un amigo secreto y lo que pediste tú; `/solicitudes` lleva a esa pestaña), «Quién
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
El enlace para compartir que muestra la app sale de `environment.shareUrl`.

**Modo claro y oscuro:** un botón —en el menú, y suelto en la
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

**Menú de administrador** (botón abajo a la izquierda, `features/admin/admin-menu.ts`):
solo aparece mientras se desarrolla (`isDevMode()`), no en el build de
producción. Por ahora sirve para probar otra animación al cambiar de pantalla.
La de la app es «Fundido», la primera de `PAGE_TRANSITIONS` en
`core/transitions/page-transitions.ts`; la que se elija en el menú dura hasta
cerrar la pestaña. Entre las secciones de la barra inferior siempre se desliza,
sin importar la elegida.

«Solicitudes» muestra en «Te pidieron una lista» solo lo que te pidieron: a
quien invitaste o entró con el enlace se lo ve en «Quién la ve».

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
`POST /tokens` (quedas dentro, sin verificar el correo), y
`POST /shared/{token}` abre una lista con su enlace secreto. Pruebas en
`ApiRegistrationTest` y `ApiSharedLinkTest`.

**La app corre en <http://localhost:4202>** (contenedor `web`). `ng serve`
reenvía `/api` y `/storage` a Laravel (`app/proxy.conf.json`), así que basta con
ese puerto.

**Para abrirla en un teléfono:** en VS Code, panel «Puertos», reenviar el 4202,
dejarlo público solo mientras se prueba y abrir en el teléfono la dirección
`https://…devtunnels.ms`. Un equipo que ya tenía el proyecto necesita
`PUBLIC_STORAGE_URL=/storage` en `laravel/.env` para que se vean las fotos.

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
opcional siempre). Cuando no hay, no se deja el hueco ni un icono genérico: la
app muestra sus iniciales (`app-avatar`, en `app/src/app/shared/avatar.ts`).

Ojo con las iniciales: salen de `publicName()`, no de `name`. Si la persona
oculta su nombre, sus iniciales reales tampoco deben asomar; en ese caso salen
del arroba.

`AvatarService` es el único lugar donde se guarda y se borra una foto. Existe
para que el borrado de la anterior no se olvide: repartido entre el registro y
el perfil, es justo lo que se escapa y el disco se llena de fotos que ya nadie
muestra.

El nombre real es privado por defecto (`show_name` nace en `false`) y cada
persona decide en `/perfil` si quiere mostrarlo. La regla operativa:

> **Nunca `$user->name` hacia afuera. Siempre `$user->publicName()`.**

Ese método es el único punto por donde un nombre sale hacia la interfaz, y es
lo que respeta la decisión de cada persona. `handle()` devuelve el arroba
siempre, para cuando se quiere el identificador y no el nombre.

El perfil vive en `/u/{username}` y muestra **exactamente lo que esa persona
puede abrir**: las públicas si el perfil es alcanzable, más las privadas a las
que ya tiene acceso porque la invitaron o porque entró con el enlace. Lo que no
puede abrir no se cuenta ni se insinúa: decir «tiene 2 listas más que no puedes
ver» ya es contar algo de alguien que eligió no contarlo.

`visibleWishlistsFor()` filtra con la **propia policy** en vez de repetir sus
reglas en un `where`. Son varios caminos con matices —el acceso por enlace no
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

Es la regla central del proyecto y tiene cinco piezas que se combinan.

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
marcadas como públicas, hasta que su dueño acepte que lo sigan o compartan un
grupo. Si mostrara las públicas a todos, «perfil privado» no querría decir nada.
Sus listas tampoco le salen en Descubrir a nadie más.

**2. Los seguidores.** Un perfil público acepta al instante; uno privado deja
la solicitud pendiente. Seguir existe para acotar a quién se le puede dar una
lista privada: sin esto, el dueño tendría que elegir entre *todos* los usuarios
de la plataforma.

**3. El acceso a cada lista privada, una por una.** Los permisos son por lista,
no por persona: que alguien te siga no le abre tus tres listas privadas.

**4. Los grupos.** Quienes comparten un grupo ven sus **listas públicas** sin
seguirse, también las de un perfil privado, y les salen arriba en Descubrir. Las
privadas no cambian: siguen pidiendo seguir al dueño y que él las dé. Por eso
nadie entra a un grupo sin aceptarlo: una invitación pendiente no abre nada, en
ninguna dirección.

- **Lo manejan sus administradores**, y todos pueden lo mismo: invitar, sacar
  gente, nombrar a otros, cambiar el nombre y eliminarlo. Quien lo creó parte
  como el único y no tiene más permisos que los que nombró.
- **Un grupo con gente nunca queda sin administrador**: `GroupService` bloquea la
  fila del grupo antes de quitar uno. Si sale la última persona, el grupo se borra.
- **Se entra por invitación** (por usuario, siga o no a quien invita) **o con el
  enlace** `/g/{token}`, que solo ven los administradores. Sacar a un integrante
  cambia el enlace, para que no vuelva a entrar con el que conocía.

**5. El amigo secreto.** Se organiza dentro de un grupo: quien lo administra lo
crea y lo sortea, y a cada integrante se le pregunta si participa. Cada
participante puede elegir una lista suya, también privada, para quien le
regale. Después del sorteo, **solo esa persona** puede abrir esa lista; nadie
más gana nada. A quién le toca a quién sale solo en `me.gives_to` y solo para
quien pregunta: ni la lista de participantes ni quien lo organizó lo saben.

- **El sorteo es una sola ronda** (`SecretSantaService::draw`): se ordenan al
  azar y cada uno le regala al siguiente. Con tres o más, nadie se saca a sí
  mismo ni quedan dos que se regalan entre ellos. Quien no respondió queda fuera.
- **Si alguien sale después del sorteo**, quien le regalaba pasa a regalarle a
  la persona que le tocaba a él, con un aviso. Salir del grupo también saca de
  sus amigos secretos.
- **No hay parejas excluidas** (que dos personas no puedan tocarse): se dejó
  para más adelante.
- La lista elegida **no sale en el perfil ni en Descubrir** de quien regala: se
  llega a ella desde el amigo secreto. Si el dueño la elimina, para el amigo
  secreto pasa a no tener lista (el borrado es suave: la fila no se vacía, pero
  la relación ya no la trae).

La regla está en un solo lugar, `User::profileIsVisibleTo()`, y la usa
`WishlistPolicy`.

Los cinco caminos para abrir una lista, y ninguno más:

| Camino | Requisito | Cuánto dura |
|--------|-----------|-------------|
| Ser el dueño | — | siempre |
| El enlace secreto | conocer el enlace | hasta que el dueño lo quite a mano |
| Invitación o solicitud aprobada | seguir al dueño **ahora** | se cae al dejar de seguir |
| Te tocó en un amigo secreto | que ya se sorteó y el dueño eligió esa lista para quien le regala | hasta que se elimine, salga uno de los dos o el dueño elija otra |
| Lista pública | perfil público, seguir al dueño o compartir un grupo | mientras siga siendo así |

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

**Entrar con el enlace deja una fila** con `source = enlace`: la anota
`POST /shared/{token}` y después la lista se pide como cualquier otra. Esa fila
es también lo que le permite al dueño ver quién entró y echarlo desde «Quién la
ve». La regla vive en `Wishlist::recordLinkAccess()`: no pisa un acceso aprobado
(si te invitaron, sigues invitado), y uno pendiente, rechazado o quitado **pasa
a aprobado**, porque conocer el enlace es el permiso. Para cerrarle la puerta a alguien que tiene el enlace hay que cambiar
el enlace (volver la lista pública y otra vez privada genera uno nuevo).

**No vuelvas a agregar un nivel «por enlace».** Ya existió y se quitó por
redundante; `EnumTest::test_a_wishlist_is_public_or_private_and_nothing_else`
está puesto justamente para que el intento falle y obligue a leer esto.

Los tests que importan y qué vigilan:

| Archivo                            | Qué protege                                        |
|------------------------------------|----------------------------------------------------|
| `ReservationInvariantTest`         | que la base rechace una segunda reserva activa     |
| `SurpriseProtectionTest`           | que el dueño nunca reciba datos de reserva         |
| `GiftTest`                         | disponible/recibido, orden dentro de una lista, unidades, y que borrar una lista no borre sus regalos |
| `Api/ApiGiftsTest`                 | **el regalo en varias listas o en ninguna**: solo listas propias, reservado en una es reservado en todas, sin lista lo ve solo su dueño, y «en todas» llega a las listas nuevas y se pierde al sacarlo de una |
| `ProductVisibilityTest`            | catálogo público vs. producto privado ajeno        |
| `ProductSearchTest`                | búsqueda fulltext acotada a lo visible             |
| `WishlistVisibilityTest`           | las dos visibilidades, token de enlace, acceso aprobado |
| `EnumTest`                         | ida y vuelta de `label()` ↔ caso del enum          |
| `FollowAccessTest`                 | **quién ve la lista de quién**: perfil privado, seguidores, invitación, enlace, que dejar de seguir corte el acceso, y que el perfil liste exactamente lo que se puede abrir |
| `Api/ApiGroupsTest`                | **los grupos**: que la invitación no abra nada hasta aceptarla, que lo privado siga pidiendo seguir, que salir corte el acceso, quién administra y el enlace |
| `Api/ApiSecretSantaTest`           | **el amigo secreto**: que el sorteo no deje a nadie consigo mismo ni en parejas, que nadie vea a quién le tocó a otro, que la lista elegida se abra solo para quien regala, y qué pasa al salir |
| `ReservationFlowTest`              | que el dueño no reserve en su lista, y que perder la carrera sea un 409 y no un 500 |
| `ProductLikeTest`                  | que lo privado no se vote, y que el doble clic no sea un 500 |
| `ShrinkStoredImageTest`            | que la foto subida se achique, conserve formato y ruta, y que subirla lo encole |
| `NotificationTest`                 | **que el dueño nunca sea avisado de una reserva**, que no se avise dos veces, y que nadie abra la notificación de otro |
| `AuditProbeTest`                   | barrido de la API: toda ruta que cambia algo pedida por un extraño, que al dueño no le llegue rastro de una reserva, datos sin sentido y consultas por listado |
| `AuditFlowTest`                    | secuencias: borrar una lista o un regalo reservado, revocar accesos, ciclo del enlace secreto, marcar recibido |
| `Api/ApiSurpriseTest`              | **la sorpresa en json**: que al dueño no le llegue ni el booleano, y que el Resource esconda por su cuenta |
| `Api/ApiAuthTest`                  | tokens: freno de fuerza bruta, 401 sin token, revocar un aparato o todos |
| `Api/ApiAuthorizationTest`         | la API pedida por un extraño **con token válido**, que el `share_token` no llegue a un invitado y que a nadie se lo encuentre por su nombre ni su correo |
| `Api/ApiCrudTest`                  | el ciclo completo y los códigos: 201, 204, 409, 422 |
| `Api/ApiAvatarTest`                | la foto de perfil: que reemplazar borre la anterior, que se encole el achicado, y que editar el perfil no la toque |
| `PublicCatalogTest`                | compartir una ficha con el catálogo y retirarla, y que compartirla no delate tu lista |
| `NotificationEventsTest`           | los avisos que nacen de lo que hace otra persona, lo que no se avisa, y que un aviso cuyo modelo desapareció se descarte en vez de morir en el worker |
| `UnreachableReservationTest`       | que perder el acceso suelte la reserva por los seis caminos, **incluidos los dos que no tocan ninguna fila**, y que el dueño no vea nada |

Verificado por mutación, no solo verde: quitando el índice único caen los
invariantes de la base, y rompiendo a mano el borrado de la foto anterior, la
regla del dueño que no reserva, el filtro de «me gusta», el buscador de
sugerencias y la protección de la sorpresa en las notificaciones, cae
exactamente el test que cada uno dice cuidar.

**No hecho todavía:** correo saliente.

---

## 3. Decisiones de diseño que conviene no deshacer

Están tomadas con criterio y verificadas. Si algo se va a cambiar, que sea a
propósito y no por desconocer el porqué.

### Las reservas viven en su propia tabla

`reservations` está separada de `gifts`. Si el dato de quién reservó estuviera en
la fila del regalo, el dueño lo traería sin querer en cualquier
consulta de su propia lista y se acabaría la sorpresa. Separado, llegar a esa
información obliga a un join explícito, que nadie hace por accidente.

**El modelo original tenía `reserved_by_user` dentro del regalo. Se corrigió a
propósito.**

### El regalo es de la persona, no de la lista

Desde el 2026-12-03 (migración `turn_wishlist_items_into_gifts`). Antes cada
regalo pertenecía a una sola lista y había que escribirlo otra vez para pedirlo en
dos. Ahora `gifts` tiene dueño (`user_id`) y `gift_wishlist` dice en qué listas
está: varias, una o ninguna.

- **Nombre, notas, prioridad y «ya me llegó» son del regalo**, así que son los
  mismos en todas. Lo único propio de cada lista es el lugar que ocupa en ella.
- **La reserva también es del regalo.** Reservado desde una lista, aparece
  reservado en todas. `reservations.wishlist_id` solo recuerda desde cuál se hizo.
- **«En todas mis listas»** (`gifts.in_all_wishlists`, desde el 2026-12-18): el
  regalo está en todas las listas de su dueño y en las que cree después. No es una
  regla aparte de `gift_wishlist`: el regalo tiene su fila en cada lista, y una lista
  nueva se las agrega al crearse (`Wishlist::booted`, menos los que ya llegaron).
  Así reservar, contar y el barrido de reservas no cambian. La marca se pierde al
  sacarlo de una lista o al elegirle listas una por una. En la app es lo que viene
  marcado al agregar desde Mis deseos o el catálogo; desde una lista, viene solo esa.
  Al crear una lista se abre Agregar regalo en la pestaña Mis deseos, con los que
  están en todas ya puestos, y sacar uno de ellos pregunta antes.
- **Las listas son lo único que lo abre a los demás.** Uno sin lista lo ve solo su
  dueño, aunque su perfil sea abierto. Y a quien mira una lista nunca se le dice en
  qué otras está: pueden ser privadas.
- **Reservar pide el regalo y la lista.** El permiso sale de la lista que se mira, y
  el regalo tiene que estar en ella. Sin esa comprobación se podría reservar, con
  una lista pública cualquiera, un regalo que solo está en una privada.
- **Borrar una lista no borra sus regalos**, y sacar un regalo de una lista no es
  eliminarlo.
- **Las reservas que quedan sin ninguna lista visible las suelta el barrido de cada
  hora**, con aviso, y no la acción del dueño. Da tiempo a corregirse: sacar el
  regalo de una lista y ponerlo en otra que esa persona ve no le quita nada a nadie.

### Una sola reserva activa, garantizada por la base

`reservations.active_flag` vale `1` mientras la reserva está viva y `NULL`
cuando termina. MariaDB no considera iguales dos `NULL` en un índice único, así
que `reservations_one_active_per_gift` sobre `(gift_id, active_flag)`
permite todo el historial de un regalo con máximo una reserva activa.

Está probado: el segundo intento de reserva activa lo rechaza la base con
`SQLSTATE 23000`. No depende de que la aplicación valide, ni de que dos
personas no hagan clic a la vez.

Para soltar una reserva, `Reservation::release()` pone `active_flag` en `NULL`.

### Un regalo equivale a una unidad

Por eso `gifts` **no** tiene índice único sobre
`(user_id, product_id)`: repetir el mismo producto es la forma de pedir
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

**Enums:** enum puro (no backed). `label()` es el valor que se guarda en la base
y que sale en la API: minúscula, sin tildes, snake_case. Cambiarlo invalida las
filas ya guardadas. Cómo se escribe de cara a la persona («Alta», «Pública») lo
decide la app.

```php
enum ReservationStatus
{
    case ACTIVE;
    public function label(): string { return match($this) { self::ACTIVE => 'activa' }; }
}
```

**Migraciones:** clase anónima, `foreignId()->constrained()->cascadeOnDelete()`,
defaults tomados del enum (`->default(ItemPriority::MEDIUM->label())`), índices
compuestos declarados explícitamente. Comentarios en español explicando el
*porqué* cuando la decisión no sea obvia.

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

### Para retomar (9 de diciembre de 2026)

Lo último fue el **amigo secreto**, dentro de los grupos (ver «Quién ve la lista
de quién», pieza 5). Trae una migración que solo agrega dos tablas
(`secret_santas` y `secret_santa_participants`), cuatro avisos nuevos y un
comando programado: en un equipo que ya tenía el proyecto, después del `git
pull`, `make migrate` y `make queue-restart`. El `DemoSeeder` le agrega a
«Familia Rojas» el amigo secreto «Navidad en familia», sin sortear.

Antes, el 4 de diciembre, los **grupos**: otra migración con dos tablas
(`groups` y `group_members`) y un aviso nuevo.

Antes de eso, el 3 de diciembre:

Se terminó el cambio a regalos que son de la persona y pueden estar en varias
listas: se retiró la web Blade (`fa30ae0`), cambiaron los datos y la API
(`e218969`) y las pantallas («Mis regalos», `c38fb44`).

**Al traer ese cambio a un equipo que no lo tenía**, hay dos migraciones que
cambian los datos; sin ellas la API falla. Con un respaldo antes, si esa base
importa:

```bash
git pull
make up
docker compose exec -T db sh -c 'mariadb-dump -u root -p"$MARIADB_ROOT_PASSWORD" "$MARIADB_DATABASE"' > ../whishlist-antes-de-migrar.sql
make migrate
make queue-restart
```

**Falta:**

- **Probar en un teléfono real**, también el «+» de agregar regalo
  (`shared/add-button.ts`). En el navegador, con ancho de teléfono, ya está
  recorrido.
- **Quitar Node de la imagen de PHP** (`docker/php/Dockerfile`, el `RUN` que usa
  `deb.nodesource.com`). Lo usaba la web Blade y ya nadie lo necesita. Después,
  `make up` reconstruye la imagen.
- **Borrar `VITE_PORT` del `.env`** de cada equipo: ya no se usa.

### Lo demás, por importancia

La aplicación funciona. Lo que sigue:

1. **Decidir cómo se sirve la app en producción.** La web Blade ya se retiró;
   falta el servidor que entregue la app y mande todas sus rutas a su
   `index.html`. Todo lo que hay que configurar o revisar antes de publicar, y
   la máquina que necesita, está en [docs/produccion.md](docs/produccion.md).
2. **Achicar las fotos al subirlas: hecho.** `ShrinkStoredImage` reescribe la
   imagen sobre su propio archivo —avatares a 320 px de lado, fotos de regalo
   a 800— desde la cola, y el servicio `queue` del compose es el worker que la
   ejecuta. Medido de punta a punta: una foto de 4000×3000 y 4,13 MB queda en
   800×600 y 113 KB, en 195 ms. Lo que **no** hace y podría: convertir a webp
   —ahorraría otro tanto, pero cambia la extensión y con ella la ruta ya
   guardada— ni guardar varios tamaños.
3. **Notificaciones: hechas, dentro de la app.** Tabla
   `notifications` y **doce** avisos, todos encolados y procesados por el worker:

   | Aviso | A quién | Cuándo |
   |-------|---------|--------|
   | `AccessRequested` | al dueño | alguien le pide una lista privada |
   | `AccessAnswered` | a quien pidió | el dueño aprueba o niega |
   | `WishlistShared` | al invitado | el dueño le da una lista sin pedirla |
   | `FollowReceived` | al seguido | alguien lo sigue o quiere seguirlo |
   | `FollowAccepted` | al seguidor | le aceptaron la solicitud |
   | `GroupInvited` | al invitado | un administrador lo invita a su grupo |
   | `SecretSantaInvited` | a cada integrante del grupo | un administrador organiza un amigo secreto |
   | `SecretSantaDrawn` | a cada participante | se sorteó; no dice a quién le tocó, eso se ve al abrirlo |
   | `SecretSantaReassigned` | a quien regalaba a quien salió | ahora le regala a otra persona |
   | `SecretSantaReminder` | a cada participante | faltan tres días o menos para el intercambio, una vez |
   | `ReservationExpiring` | a quien reservó | le quedan 3 días |
   | `ReservationReleased` | a quien reservó | perdió el acceso y su reserva se soltó |

   **Lo que no se avisa, a propósito:** revocar un acceso, rechazar un
   seguimiento y sacar a alguien de un grupo. Anunciar que le quitaste algo no arregla nada y sí incomoda. El
   aviso de un rechazo de lista tampoco nombra la lista: decirlo sería contar
   algo de una lista que la persona sigue sin poder ver.

   Los avisos se disparan desde los controladores, y cada uno tiene su prueba en
   `NotificationEventsTest` o `NotificationTest`. La dirección que guardan es la
   de la app: se arma en `App\Support\AppPath`.

   **No hay correo**: `MAIL_MAILER=log`. Es lo que queda por decidir, y el aviso
   de reserva por vencer solo sirve de verdad si alcanza a quien no está mirando
   la app.
4. **API: hecha, v1 y con CRUD completo.** Vive en `routes/api.php` bajo
   `/api/v1`, con Sanctum por token —sin `statefulApi()`, a propósito: un solo
   camino de autenticación— y controladores en `app/Http/Controllers/Api/V1`.
   Las reglas viven en las policies y los servicios, no en los controladores.

   **Lo que hay que saber antes de tocarla:** la protección de la sorpresa vive
   en `GiftResource`, y está planteada al revés a propósito —esconde
   salvo que pueda demostrar que quien mira no es el dueño—. Escrita de la otra
   forma ya tuvo un agujero: sin usuario autenticado, un anónimo «no era el
   dueño» y la reserva salía. Lo pilló un test. Al dueño no le llega ni el
   booleano `is_reserved`; a quien mira le llega el booleano y nunca el
   `user_id` ni el id de la reserva.

   **La foto de perfil ya se cambia por API:** `PUT me/avatar` la reemplaza y
   `DELETE me/avatar` la quita, ambas con `AvatarService`, que borra
   la anterior y encola el achicado.

   Va en su propio endpoint y no dentro de `PATCH me` por dos razones, y
   **ninguna es técnica**: un binario no cabe en un documento json, y quitar la
   foto hay que poder decirlo —en un PATCH, «no mando el campo» y «bórralo» se
   confunden, porque todos sus campos son `sometimes`—. La razón que parecía
   obligar a esto era otra y resultó falsa: que PHP no desarma multipart fuera
   de POST. Ver la trampa del PHP 8.4 en la sección 8.

   **Documentada: hecho.** `docs/openapi.yaml`, OpenAPI 3.1, todas las
   operaciones. Se lee con `make api-docs`, que levanta un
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
   `Gift`, que documenta las **dos formas** con que sale un regalo
   según quién pregunte, con la advertencia de que la ausencia de
   `is_reserved` significa «este regalo es tuyo» y no «está libre».

   **Falta:** el POST del catálogo. Este último
   no lo bloquea la moderación —eso se resolvió: se publica al instante—, sino
   una pregunta que sigue abierta: hoy **no existe forma de publicar una ficha
   sin querer el regalo**. Se publica marcando `share_with_catalog` al escribir
   un regalo propio. Antes de escribir un `POST /products` suelto hay que decidir
   si se quiere.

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
varios caminos —dejar de seguir, que te echen, rechazar un seguimiento, revocar
un acceso, salir de un grupo— y por dos más que **no tocan ninguna fila**
de seguimiento ni de acceso: que el dueño vuelva privada una lista pública, o
que cierre su perfil. Enganchar cada sitio es cómo se olvida el siguiente. El
barrido le pregunta a la misma policy que decide si la lista se abre, así que la
regla sigue viviendo en un solo lugar.

Se paga con hasta una hora de retraso, despreciable al lado de los 14 días que
duraba antes. Si alguna vez hace falta que sea instantáneo, el barrido ya es una
sola llamada a `ReservationService::releaseUnreachable()` y basta con invocarla
también desde donde se quita el acceso.

**El token en el navegador.** La app usa el token de Sanctum guardado en
`localStorage`, como tracker-gastos, aceptando el riesgo de que un script
inyectado en la página lo lea. Al empaquetar con Capacitor conviene moverlo al
almacenamiento seguro del teléfono.

Lo único que la API no puede hacer —pedir una lista privada que no sabes que
existe, a propósito— está anotado también dentro de `docs/openapi.yaml`, para
que quien lea el contrato lo vea sin tener que abrir este archivo.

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

**Puertos ocupados.** Ajusta `HTTP_PORT`, `WEB_PORT`, `DB_PORT`, `REDIS_PORT`
en `.env` y `make up`. Por defecto: 8080, 4202, 3309, 6380.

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
pero no se ejecuta nunca —hoy son cuatro comandos: liberar reservas vencidas y
soltar las que quedaron fuera de alcance, cada hora, y avisar de las que están
por vencer y recordar el amigo secreto, a las 10:00—. Ya pasó una vez con las reservas vencidas. El
servicio `queue` corre `queue:work` y es lo mismo para los jobs: sin él se
apilan en redis en silencio.

**El borrado es suave, así que la base no cascadea nada.** `Wishlist`, `Gift` y
`Product` usan `SoftDeletes`. Las migraciones declaran
`cascadeOnDelete`, pero eso solo se dispara en un borrado de verdad: al borrar
suave la fila sigue ahí y los hijos quedan huérfanos. Costó un 500 permanente
en «Voy a regalar» —la reserva sobrevivía al regalo borrado y el código hacía
`$item->product` sobre un nulo—. Hoy lo resuelve el hook `deleting` de `Gift`,
que suelta la reserva. **Si agregas otra relación colgando de estos, revisa que el hook
la contemple: la base de datos no te va a avisar.**

**Un job encolado guarda una referencia al modelo, no el modelo.** Lo vuelve a
leer al ejecutarse, así que entre encolar y ejecutar cabe que alguien deshaga lo
que se iba a anunciar —dejar de seguir, borrar la lista, soltar la reserva—. Sin
`$deleteWhenMissingModels = true` el job muere **dentro del worker**, donde el
fallo no lo ve nadie. Todas las notificaciones lo declaran. Si escribes un job
nuevo que reciba un modelo, decide qué pasa si ese modelo ya no está.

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
tantas corridas y en otro archivo: una prueba comprobaba que buscar «ana»
no encontrara a nadie, y `UserFactory` arma el usuario desde un nombre de pila al
azar, así que «Ana» sale `ana_12345`. Cuando a `ProductSearchTest` le tocaba una
Ana, fallaba un test que nadie había tocado. Hoy lo cierra un `tearDown()` que
vuelve a truncar. **Si escribes otro test que no pueda usar `RefreshDatabase`,
tiene que limpiar lo suyo al salir.**

**`with()` seguido de `cursor()` no carga nada.** `cursor()` ignora el eager
loading, así que el `with()` queda de adorno y cada relación de cada fila vuelve
a la base. En el barrido de reservas eran seis consultas por reserva, en un
comando que corre cada hora. Lo que sí respeta el `with()` es `lazy()`, que
además va por lotes. Si escribes un recorrido largo, usa `lazy()`.

**Un `whereHas` en un barrido de limpieza descarta justo lo que hay que
limpiar.** El barrido pedía que la lista del regalo existiera, así que una
reserva colgando de una lista borrada quedaba viva bloqueando el regalo, y ninguna
pasada volvía a mirarla. El hook de borrado de `Gift` la suelta, pero solo si el
borrado pasa por el modelo: un update masivo o SQL a mano no. Ya hizo falta una
migración de una vez (`release_orphaned_reservations`) para limpiar las que
había. En un barrido, carga con `withTrashed()` y **suéltalas**, no las filtres.

**Chrome headless miente por debajo de 500px de ancho.** Si vas a verificar
diseño de celular con capturas: `--window-size=390,900` no rinde a 390, deja el
viewport en 500 y **recorta** la imagen, que se ve igual que un desbordamiento
horizontal. Ya llevó una vez a «arreglar» un bug inexistente. La forma correcta
es meter la página en un `<iframe>` del ancho real dentro de una ventana más
grande, y comparar `clientWidth` con `scrollWidth`.
