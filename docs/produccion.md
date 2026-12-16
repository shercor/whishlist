# Antes de pasar a producción

El paso a paso, en orden y con casillas para marcar, está en
[plan-produccion.html](plan-produccion.html) (abrirlo en el navegador). Aquí está el detalle de cada
punto.

Lo que hay que configurar o revisar antes de publicar wishlist, y la máquina que necesita. Revisado
el 9 de diciembre de 2026 contra el código de ese día: si algo cambió después, comprobarlo antes de
seguir la lista al pie de la letra.

**Lo que ya está bien y no hay que rehacer:** quién ve qué lo deciden las policies y está cubierto
por pruebas (`AuditProbeTest` pide todas las rutas que cambian algo con la cuenta de un extraño); al
dueño no le llega nada de una reserva; entrar tiene freno de 5 intentos por correo y 10 por minuto
por IP; las contraseñas se guardan cifradas; las fotos subidas se revisan por contenido (jpeg, png o
webp, hasta 4 MB); la app no inserta HTML escrito por usuarios; `.env` no está en git, y la base y
Redis solo se alcanzan desde la misma máquina.

---

## 1. Antes de publicar

### 1.1 Un entorno de producción, aparte del de desarrollo

`docker-compose.yml` y la imagen de [docker/php](../docker/php/Dockerfile) están hechos para
desarrollar. Hace falta un compose de producción (por ejemplo `docker-compose.prod.yml`) con lo
siguiente.

- [ ] **Imagen de PHP sin herramientas de desarrollo.** El `Dockerfile` instala Xdebug, Node (lo
      usaba la web Blade, que ya no existe), vim y build-essential. Xdebug está apagado
      (`xdebug.mode=off`), pero en producción no debe estar instalado.
- [ ] **El código dentro de la imagen o en una carpeta fija del servidor**, no montado desde una
      copia de trabajo, e instalado con `composer install --no-dev --optimize-autoloader`, para que no
      vayan faker, pint ni phpunit.
- [ ] **Límites de PHP** ([php.ini](../docker/php/php.ini)):
      - `memory_limit = 1024M` → `256M`.
      - `max_execution_time = 0` (sin límite) → `30`.
      - `upload_max_filesize` y `post_max_size = 500M` → `10M`. La API rechaza fotos de más de 4 MB,
        así que aceptar 500 MB solo sirve para que alguien llene el disco o la conexión con un
        archivo que después se descarta.
- [ ] **nginx** ([default.conf](../docker/nginx/default.conf)): `client_max_body_size 500M` → `10M`,
      y `server_tokens off;`. En PHP, `expose_php = Off`. Así ninguno de los dos anuncia su versión.
- [ ] **La app compilada** (`ng build`), servida por nginx como archivos. Hoy la entrega `ng serve`
      (el servicio `web`), que es el servidor de pruebas de Angular. Compilarla fuera del servidor
      (en GitHub Actions o en el equipo) y subir la carpeta `dist`: compilar pide más de 1 GB de
      memoria y Node, que el servidor no necesita para nada más. El menú de administrador no queda
      en el build de producción (`isDevMode()`).
- [ ] **La app y la API en el mismo dominio.** La app pide a `/api/v1` y arma los enlaces con `/s/`,
      sin dominio ([environment.ts](../app/src/environments/environment.ts)). nginx tiene que:
      - mandar `/api/` y `/up` a Laravel (`laravel/public/index.php`);
      - servir `/storage/` desde `laravel/public/storage` (las fotos);
      - responder con el `index.html` de la app cualquier otra ruta que no sea un archivo, para que
        `/s/...`, `/g/...` y `/u/...` funcionen al abrirlas directo o al recargar.

      En desarrollo esto lo hace [proxy.conf.json](../app/proxy.conf.json), que solo vale para
      `ng serve`.
- [ ] **Preparar Laravel en cada despliegue:** `php artisan migrate --force` y `php artisan optimize`
      (deja en caché la configuración, las rutas y los eventos). Después de tocar el `.env`, volver a
      correr `optimize`.
- [ ] **`php artisan storage:link`**, o las fotos no se ven.
- [ ] **La cola y las tareas programadas, siempre encendidas:** los servicios `queue` y `scheduler`,
      con `restart: unless-stopped`. Después de cada despliegue, `php artisan queue:restart`: el worker
      carga el código una vez y seguiría con el viejo (ver HANDOFF §8).
- [ ] **Nunca `make setup` en el servidor:** crea el `.env` de desarrollo y siembra datos. Allá se
      corre cada paso a mano.

### 1.2 Fechas en una sola zona horaria (antes de tener datos)

Laravel trabaja en UTC (`'timezone' => 'UTC'` en `laravel/config/app.php`; el `APP_TIMEZONE` del
`.env` no se lee), pero MariaDB toma las fechas como hora `-04:00` (`default-time-zone` en
[my.cnf](../docker/mysql/my.cnf)). La app las lee bien porque las traduce de vuelta, pero en la base
cada fecha queda 4 horas corrida. Comprobado el 9 de diciembre: un token creado a las 17:39 UTC quedó
guardado como el instante 21:39 UTC. Fallan las fechas que pone la propia base, como `failed_at` de
los trabajos fallidos, y cualquier consulta o informe hecho directo en la base. Además, `-04:00` ni
siquiera es la hora de Chile en verano.

- [ ] Poner `default-time-zone = '+00:00'` en el `my.cnf` de producción **antes de la primera
      migración**. Cambiarlo con datos guardados corre todas las fechas 4 horas: habría que
      convertirlas.
- [ ] Las tareas programadas corren en UTC: `dailyAt('10:00')` (aviso de reserva por vencer, en
      `laravel/routes/console.php`) sale a las 7:00 de Chile en verano. Si se quiere a las 10:00 de
      Chile, agregarle `->timezone('America/Santiago')`.

### 1.3 HTTPS y dominio

- [ ] Certificado (Let's Encrypt, con renovación automática). Todo por HTTPS, y HTTP redirige a HTTPS.
- [ ] `APP_URL=https://...` con el dominio real.
- [ ] **Si va detrás de Cloudflare o de un balanceador**, configurar los proxies de confianza
      (`trustProxies` en `laravel/bootstrap/app.php`). Si no, Laravel ve la IP del proxy en todas las
      peticiones y el límite de 10 intentos por minuto pasa a ser uno solo para todos: 10 intentos
      de cualquiera dejarían a nadie entrar.

### 1.4 El `.env` de producción

- [ ] `APP_ENV=production` y `APP_DEBUG=false`. Como la API responde todo en json, con
      `APP_DEBUG=true` un error le devuelve a quien sea el mensaje, el archivo y la traza completa.
- [ ] `APP_KEY` nueva (`php artisan key:generate`), nunca la del equipo local.
- [ ] Contraseñas nuevas y largas para la base (`DB_PASSWORD`, que en el ejemplo es `secret`, y la
      de root) y para Redis (`REDIS_PASSWORD`).
- [ ] `LOG_LEVEL=warning` y `LOG_STACK=daily` con `LOG_DAILY_DAYS=14`. Con `single`, el archivo de
      registro crece sin fin.
- [ ] `MAIL_*` del proveedor de correo y un `MAIL_FROM_ADDRESS` real (hoy `hello@example.com`).
- [ ] Comprobarlo con `php artisan about`: entorno, debug y cachés.

### 1.5 La cuenta `equipo_whishlist` y los datos de prueba

`AdminUserSeeder` crea esa cuenta en todos los entornos, también en producción, con la contraseña de
`ADMIN_PASSWORD` y, si falta, con `admin1234` (`laravel/config/admin.php`). No tiene permisos
especiales, pero sería una cuenta con contraseña conocida.

- [ ] Que el seeder falle en producción si `ADMIN_PASSWORD` no está definida, y definirla larga.
- [ ] Confirmar `APP_ENV=production` antes del primer `db:seed`: `DemoSeeder` (los 125 usuarios de
      prueba) corre solo con `local` o `testing`. [usuarios-de-prueba.md](../usuarios-de-prueba.md)
      habla de cuentas que existen solo en local.

### 1.6 El servidor

- [ ] Entrar por SSH solo con llave, sin contraseña y sin `root`.
- [ ] Actualizaciones de seguridad automáticas (`unattended-upgrades` en Ubuntu o Debian).
- [ ] Solo los puertos 22, 80 y 443 abiertos. Docker publica puertos saltándose el firewall (`ufw`),
      así que en el compose de producción `db` y `redis` no publican ningún puerto.

### 1.7 Correo: recuperar la contraseña y verificar el correo

Hoy los correos solo se escriben en el registro (`MAIL_MAILER=log`). Quien olvida su contraseña pierde
la cuenta, y cualquiera puede registrarse con el correo de otra persona.

- [ ] Elegir un proveedor de correo transaccional (Amazon SES, Postmark, Resend, Brevo u otro) y
      agregar los registros SPF, DKIM y DMARC del dominio, o los correos llegan a spam.
- [ ] **Recuperar la contraseña:** dos endpoints (pedir el enlace y cambiar la contraseña con él) y
      dos pantallas. Laravel ya trae la tabla `password_reset_tokens` y lo necesario para los
      enlaces. Pedir el enlace responde lo mismo exista o no la cuenta, para no revelar quién está
      registrado, y lleva límite de peticiones.
- [ ] **Verificar el correo:** la columna `users.email_verified_at` existe y hoy nadie la llena.
      Decidir qué no puede hacer una cuenta sin verificar. Con recuperar la contraseña, el dueño real
      de un correo ya puede quitarle la cuenta a quien lo usó.
- [ ] Opcional: mandar también por correo el aviso de reserva por vencer (`ReservationExpiring`). Es
      el que más sirve fuera de la app.

### 1.8 Respaldos

- [ ] Diarios: `mariadb-dump` de la base y una copia de `laravel/storage/app/public` (las fotos).
- [ ] Fuera del servidor (otro proveedor o un almacenamiento de archivos) y cifrados.
- [ ] Cuántos guardar: por ejemplo, 7 diarios y 4 semanales.
- [ ] Probar una restauración completa al menos una vez. Un respaldo que nunca se restauró no está
      probado.

### 1.9 Saber cuándo algo falla

- [ ] Un monitor externo que pida `https://<dominio>/up` (la ruta de salud de Laravel) cada pocos
      minutos y avise si no responde.
- [ ] Alerta de disco casi lleno (fotos y registros).
- [ ] Revisar de vez en cuando `storage/logs` y `php artisan queue:failed`.

---

## 2. Puede ir después de publicar

### 2.1 Que las sesiones venzan

Hoy un token no vence nunca (`'expiration' => null` en `laravel/config/sanctum.php`): si alguien lo
copia de un navegador, le sirve hasta que esa sesión se cierre a mano. La app ya sabe qué hacer cuando
vence: al recibir un 401 cierra la sesión y manda a entrar (`core/http/auth.interceptor.ts`).

- [ ] Elegir cuánto dura una sesión. Sanctum cuenta desde que se creó el token, no desde el último
      uso: con 60 días, cada persona vuelve a entrar cada 60 días aunque use la app a diario. Que
      dure mientras se usa pide código propio (renovar el token).
- [ ] Programar `sanctum:prune-expired` para borrar los vencidos.

### 2.2 Límite de peticiones en toda la API

Solo entrar (`POST /tokens`) y registrarse (`POST /users`) tienen límite.

- [ ] Un límite general por persona, por ejemplo 120 por minuto, para todo el grupo de rutas con
      sesión (`RateLimiter::for('api', ...)` y `throttle:api`).
- [ ] Límites más bajos para lo que avisa a otra persona o recorre usuarios: seguir, pedir acceso a
      una lista, invitar a un grupo y buscar personas (`GET /users?q=`). Así nadie llena de avisos a
      otra persona ni recorre la lista de usuarios.

### 2.3 Cabeceras de seguridad

Se ponen en nginx, con `add_header ... always;`.

| Cabecera | Valor | Para qué |
|----------|-------|----------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | el navegador no vuelve a usar HTTP con el sitio. Activarla solo cuando HTTPS ya funcione |
| `X-Content-Type-Options` | `nosniff` | una foto se trata siempre como foto, nunca como página o script |
| `Referrer-Policy` | `same-origin` | la dirección actual (que puede llevar el enlace secreto de una lista o de un grupo) no viaja a otros sitios al tocar un enlace externo |
| `X-Frame-Options` | `DENY` | otro sitio no puede mostrar la app dentro de un marco para engañar a alguien y que haga clic donde no quería |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | la página no puede pedir esos permisos |
| `Content-Security-Policy` | ver abajo | de qué sitios puede cargar scripts, estilos e imágenes |

`Content-Security-Policy` es la que más cuesta. Hay que permitir `'unsafe-inline'` en `style-src`
(Ionic pone estilos en línea) y resolver el script en línea de `app/src/index.html` (el que elige el
tema antes de dibujar), pasándolo a un archivo o permitiendo su hash. Punto de partida:
`default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self';
frame-ancestors 'none'`. Si el catálogo llega a usar fotos de otros sitios (`products.image_url`),
agregar esos dominios a `img-src`. Probarla primero como `Content-Security-Policy-Report-Only`
recorriendo todas las pantallas, en modo claro y oscuro.

### 2.4 Borrar la cuenta

No existe. Para una app pública con datos personales conviene tenerla, junto con una página de
privacidad. En Chile, la ley 21.719 de datos personales da derecho a pedir que se borren: conviene
revisar con alguien que la conozca qué exige exactamente.

Qué decidir para cada cosa al borrar a alguien:

- [ ] **Sus listas, regalos y fotos:** se borran, también los archivos.
- [ ] **Reservas de otros sobre sus regalos:** se sueltan, y se le avisa a quien reservó, como en
      `ReservationReleased`.
- [ ] **Sus reservas en listas ajenas:** se sueltan sin avisarle al dueño (la sorpresa).
- [ ] **Seguidores, accesos, avisos y sesiones:** se borran. Seguidores y accesos ya se borran solos
      con el usuario (`cascadeOnDelete`); los avisos (`notifications`) y las sesiones
      (`personal_access_tokens`) no están atados a él en la base y hay que borrarlos a mano.
- [ ] **Sus grupos:** si es el único administrador de un grupo con más gente, que nombre a otro antes
      de borrar la cuenta, como al salir del grupo (`GroupService`).
- [ ] **Las fichas que publicó en el catálogo** quedan sin autor (`created_by_user_id` admite vacío).
- [ ] **Las invitaciones a grupos que envió:** `invited_by_id` queda vacío, y hoy la pestaña Grupos de
      Amigos y la de Solicitudes esconden una invitación sin quien invitó (`groups-panel.ts` y
      `requests-panel.html`), aunque el globito la cuente. Hay que mostrarlas igual.
- [ ] **Sus amigos secretos:** la base borra su participación sola (`cascadeOnDelete`), y con eso
      quien le regalaba queda sin nadie, en vez de pasar a regalarle a quien le tocaba a él. Antes
      de borrar la cuenta hay que sacarlo de cada uno con `SecretSantaService::leave`, como al salir
      del grupo.
- [ ] **Los amigos secretos que organizó:** quedan sin organizador (`created_by_id` admite vacío), y
      Solicitudes esconde esa invitación por la misma razón que la de un grupo
      (`requests-panel.html`). Hay que mostrarla igual.

### 2.5 Cuentas falsas creadas en masa

- [ ] Una verificación contra robots en Crear cuenta (Cloudflare Turnstile o hCaptcha), comprobada en
      `RegisterUserRequest`.
- [ ] O que una cuenta sin el correo verificado no aparezca en las búsquedas.

### 2.6 Dependencias

**Van antes de publicar.** Revisadas de nuevo el 16 de diciembre de 2026:

- [ ] `composer audit --no-dev` da 92 avisos en 13 paquetes, 13 de ellos de nivel alto o crítico. Se
      corrigen con `composer update` (Laravel pasa de 13.25 a 13.48) y las pruebas completas.
      - CVE-2026-149603 (`symfony/http-foundation`, alta): una subida armada a propósito puede hacer
        pasar un archivo del servidor por uno subido. La app recibe fotos.
      - CVE-2026-114509 (`laravel/framework`, crítica): afecta al guard `token` de Laravel. La app usa
        Sanctum y no lo tiene configurado.
- [ ] npm marca `@angular/router` 22.0.0 a 22.2.0 (tres fallas que solo afectan el renderizado en el
      servidor, SSR, que la app no usa) y `zod` anterior a 4.6.6 (lo trae `@angular/cli`, no llega al
      navegador). No afectan lo publicado, pero conviene `npm audit fix`.
- [ ] Revisar cada mes con `composer audit` y `npm audit --omit=dev`, o activar Dependabot en GitHub.

### 2.7 Otros

- [ ] **CORS:** no hay `laravel/config/cors.php`, así que Laravel acepta peticiones desde cualquier
      sitio. Como el token va en una cabecera y no en una cookie, otro sitio no puede usar la sesión de
      nadie, pero limitarlo al dominio propio es poco trabajo (`php artisan config:publish cors`).
- [ ] **El token en el teléfono:** al empaquetar con Capacitor, pasarlo del `localStorage` al
      almacenamiento seguro del teléfono (HANDOFF §6).

---

## 3. Qué máquina necesita

### Lo medido

El 9 de diciembre de 2026, en el equipo de desarrollo (16 núcleos), con la base de prueba (125
usuarios, 106 listas, 177 regalos): 540 peticiones a 9 rutas de la API con sesión, de a 5 a la vez.

| Dato | Resultado |
|------|-----------|
| Tiempo total | 3 s, unas 180 peticiones por segundo |
| Tiempo por petición | mitad bajo 16 ms, 95 % bajo 28 ms, la más lenta 367 ms |
| Memoria máxima de PHP (5 procesos) | 60 MiB |
| Memoria máxima de MariaDB, nginx y Redis | 15, 7 y 2 MiB |

Con la base casi vacía, MariaDB usa poco. Crece hasta lo que se le reserve en `my.cnf`.

### Lo que necesitará en producción

| Parte | Memoria |
|-------|---------|
| Sistema y Docker | 400–600 MB |
| MariaDB (`innodb_buffer_pool_size = 256M`) | 350–450 MB |
| PHP-FPM, 5 procesos (`pm.max_children = 5`) | 150–300 MB |
| Worker de la cola: achica fotos, y una foto de 4000×3000 ocupa unos 48 MB mientras se procesa | 60–120 MB |
| Tareas programadas, Redis y nginx | menos de 100 MB |
| **Total** | **1,1–1,6 GB** |

**Recomendación para partir: 2 vCPU, 4 GB de memoria y 40–80 GB de disco SSD.**

- Con 2 GB funciona, pero justo: sin margen para un pico ni para correr un respaldo de la base al
  mismo tiempo. Si se elige así, agregar 2 GB de swap.
- **Disco:** las fotos son lo que crece. Una foto de regalo queda en unos 110 KB después del achicado
  (800 px), y un avatar, bastante menos. Mil personas con 20 regalos con foto cada una suman unos
  2 GB. La base, unas decenas de MB. Las imágenes de Docker, 1–2 GB.
- **Cuánta gente aguanta:** en 2 vCPU, bastante menos que las 180 por segundo de aquí; calculo entre
  50 y 100. Abrir una pantalla hace de 2 a 4 peticiones, así que alcanza para cientos de personas
  usándola al mismo tiempo. Si hiciera falta más, subir `pm.max_children` (cada proceso de PHP suma
  unos 40–60 MB).
- **Dónde:** cerca de quienes la usan. Desde Chile, un centro de datos en Santiago o en São Paulo
  responde mucho antes que uno en Estados Unidos o Europa, que suman entre 120 y 250 ms a cada
  petición.
- **Cuándo crecer:** si la memoria pasa del 80 % por ratos largos, si el 95 % de las peticiones tarda
  más de 300 ms, o si los trabajos de la cola se acumulan.
