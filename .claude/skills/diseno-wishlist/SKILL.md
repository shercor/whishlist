---
name: diseno-wishlist
description: >-
  Sistema visual de la app starwish (antes tinamo y wishlist) (Angular + Ionic + Tailwind en app/): el ámbar de los regalos
  como color de marca y de "lo encendido", vidrio translúcido en modo oscuro sobre un cielo
  de estrellas ámbar, la barrita encendida para lo elegido, línea ámbar tenue en los bordes, resplandor
  ámbar, tarjetas de regalo con foto, botones, chips, menús, hojas, avatares y logo. Usar SIEMPRE
  que se cree o se cambie cualquier cosa visible en app/ (una pantalla, un componente, un modal,
  un menú, un botón, colores, estilos, CSS o clases de Tailwind), aunque el pedido no hable de
  diseño ("agrega un botón para...", "haz una pantalla de...", "muestra X en la lista"), y cuando
  se pregunte por qué algo se ve como se ve.
---

# Diseño de wishlist

La app tiene identidad propia: **el ámbar de los regalos** (`#f59e0b`, el del
regalo del logo y de las estrellas del fondo) es la marca y, además, la
señal de **lo encendido**: lo que está elegido, lo que se va a tocar y la acción
principal. Todo lo demás es neutro. En modo oscuro las superficies son de
**vidrio** (translúcidas y con desenfoque) sobre un cielo de noche con estrellas
ámbar que se desliza muy lento. En modo claro, blancas y limpias.

Partió del diseño de tracker-gastos (fondo gris, tarjetas, controles de 40 px)
y se separó de él: aquí no hay azul, el principal es ámbar y hay vidrio. Si
algo de este archivo choca con lo de tracker-gastos, en este proyecto manda
este archivo.

**Arquitectura general:** esta app es la base de la skill global `diseno-apps`
(`~/.claude/skills/diseno-apps/`), que Sebastián usa en todos sus proyectos
propios con frontend, salvo que diga que no: Angular + Ionic + Tailwind, barra
inferior, deslizamiento entre secciones, sección siempre encendida. Este archivo
tiene la identidad de wishlist y el detalle; si chocan, aquí manda este. Si
cambia algo de la arquitectura que sirva a las demás apps (la navegación, las
carpetas, los estados), actualizar también la global.

**Vista de referencia:** el detalle de una lista,
`app/src/app/features/wishlists/wishlist.page.html`. Junta casi todo: barra de
vidrio, botones, tarjetas con foto, chips, paginación y hojas. Ante la duda,
copiar cómo lo resuelve esa vista.

## Si también está ui-ux-pro-max

`ui-ux-pro-max` es una guía genérica de UI/UX instalada en el proyecto. Se
activa con las mismas tareas que esta, así que muchas veces se cargan las dos.
El usuario confía en ella para **la estructura y las ideas**, no para el
**estilo**:

- **De ui-ux-pro-max se toma:** cómo ordenar la pantalla y su HTML (bloques,
  resúmenes, grillas, jerarquía, qué va primero), los estados (vacío, carga,
  error), la accesibilidad, los tamaños de toque y las ideas de producto
  (por ejemplo, avisar cuándo se suelta una reserva). En eso puede cambiar lo
  que hay.
- **De este archivo se toma, siempre:** el estilo, es decir los colores (el
  ámbar y los neutros, sin la paleta que proponga la skill), los efectos
  visuales (vidrio, línea ámbar tenue, resplandor, barrita), las fuentes de §7
  y las clases de componente de `tailwind.css`. Una propuesta de
  ui-ux-pro-max se arma con las piezas de aquí (`.card`, `.gift-grid`,
  `.gift-card`, chips, `.section-title`...), no con CSS propio de la pantalla.
- **Al informar el cambio**, se dice en una línea qué recomendación de estilo
  de ui-ux-pro-max no se siguió y por qué.
- **El usuario puede elegir.** Si pide usar ui-ux-pro-max entera (estilo
  incluido) para una tarea, se usa esa, avisándole antes qué regla de aquí se
  rompe.
- **No crear un segundo sistema de diseño.** Nada de
  `search.py --design-system --persist` (que crea `design-system/`) en este
  repo, salvo que el usuario lo pida.

## Dónde vive cada cosa

| Archivo | Contenido |
|---|---|
| `app/src/tailwind.css` | Color de marca y variables, y todas las clases de componente (`.card`, `.control`, `.gift-card`, `.photo-frame`, menús, barra...). Cada bloque trae un comentario con su porqué |
| `app/src/animations.css` | Curvas, keyframes y clases de animación |
| `app/src/estrellas-*.svg` | Las tres capas de estrellas del fondo del modo oscuro (`lejos`, `cerca`, `brillo`). Las genera `scripts/cielo-estrellas.py` (no editarlas a mano) |
| `app/src/patron-regalos.svg` | El fondo anterior del modo oscuro, de cosas que se regalan (`scripts/patron-fondo.py`). Queda guardado, sin usar |
| `app/public/starwish-sobre-*.png` | El nombre de la marca, «starwish», en sus dos versiones (letras crema o casi negras) |
| `app/public/icono-sobre-*.png` | El ícono: el regalo sin destellos (cinta blanca u oscura), para la barra superior |
| `app/public/favicon.ico`, `apple-touch-icon.png` | El regalo sobre crema, para la pestaña del navegador y la pantalla de inicio del iPhone. Si cambian, se sube el `?v=` con que los pide `index.html`: el navegador guarda el favicon y no lo vuelve a pedir |
| `.claude/skills/diseno-wishlist/marca/` | Las fuentes de la marca, en 1024 px y sobre transparente: `kit-de-marca.png` (la guía oficial), `logotipo-sobre-oscuro.png` y `logotipo-sobre-claro.png` (el nombre), `simbolo-regalo.png` (el ícono de la app) y `simbolo-t.png` (la alternativa, sin usar). Además, el logo anterior, de donde sale el regalo de lo que no tiene foto. `scripts/marca.py` saca de ahí los archivos de arriba |
| `app/src/app/shared/` | Piezas compartidas: `avatar.ts`, `settings-menu.ts` (la tuerca de configuración), `tab-bar.ts`, `top-bar.ts`, `sign-out.ts` |
| `app/src/app/core/theme/theme.service.ts` | Modo claro u oscuro, por clase (`.ion-palette-dark` en `<html>`) y elegible |

Antes de escribir una clase nueva, buscar si ya existe en `tailwind.css`. Una
clase nueva va ahí, con un comentario en español que diga para qué sirve,
dónde se usa y **por qué** es así: el resto del archivo está escrito de esa
forma y es lo que permite tocarlo después sin romper nada.

## Herramientas

- **Ionic** (componentes desde `@ionic/angular`, íconos `*-outline` de
  ionicons) para la estructura, y **Tailwind 4 sin preflight y con utilidades
  sin layer** para espaciado, color y tipografía. Nunca `@import 'tailwindcss'`
  completo: el reset pisa a Ionic.
- El modo oscuro es **por clase**: en el HTML se escribe `dark:` (la variante
  está definida sobre `.ion-palette-dark`) y en `tailwind.css` las reglas
  oscuras van con `:where(.ion-palette-dark) ...`, que no suma especificidad.
- Sin librerías de UI. Las fuentes van dentro de la app (§7), nunca desde
  Google Fonts ni otro CDN.

## 1. El ámbar: marca y "lo encendido"

`--ion-color-primary` es el ámbar, así que lo toman los botones sólidos, las
casillas y el foco de Ionic. Úsalo con significado:

- **Sí:** la acción principal de una zona (`ion-button` sólido), lo elegido o la
  pantalla actual, lo que se está por tocar (hover o foco), los contadores, la
  prioridad "Alta" y las marcas de la marca (el logo y su ícono en la barra superior).
- **No:** decorar. Si todo brilla, nada se lee como activo.

Contraste, porque el ámbar puro sobre blanco se lee mal (2:1):

- **Texto, enlaces, íconos sueltos y contornos de foco:** `var(--accent-text)`
  (ámbar 700 en claro y 400 en oscuro). Nunca `text-[var(--ion-color-primary)]`
  para un texto.
- **Texto sobre un relleno ámbar:** oscuro, `var(--ion-color-primary-contrast)`.
  Nunca blanco.
- **Fondos suaves de ámbar:** `bg-amber-50 dark:bg-amber-500/15`, o
  `color-mix(in srgb, var(--gift-amber) N%, ...)` en CSS.
- **Texto secundario en modo oscuro:** se escribe igual
  (`text-neutral-500 dark:text-neutral-400`, `.hint`), pero en oscuro ese gris
  es un **crema cálido translúcido** (`--color-neutral-400` y
  `--ion-color-medium` redefinidos en `:root.ion-palette-dark`). El gris
  neutro se veía frío y muerto sobre el cristal ámbar (a Sebastián no le
  gustó). No poner otro gris a mano para un texto secundario en oscuro.

El resto de los colores, solo con significado:

| Color | Significa | Ejemplos |
|---|---|---|
| Ámbar | Marca, principal, elegido, pendiente | Agregar regalo, sección actual, "★ Alta", solicitud pendiente |
| Esmeralda | Es tuyo o ya está hecho | "Lo reservaste tú", "Recibido", "Aprobada" |
| Neutro | Estados sin acción y todo lo demás | "Media", "Baja", "Ya lo reservaron", "Ya lo tiene" |
| Rojo | Errores y salidas destructivas | `role="alert"`, `.link-danger`, `color="danger"`, Cerrar sesión |

Azul no se usa. `.notice-info` es neutro, de vidrio. `.notice-warning` es ámbar
y solo sirve para algo que de verdad pide atención.

## 2. Vidrio en modo oscuro, sobre un cielo de estrellas

- **El fondo es uno solo para toda la app**, detrás de todas las pantallas y
  quieto al cambiar de una a otra y al desplazar el contenido. En claro es gris
  (`.app-background`, en el `#main` de `app.ts`). En oscuro es **un cielo de
  noche** (`.starfield`, primer hijo de `ion-app` en `app.ts`, detrás también
  del menú lateral, que en oscuro es casi transparente; `.app-background`
  queda transparente):
  - Casi negro, con **luz natural**: un resplandor ámbar arriba a la izquierda,
    otro más débil abajo a la derecha y una **vía láctea** crema, ancha y
    tenue, en diagonal (`.starfield::before`). Esa luz no se mueve.
  - **Estrellas ámbar en tres capas** (`.stars-far`, `.stars-near`,
    `.stars-glow`): muchas lejanas, chicas y tenues; menos cercanas, algunas
    con halo; y unas pocas ámbar con halo grande que titilan lento. En crema,
    dorado y ámbar, nunca blancas puras.
  - **Se deslizan muy lento hacia la izquierda**, cada capa a su velocidad (las
    lejanas a la mitad), para que el cielo se sienta vivo. Así lo pidió
    Sebastián.
  - Reemplazó al patrón de cosas que se regalan (`patron-regalos.svg`), porque
    tantos íconos recargaban la app; Sebastián lo quería más limpio.
  - **Que no gaste:** el movimiento es solo `transform` sobre capas propias
    (no se vuelve a pintar nada) y va a saltos de medio píxel
    (`steps(2000)`): unas 7 veces por segundo, no 60. Importa porque cada vez
    que el fondo se mueve, el vidrio de encima vuelve a desenfocar. No animar
    `background-position` (repinta todo) ni bajar los `steps` a algo continuo.
    Con menos movimiento (`prefers-reduced-motion`) queda quieto, y el
    navegador lo pausa en una pestaña oculta.
  - Lo arma `scripts/cielo-estrellas.py`: reparte las estrellas al azar (con
    semilla fija) en un cuadro de 1000 px que se repite sin costuras. Cada capa
    mide el ancho de la pantalla más un cuadro y se corre un cuadro entero por
    vuelta, así el lazo no se nota. Para cambiar cuántas hay, su tamaño,
    brillo o color, se edita `CAPAS` y se vuelve a correr.
- Toda página lleva `<ion-content>` a secas: transparente, sin fondo propio ni
  `ion-header`. Deja solo el espacio de las barras y pasa por debajo de su
  vidrio. Un fondo puesto en la página se movería y se apagaría con ella.
- **Barra superior:** una sola para toda la app (`shared/top-bar.ts`, la pone
  `app.ts`), igual que la inferior. Si cada pantalla trae la suya, se crea de
  nuevo al cambiar y la foto parpadea. De vidrio en los dos modos (blanco 72 % o `neutral-950`
  62 %, con `blur(14px)`), sin sombra y con una **línea ámbar tenue** abajo.
- **Tarjetas** (`.card`): blancas en claro. En oscuro, **de cristal fino**:
  apenas un tinte (negro al 14 %) y **sin desenfoque**, así las estrellas se
  ven nítidas a través. Un reflejo en diagonal (`--glass-sheen`, más claro
  arriba a la izquierda), un filo de luz arriba (`--tw-inset-shadow`) y el
  contorno blanco al 11 % le dan el canto. `.notice-info` es igual.
  - El desenfoque servía para borronear los íconos del fondo de regalos, que
    competían con el texto. Las estrellas son puntos chicos y no compiten, y
    sin él el cielo se mueve casi sin costo: cada tarjeta desenfocada se volvía
    a calcular con cada paso de las estrellas. No volver a ponérselo a una
    tarjeta.
  - Antes fueron `neutral-900` al 62 % (grises y apagadas) y después negro al
    22 % con desenfoque; con el cielo, Sebastián las quiso más transparentes.
  - Una tarjeta con resplandor propio lo pone **encima del reflejo**:
    `background-image: radial-gradient(...), var(--glass-sheen)`. Los campos
    dentro de ellas también son translúcidos.
- **No todo va en tarjeta.** En oscuro el cielo ya es la superficie: la tarjeta
  es para lo que se toca (listas, regalos, filas que abren algo), lo que agrupa
  filas (avisos, personas) y los formularios. Lo que solo cuenta quién es
  alguien va directo sobre el cielo: la cabecera de la lista de otra persona y
  el perfil de alguien (`.giver-hero`), sin fondo ni contorno, alineados con lo
  de abajo y con **la luz saliendo de su foto** (un halo ámbar en el
  `app-avatar`, como una estrella más). En claro siguen siendo tarjetas.
- **Lo que flota sí desenfoca:** las barras superior e inferior, los menús y
  los popovers pasan por encima de contenido con texto. Los menús y popovers,
  más opacos (80–88 %, `blur(18px)`). Las hojas y las confirmaciones, en
  cambio, son opacas (ver §6).
- Cuanto más texto hay detrás, más opaco el vidrio. Si al mirarlo se lee lo de
  atrás, está demasiado transparente o el desenfoque no está actuando (ver §10).

## 3. La línea ámbar tenue, el resplandor y la barrita

Son tres recursos que se repiten y amarran la identidad:

- **Línea ámbar tenue** (`color-mix(in srgb, var(--gift-amber) 26–35%, transparent)`,
  1 px): en los bordes de la estructura (bajo la barra superior, entre el menú
  lateral y el contenido, y el contorno del menú de la cuenta). Dentro de una
  superficie, los separadores son neutros (`black/6` o `white/7`).
- **Resplandor ámbar:** un `radial-gradient` que nace arriba a la izquierda,
  detrás de la marca o de tu identidad, y se apaga hacia abajo (10–14 % de
  ámbar). Está en el menú lateral, detrás del logo, y en el menú de la cuenta,
  detrás de tu foto. Uno por superficie, nunca de relleno.
- **Barrita encendida:** marca la fila elegida en una lista vertical de
  destinos u opciones. Son 3 px de ámbar pegados al borde izquierdo, con un
  brillo suave y la animación `menu-bar-in`. La fila va a todo el ancho y sin
  fondo teñido, con texto e ícono en `--accent-text`.
  - En el menú lateral marca la sección actual.
  - En menús desplegables también aparece al pasar el mouse o llegar con el
    teclado (`.ion-focused`).
  - En las **filas que abren otra pantalla dentro de una tarjeta** (personas,
    avisos, el catálogo...) aparece al pasar el mouse o con el
    teclado. Ya está global: basta con que la fila sea `.tappable-row` e hija
    directa de `.card`. Así "esto se abre" se dice igual en toda la app.
  - En una opción destructiva, la barrita es roja (`--bar-color`).
  - Hay que darle `z-index: 1` al `::before` sobre `ion-item`, o el fondo de la
    fila la tapa. Copiar los bloques de `ion-menu.app-menu` o de
    `ion-popover.user-menu` en `tailwind.css`.

## 4. Botones y controles

- **Una acción principal por zona:** `ion-button` sólido (ámbar con texto
  oscuro). Las secundarias van con `fill="outline"` sin `color`, que quedan
  neutras con borde tenue y vidrio en oscuro. Las destructivas usan
  `color="danger"` o `.link-button.link-danger`.
- Sin mayúsculas ni sombra de Material, con radio `lg` y 40 px de alto
  (`--control-height`). Ya está global: no ponerle utilidades de alto ni de
  radio a un `ion-button`.
- **En el teléfono, las secundarias solo con ícono**, para que la principal
  llene la fila: `class="compact-mobile"`, el texto en
  `<span class="button-label">` y `aria-label` en el botón.
- **La acción principal de una pantalla, en el teléfono, va abajo a la
  derecha**, al alcance del pulgar, fija sobre la barra inferior (a Sebastián
  le gustó así):
  - **Agregar algo es un «+» redondo** (`<app-add-button slot="fixed">`,
    `shared/add-button.ts`): en Mis deseos (agrega un regalo, o una lista en
    la pestaña Listas), en una lista propia y en la pestaña Grupos de Amigos
    (crea un grupo).
  - **Lo demás lleva ícono y texto** (`.floating-slot` con
    `.floating-button.has-text`): "Buscar amigos", en Amigos, e "Invitar", en
    un grupo que administras. Solo el «+» se
    entiende sin palabras; una lupa sola se lee como filtrar la lista.
  - Desde `md` la misma acción es un `ion-button` con texto junto al título
    (`max-md:hidden`). Una por pantalla, y ninguna si está vacía: ahí el botón
    va en el estado vacío.

  El menú de administrador (solo mientras se desarrolla) se abre desde la
  tuerca de configuración y aparece abajo a la izquierda; ya no es un botón
  flotante.
- **Un campo con su botón** (completar, copiar): pegados en `.input-group`, no
  lado a lado con espacio. Ver `tailwind.css`.
- Campos, selects, casillas con texto y botones con forma de opción usan
  `.control`: mismo alto, radio y fuente, y 16 px de letra en el teléfono
  (evita el zoom de iOS). Lo elegido (`:checked`, `aria-pressed`) se tiñe de
  ámbar.
- Paginación: `button.control.page-button`, con la actual en ámbar sólido
  (`aria-current="page"`), flechas y la línea "11–20 de 26".
- Áreas táctiles de 40 px como mínimo.

## 5. Tarjetas de regalo y fotos

- **Grilla:** `.gift-grid`. Las columnas dependen del ancho de la lista, no de
  la pantalla, así que el `<main>` lleva `@container`. Son 2 en el teléfono y,
  desde ahí, tantas como quepan hasta un **máximo de 5**; con más espacio, las
  tarjetas crecen en vez de sumar columnas.
- **Tarjeta** (`<app-gift-card>`, `shared/gift-card.ts`; no armar otra): foto **cuadrada** arriba, con la prioridad
  encima en un chip sólido (`.gift-card-priority`, "★ Alta" en ámbar). Abajo,
  la categoría pequeña, el nombre en hasta 2 líneas, las notas en hasta 2
  líneas y el precio al pie (`mt-auto`), con los chips de estado a su lado. Al
  pasar el mouse sube 2 px y su borde se enciende de ámbar. La usan Mis
  regalos, una lista y Lo que vas a regalar. Lo que cambia entre ellas va adentro: un
  chip, junto al precio; un botón, al pie, con el atributo `action`.
- **En qué listas está un regalo** (solo en lo propio): una línea chica bajo el
  precio, con `giftLists()`: el nombre si es una, "En 2 listas" si son más y
  "Sin lista" en ámbar, porque le falta su siguiente paso. A quien mira una
  lista ajena no se le dice nunca en qué otras está.
- **Fotos de producto: siempre completas, nunca recortadas.** Se usa
  `.photo-frame` con dos `<img>` de la misma URL: la primera (`aria-hidden`) es
  el relleno ampliado y borroso, y la segunda la foto en `object-fit: contain`.
  La foto toca los bordes por su lado largo y el resto se llena con ella misma
  borrosa sobre crema. Vale para tarjetas y para miniaturas en hojas.
- **Sin foto:** el regalo del logo, sin sus destellos (`.gift-mark`), sobre
  crema (`bg-amber-50 dark:bg-amber-500/10`, sobre blanco), sin bajarle la
  opacidad. Son dos imágenes, como el logo: cinta oscura sobre fondo claro y
  blanca sobre oscuro, y la clase elige sola. Las saca del logo
  `scripts/marca.py`; si cambia el logo, se vuelve a correr. Nunca una inicial gris.
  Una lista lleva el mismo regalo en un recuadro redondeado
  (`rounded-xl bg-amber-50 dark:bg-amber-500/15`). Las iniciales quedan solo
  para las personas (`app-avatar`).
- **Listas en tarjetas** (`shared/wishlist-card.ts` dentro de
  `.wishlist-grid`, con `role="list"`): Mis deseos, Descubrir y el perfil de
  alguien muestran una lista igual. Arriba su portada (`size-16`) y el nombre;
  debajo la descripción en 2 líneas; al pie, cuántos regalos tiene y sus
  chips. Una columna en el teléfono y tantas de 16rem como quepan; una sola
  lista no se estira.
  - **La portada es automática, nadie la elige:** un mosaico con hasta cuatro
    fotos de sus regalos (`cover`, que arma `Wishlist::loadCovers` en la API).
    Primero los regalos que están solo en esa lista (los que la distinguen de
    las otras) y después los últimos que entraron. Con una foto, la foto sola;
    con dos, mitad y mitad; con tres, una grande a la izquierda y dos chicas;
    cada una completa (`.photo-frame`). Sebastián lo eligió así, en vez de una
    foto que se sube.
  - Sin fotos, el regalo de la marca o, con `withOwner`, la foto de la dueña.
    Con portada y `withOwner`, la foto de la dueña va chica junto a su usuario.
- **Regalar** (`/regalar`, antes Descubrir y Lo que vas a regalar) abre con lo que ya
  prometiste y sigue con a quién regalarle, como **secciones de una misma
  pantalla, no pestañas** (ver §6, "Pestañas o secciones"):
  - Arriba, "Lo que vas a regalar" (`giving-summary.ts`): el amigo secreto si
    ya sabes a quién le regalas, y una tarjeta con las tres cifras (regalos,
    personas, total), para quién y cuándo se suelta la primera reserva (en
    ámbar con 3 días o menos). Toda la tarjeta abre el detalle, `/reservas`
    ("Lo que vas a regalar", una pantalla de más adentro de Regalar). Sin
    nada reservado no aparece. Mientras se busca, se esconde.
  - Después, "Próximos cumpleaños" (`discover/upcoming-birthdays.ts`): los de
    quienes sigues y de tus grupos, de aquí a 60 días, en una **franja que se
    desliza de lado** (`.birthday-strip`) para no empujar las listas. Cada
    persona es una tarjeta chica (`.birthday-card` con `.gift-card`: sube y se
    enciende al pasar el mouse) con su foto, nombre, día y el chip corto
    ("Faltan 9 días", `[short]`); toda la tarjeta abre su perfil. La de hoy
    lleva el borde ámbar (`.is-highlighted`) y el chip "¡Hoy!". Sin
    cumpleaños cerca no aparece; mientras se busca, se esconde.
  - Debajo, el buscador y las listas de otros, en dos secciones con `h2`:
    "De tus amigos y grupos" arriba, con el borde ámbar tenue
    (`[highlighted]`), y "Más listas" debajo. La primera muestra 6 y un botón
    "Ver las N", para no mandar el resto muy abajo, y trae todo lo que puedes
    abrir de quienes sigues, también lo privado que te dieron, y lo público de
    quienes están en tus grupos. Si no hay nada de ellos, no hay secciones ni
    títulos. El borde encendido sin tocar es solo para esto: si se usa en más
    tarjetas, deja de destacar.
- **Chips de estado:** `.status-chip` (neutro: Privada, Pública) y la fecha
  del evento con `<app-event-chip [date]>` (`shared/event-chip.ts`): "Faltan
  12 días" en ámbar mientras falta y en gris cuando pasó, con la fecha completa
  en el `title` (o a la vista con `[withDate]="true"`, en el detalle). Es el
  mismo chip en todas las pantallas: no armar otro con utilidades.
  - El cumpleaños de alguien va en `<app-birthday-chip [birthday]>`
    (`shared/birthday-chip.ts`), con la misma forma y un globo: "14 de marzo ·
    Faltan 85 días". En ámbar solo el último mes (un cumpleaños siempre falta,
    y ámbar todo el año no apura a nadie); el mismo día, "¡Hoy está de
    cumpleaños!".
- Lo que ya no está disponible (recibido, o reservado por otro) va con
  `opacity-60`.
- **En una lista ajena**, cada regalo disponible lleva al pie el botón
  "Lo regalo yo" (`ion-button.gift-card-action`, con contorno: una grilla de
  botones sólidos no deja ver nada). Reserva sin abrir la hoja; el resto de la
  tarjeta abre la hoja con la ficha.
  - **Abre con para quién es, no con el nombre de la lista**: una cabecera
    `.giver-hero` (en claro, una tarjeta con el resplandor desde la foto, sin
    borde encendido; en oscuro, sin tarjeta, con el halo en la foto) con la foto
    grande de la dueña, "Para Bruno" en `--accent-text`, el nombre de la lista
    en `font-display` y la fecha con cuenta regresiva (`app-event-chip`).
    Debajo, una barra de cuánto queda libre de toda la lista: lo tuyo en
    esmeralda, lo de otros en gris y lo libre sin pintar, con la línea "3 de 4
    todavía libres · Tú le llevas 1". Las cifras vienen de la API y al dueño no
    le llegan.
  - **Reservar se celebra**: al tocar "Lo regalo yo", la tarjeta salta un poco y
    se enciende por dentro de esmeralda (`.reserve-celebrate`), su chip "Lo
    reservaste tú" aparece con un salto y la barra avanza. Dura un segundo y
    medio; con menos movimiento, no se anima.

## 6. Menús, hojas y jerarquía de la pantalla

- **Lo principal primero.** Si una pantalla tiene un contenido central (los
  regalos), no lo empujes hacia abajo con cajas secundarias.
  - Las acciones secundarias con mucho contenido van a una **hoja**: por
    ejemplo, Compartir abre `share-sheet.ts` con el enlace y "Quién la ve".
  - Las aclaraciones permanentes van en **una línea con ícono** sobre el
    contenido (la de "No verás si alguien reservó tus regalos..."), no en una
    franja.
- **Listas agrupadas** (Lo que vas a regalar: reservas por persona): lo que agrupa
  es un **encabezado de sección fuera de las tarjetas**, sobre el fondo, con
  foto, `h2` grande y, debajo, un enlace secundario gris (`a.list-link` con
  `chevron-forward`) y el chip de la fecha. Debajo, el contenido del grupo: en
  una tarjeta con filas o, si son regalos, en `.gift-grid` como en una lista.
  Nunca el encabezado como una fila más de la tarjeta: se lee al mismo nivel
  que lo que agrupa. Entre grupos, bastante más espacio que dentro de uno
  (`gap-9`).
- **Resumen arriba, si ayuda a decidir.** Lo que vas a regalar abre con una tarjeta
  de tres cifras (regalos, personas, total aprox.): número en `font-display`
  y su nombre chico debajo, en un `<dl>`. Una cifra que no se puede dar
  completa (faltan páginas, monedas distintas) no se muestra: mejor nada que
  un número equivocado.
- **Poco texto explicativo.** Bajo el título de una pantalla, una frase corta
  como mucho. Lo que vale para toda una sección se dice una vez bajo su título
  (como "Pueden recibir tus listas privadas." en Te siguen), no en cada fila.
- **Las acciones poco frecuentes no compiten con el contenido.** Quitar a un
  seguidor o quitarle el acceso a alguien va en un ícono discreto
  (`fill="clear" color="medium"`, con `aria-label` y confirmación), no en un
  enlace rojo en cada fila. El rojo queda para lo que borra algo de verdad.
- **Ajustes que se prenden o se apagan:** `ion-toggle`, con su explicación en
  una línea a la izquierda (Mi perfil, Privacidad; Escribirlo yo, Compartir
  con el catálogo). La explicación cambia según esté prendido o apagado.
- **Mi perfil** abre con una tarjeta centrada (`.card.profile-hero`, con el
  resplandor ámbar arriba al centro), la foto grande (`size-24`), el nombre en
  `font-display` y el usuario debajo. El cumpleaños se elige ahí con dos
  selects `.control`, día y mes, sin año, opcional y con "Quitar".
- **El perfil de alguien** (`/u/...`) es **un solo bloque** con quién es y
  sus gustos (`.card.giver-hero`, con `@container`): en claro una tarjeta con
  el resplandor detrás de la foto, en oscuro directo sobre el cielo, con el
  halo en la foto (§2). Sebastián pidió no separarlo en varias tarjetas y
  aprovechar el ancho:
  - En el teléfono, la foto (`.profile-photo`, `size-20`) a la izquierda del
    nombre, el usuario, el chip del cumpleaños y el botón; los gustos debajo,
    tras una línea (`.profile-side`).
  - Con la tarjeta desde 42rem (`.profile-split`), dos columnas: la foto
    grande con el nombre y el botón al centro de la suya (15rem), y los gustos
    a la derecha, tras una línea vertical. Sin gustos no hay columna derecha.
  - "Perfil privado" o "público" solo mientras no lo sigues: explica por qué
    hay que pedirlo, y después ensucia.
  - El botón: "Seguir" o "Pedir seguirlo" sólido; ya pedido, "Solicitud
    enviada" con contorno, y siguiéndolo, "Siguiendo" con el visto esmeralda.
    Los dos últimos llevan `chevron-down` y al tocarlos preguntan si retirar la
    solicitud o dejar de seguir (no un enlace subrayado al lado). En tu
    perfil, "Editar mi perfil".
  - **Los gustos** (`shared/tastes-card.ts`): lo que le encanta y lo que
    mejor no primero, después categorías (chips), colores (`.color-dot` con su
    nombre), qué prefiere, tallas, alergias y tiendas; solo lo que llenó, en
    una `<dl>` de dos columnas si cabe (su propio `@container`), con
    `.taste-term` chico y gris arriba de cada valor. En tu perfil, con
    "Editar"; si no llenaste nada, "Cuéntales tus gustos" en su lugar.
  - El cumpleaños, como los gustos, solo si su perfil está abierto para ti
    (la API no los manda si no). Si sus listas están cerradas, un estado vacío
    con el candado debajo.
- **Mis gustos** (`/perfil/gustos`, de más adentro de Mi perfil, que la abre
  con una fila que dice cuánto llenaste): tres tarjetas, de lo más fácil a lo
  más personal. "Lo que te gusta" se toca (categorías como `label.control`,
  colores como `button.control` con `aria-pressed` y hasta 5, y cosas o
  experiencias con radios); "Para acertar" se escribe (te encanta, mejor no,
  alergias, tiendas); "Tallas" al final (polera con botones que se sueltan al
  tocarlos de nuevo, y pantalón, zapatos y anillo en tres campos en fila). Un
  solo Guardar. La dirección de envío no va: se decidió dejarla para después.
  Si la foto es la tuya, lleva el aro encendido (`.user-menu-avatar`)
  y, en Mi perfil, el botón de cámara pegado a ella (`label.avatar-edit` con
  el `input type="file"` adentro).
- **Entrar y crear cuenta** (`/login`, `/registro`): arriba en la tarjeta,
  «Continuar con Google» (`<app-google-button>`, `shared/google-button.ts`):
  botón secundario con contorno y la «G» de Google en sus colores, como pide su
  guía de marca. Debajo, «o con tu correo» entre dos líneas tenues
  (`.or-divider`) y el formulario. Es el mismo botón para entrar y para crear la
  cuenta. Mientras se cambia el código que trajo Google, dice «Entrando con
  Google…» con su spinner.
- **Formularios:** los campos por tema, cada grupo en su tarjeta con un
  `.section-title` arriba (Mi perfil). La acción principal al final, a todo
  el ancho en el teléfono (`w-full md:w-auto`). Dentro de una hoja, los grupos
  van con su título pero sin tarjetas (una tarjeta dentro de otra se ve
  pesada).
- **Agregar un regalo** (`/deseos/nuevo`) es el catálogo: el buscador y sus
  resultados. Escribirlo a mano **no es una pestaña**: a Sebastián le resultaba
  raro, como otra pantalla dentro de la pantalla. Es la hoja «Escribirlo yo»
  (`write-gift-sheet.ts`, `ion-modal.auto-height.tall`), encima del catálogo
  como la ficha de un producto, y se abre con el botón «Escribirlo yo» (abajo
  a la derecha en el teléfono, `.floating-slot`; junto al título en
  escritorio), con el del catálogo vacío, o **pegando un link en el
  buscador**, que la abre ya leyendo la tienda. Pestañas hay solo entrando
  desde una lista con regalos tuyos que sumar: Mis deseos y Del catálogo.
  - Es larga, así que es más alta que las demás hojas y el botón de guardar
    va pegado abajo (`.sheet-footer`), siempre a la vista.
  - En escritorio es ancha (54rem) y va en dos columnas, con `@container`: el
    regalo a la izquierda, y para quien lo compre y en qué listas va a la
    derecha, con una línea tenue entre las dos, y guardar abajo a la derecha.
    Angosta, con una sola columna, quedaba larga y con scroll (Sebastián pidió
    aprovechar el espacio).
  - Cerrarla con algo escrito, también deslizándola hacia abajo, pregunta
    antes («¿Descartar este regalo?», `canLeave`).
- **Completar desde un link** (la hoja Escribirlo yo): arriba el link de la tienda, porque pegarlo llena lo de abajo; justo
  debajo, el nombre, la categoría y el precio (angosto: son pocas cifras) a la
  izquierda, y a su derecha la foto cuadrada (con su esqueleto mientras se lee,
  y si no hay, un recuadro punteado "Agregar foto"). La foto va alineada con
  las cajas, no con sus títulos (`.field-photo`); empezando en el título se
  veía corrida hacia arriba. Es lo más grande que cabe, porque es lo que dice
  si el link trajo el regalo correcto (chica se perdía entre los campos;
  Sebastián la quiso más destacada): con la hoja ancha va de la caja del
  nombre a la del precio, con una sombra suave, y la columna del regalo es algo
  más ancha que la otra; en el teléfono, hasta la categoría. Cambiarla y
  quitarla van sobre ella (`.photo-button`, como en la ficha de un regalo
  tuyo), con texto solo en la hoja ancha.
  **Pegar o arrastrar la foto:** para las tiendas que no dejan leer su página
  (adidas, MercadoLibre), la foto se pone a mano sin descargarla: «Copiar
  imagen» en la tienda y Ctrl+V (o pegar, en el teléfono) en cualquier parte de
  la hoja, o arrastrarla desde la otra pestaña. También sirve el link de una
  foto pegado en el del producto: queda como la foto, sin leerlo como página.
  Mientras se arrastra, el recuadro se enciende con un borde ámbar punteado
  (`.field-photo.is-dropping`), y el recuadro vacío dice «o pégala aquí». Si la
  tienda no dio foto, la línea del link lo dice mientras falte: «Para la foto,
  cópiala en la tienda y pégala aquí.» Al pegar en el nombre o la
  descripción, solo una imagen de verdad va a la foto: un texto se pega como
  texto.
  Al pegar el link del producto se lee solo; el botón
  "Completar" (con contorno y `sparkles-outline`) es para el link escrito, y va
  pegado al campo, como un botón de copiar (`.input-group`: un solo contorno,
  una línea entre los dos y el botón con un fondo apenas más oscuro;
  Sebastián lo pidió así).
  Debajo del link, una sola línea que cambia: qué se puede hacer, "Leyendo la
  página…", y cómo salió, en esmeralda si completó algo (ya está hecho), gris
  si la tienda no deja leer su página y rojo si falló. Nunca pisa lo que la
  persona escribió. La foto de la tienda se ve en el mismo campo de la foto,
  sin leyenda. Sin textos que no aportan (Sebastián lo pidió): los mensajes
  dicen qué pasó y nada más ("Completamos el nombre y la foto."). Lo que borra o saca (Eliminar
  lista, Cerrar sesión) va aparte al fondo, con su propio título, en una
  tarjeta con una línea de qué pasa y el botón `fill="outline" color="danger"`.
- **Elegir entre pocas opciones cuya diferencia importa** (Quién puede verla):
  `label.option-card`, una tarjeta por opción con ícono, nombre y una línea de
  qué significa, y el visto en la esquina al elegirla. Para elegir un valor
  rápido (la prioridad), `label.control` con radio y la explicación debajo.
- **Elegir en qué listas va un regalo** (`<app-list-picker>`,
  `features/gifts/list-picker.ts`): arriba, sola en su fila, la casilla "Todas
  mis listas" (también las que cree después); debajo, una casilla `.control` por
  lista y una línea que dice quién lo verá ("Sin lista, solo tú lo ves."). Es la
  misma en la ficha del catálogo, en Escribirlo yo y en la hoja de un regalo
  propio.
  - "Todas mis listas" viene marcada al agregar desde Mis deseos o el catálogo;
    desde una lista, viene marcada solo esa.
  - Mientras está marcada, las de cada lista se ven **marcadas y bloqueadas**:
    borde punteado, gris y un candado junto al nombre (`label.control:has(:disabled)`
    en `tailwind.css`). Sebastián pidió que se notara que no se pueden tocar. Al
    desmarcarla, quedan todas sin marcar, para elegirlas; y si se marcan todas
    una por una, «Todas mis listas» se vuelve a marcar sola. Así nunca se ven
    las dos cosas a la vez, que no se distinguen (Sebastián lo pidió así).
  - **Con muchas listas**, las casillas se desplazan en su propia caja
    (`.list-picker-options`, de unas cuatro filas), con el borde de abajo
    desvanecido mientras queda algo más; no empujan lo que viene después. Las
    marcadas al abrir van primero (después no se reordenan, para que nada salte
    bajo el dedo) y, desde 7 listas, el título dice cuántas van ("En qué listas
    va · 2 de 28"). En la base de desarrollo Ana tiene 28 listas para probarlo
    (creadas a mano: los seeders no las traen).
  - Guardar sin ninguna lista pregunta antes ("No está en ninguna lista", con
    "Guardar solo para mí" y "Elegir listas", `confirmWithoutList`). En la hoja
    de un regalo propio, solo si antes estaba en alguna.
- **Sumar algo que ya existe** (Agregar regalo desde una lista, pestaña Mis
  regalos): filas con "Agregar", que al tocarlo pasa a "En la lista" sin salir
  de la pantalla, porque se suelen sumar varios. Al final, "Listo". Los que
  están en todas las listas aparecen ya "En la lista"; cada fila en la lista
  lleva una ✕ gris para sacarlo. Al crear una lista se llega aquí directo.
- **Sacar no es eliminar.** "Sacar de esta lista" va en gris y no pregunta: se
  deshace volviendo a agregarlo, y el aviso dice dónde quedó. Salvo si estaba en
  todas las listas: eso no vuelve solo, así que pregunta ("Este regalo ya no va
  a estar en todas tus listas si lo sacas de aquí", `confirmLeavingAll`). "Eliminar regalo"
  va en rojo, pregunta y dice de cuántas listas se quita.
- **Lo que espera respuesta** (Solicitudes, "Por responder"; Amigos, "Quieren
  seguirte" y "Te invitaron"): cada pedido entero, sin cortar, con `app-request-item`
  (`shared/request-item.ts`): foto, "Camila quiere ver «Lista»", una línea
  gris con qué pasa si aceptas, su mensaje como burbuja
  (`rounded-2xl rounded-ss-sm` gris) y debajo Rechazar (con contorno) y
  Aceptar, Aprobar o Unirme (sólido), a medias en el teléfono. La invitación a un
  amigo secreto usa el mismo, con "No participo" y "Participar" (`rejectLabel`,
  `acceptLabel`). Lo ya respondido va aparte, en filas con su chip de estado.
- **Buscar gente** (Amigos): arriba van tus amigos, y buscar es el botón
  "Buscar amigos". Al tocarlo, la búsqueda toma el lugar de la pantalla, con su
  título, el campo ya enfocado y una ✕ para volver. No es una hoja: al abrir un
  perfil y volver, los resultados siguen ahí. El campo va siempre con su título
  a la vista: sin él se leía como un filtro de tu lista. Desde otra pantalla se
  abre con `/amigos?ver=buscar`. Cada resultado dice en qué estás con esa persona y deja
  seguirla ahí mismo, sin abrir su perfil: "Seguir" con contorno, o el chip
  "Solicitud enviada" (ámbar) o "Lo sigues" (esmeralda). Al tocar Seguir, el
  chip cambia en la fila y un aviso corto dice qué pasa ahora.
- **Grupos** (Amigos, tercera pestaña): cada grupo es una fila con el ícono de
  personas en un recuadro ámbar (como el regalo de una lista, para no
  confundirlo con alguien), cuántos son y si lo administras; si hay un amigo
  secreto en curso, un chip ámbar con el regalo debajo ("Amigo secreto · Faltan
  15 días"). Adentro (`/grupos/:id`) hay dos pestañas: Listas, con las tarjetas
  de Descubrir, e Integrantes. Lo que solo puede quien administra (Invitar,
  Configurar, sacar a alguien, organizar un amigo secreto) no se le muestra al
  resto. Quién administra se elige en Configurar con un `ion-toggle` por persona.
- **Amigo secreto: destacado, no en una pestaña.** Es lo más esperado del grupo
  en esos días, y en una pestaña quedaba a cuatro toques y se leía como un
  trámite (a Sebastián no le gustó). Va arriba de las pestañas del grupo
  (`secret-santas-section.ts`):
  - Cada uno en curso es una tarjeta `.santa-card` (`secret-santa-card.ts`), con
    el borde ámbar tenue y el resplandor desde el regalo: "AMIGO SECRETO" chico en
    ámbar, el nombre en `font-display`, la fecha y el presupuesto en chips, las
    fotos de quienes participan encimadas y un solo botón sólido con lo que toca
    hacer ahora (Participar, Ir al sorteo, Descubre a quién le regalas). Si no
    hay nada que hacer, una línea con el visto esmeralda. Toda la tarjeta abre el
    detalle. Dos en curso van lado a lado en escritorio.
  - Sin ninguno, quien administra ve una tarjeta chica "Organiza un amigo
    secreto"; el resto, nada. Los ya pasados quedan como enlaces chicos debajo
    ("Anteriores: «Navidad 2025»").
  - El detalle (`/grupos/:id/amigo-secreto/:santa`) abre con los tres pasos
    (`.steps`: Responden → Sorteo → Intercambio; hecho en esmeralda, el de ahora
    en ámbar, lo que falta en gris). Después del sorteo, a quién te tocó
    **empieza tapado**: un regalo grande que se sacude cada tanto y dice "Toca el
    regalo para abrirlo". Al tocarlo se sacude, se infla y desaparece, y en su
    lugar salta la persona (foto, nombre, "Ver su lista" sólido) con un
    "Ocultar" para taparlo de nuevo. Se mira con gente alrededor. Antes del
    sorteo, una tarjeta "¿Participas?". Debajo, la lista que eliges para quien te
    saque (un select `.control`, que se guarda al elegir), el sorteo para quien
    administra (deshabilitado con menos de tres) y quiénes participan, sin decir
    nunca a quién le tocó a cada uno.
  - Fuera del detalle nunca se escribe a quién te tocó: en Lo que vas a regalar, arriba
    de las reservas, cada uno en curso es una fila "Ya sabes a quién le regalas"
    con la cuenta regresiva.
- **Entrar por un enlace** (`/g/:token`, `group-link.page.ts`): una tarjeta
  `.profile-hero` con el nombre del grupo y qué pasa al unirse. No une a nadie
  hasta tocar Unirme.
- **Compartir tu perfil** (Amigos): con el menú de compartir del teléfono
  (`navigator.share`) si existe, y si no, se copia el enlace con un aviso.
  Va arriba, junto al título, y también como acción del vacío de "Te siguen":
  es lo que hace que alguien llegue a seguirte.
- **Avisos:** agrupados por día (Hoy, Ayer, Esta semana, Antes, con
  `dayGroup`), cada uno con el ícono de la sección adonde lleva
  (`noticeIcon`) en un círculo: ámbar si no está leído, gris si sí. Sin leer
  también va en negrita y con un punto junto a la hora: no solo el color. El
  de un cumpleaños (`kind: birthday-coming`) lleva el globo en vez del ícono
  de Amigos: una semana antes y el mismo día, a quienes siguen a esa persona
  y a sus grupos.
- **Hojas** (`ion-modal.auto-height` con `.modal-body`): en el teléfono suben
  desde abajo (`breakpoints [0, 1]`) y en escritorio son una tarjeta de 28rem.
  Arriba llevan un `h2` y el botón de cerrar (`fill="clear" color="medium"`).
  Con un formulario largo, `.tall` y el botón de guardar en `.sheet-footer`.
  - **Su fondo**, con el lenguaje del menú de la tuerca: el resplandor ámbar
    arriba a la izquierda, detrás del título, y un contorno ámbar tenue
    (`--sheet-glow`, `--sheet-shadow`). En oscuro, en vez del gris frío de
    Ionic, un casi negro cálido, el del cielo (`--sheet-bg`), apenas más claro
    arriba, con un filo de luz en el borde; con el gris se leían como una
    ventana de otro sistema (Sebastián lo notó). Opacas, sin vidrio: llevan
    formularios, y el vidrio de un modal no desenfoca bien con la animación de
    Ionic. Los campos de adentro, algo translúcidos. El pie pegado usa
    `--sheet-bg`, así no se nota el corte.
  - **Las confirmaciones** (`notify.ts`, `ion-alert`) llevan el mismo fondo,
    esquinas de tarjeta, el título en Fredoka y botones sin mayúsculas:
    «Cancelar» en gris, lo destructivo en rojo y lo que confirma en
    `--accent-text`.
- **La hoja de un regalo mío** (`my-gift-sheet.html`): la foto manda, porque
  es lo que más se reconoce de un regalo (Sebastián pidió darle protagonismo).
  - En el teléfono va arriba, a todo el ancho y apaisada (`.gift-hero-photo`,
    4:3; sin foto, más baja), con cerrar encima; el nombre, la categoría y el
    precio, debajo.
  - **Las listas van después de lo que se cambia siempre** (cómo lo llamas,
    las notas, la prioridad), porque pueden ser muchas y empujaban todo hacia
    abajo (Sebastián lo pidió así). En el teléfono, al final, antes de Ya lo
    recibí y Eliminar. En escritorio (la hoja es ancha, `.tall`): arriba, la
    foto cuadrada a la izquierda, con Ya lo recibí, Sacar y Eliminar debajo, y
    el nombre y los campos a la derecha; abajo, a todo el ancho y tras una
    línea tenue, las listas, varias por fila, con `[fill]`: su caja crece con
    el alto de la pantalla, hasta 13rem. Bajo la foto quedaban en una columna
    angosta y el lado derecho se veía vacío.
  - Cambiar y quitar la foto van sobre ella, abajo a la derecha, en
    `.photo-button`: vidrio oscuro con texto blanco, que se lee sobre una foto
    clara u oscura. Sin foto, el regalo va sobre crema también en modo oscuro
    (`.photo-frame`), como en la tarjeta, y si la ficha es tuya todo el
    recuadro (punteado) sube una.
  - Guardar queda pegado abajo (`.sheet-footer`), a todo el ancho en el
    teléfono.
- **Las secciones son cuatro y tu perfil**, definidas en `shared/navigation.ts`
  (`SECTIONS` y `PROFILE`): Mis deseos, Regalar, Amigos y Notificaciones, esta
  última siempre al final. Cada una es un trabajo distinto: lo que pides, lo
  que regalas, tu gente y lo que te espera. Antes de sumar una sección nueva,
  busca dentro de cuál cabe: así tus listas viven dentro de Mis deseos,
  Personas dentro de Amigos, como buscador, lo reservado dentro de Regalar, y
  Avisos y Solicitudes dentro de Notificaciones.
- **Pestañas o secciones.** Las pestañas (`app-segmented`) son para ver cosas
  del mismo tipo de otra forma o con otro filtro (Deseos y Listas, Avisos y
  Solicitudes). Dos trabajos distintos no van en pestañas: van como secciones
  de una pantalla, lo urgente o lo prometido arriba y resumido, con su detalle
  a un toque (Regalar). Así lo pidió Sebastián.
- **En el teléfono, barra inferior** (`shared/tab-bar.ts`), como la de Tenpo.
  - Es de vidrio, con la línea ámbar tenue arriba.
  - Orden: Mis deseos, Regalar, **tu foto al centro**, Amigos y Notificaciones
    (`TAB_ORDER`). Tu foto va sin texto, más grande y sobresaliendo un poco,
    como el botón central de Tenpo, y abre Mi perfil. Lleva el aro con
    separación, tenue, que se enciende de ámbar cuando estás en tu perfil.
    Al ir a tu perfil, la barrita **se desliza hasta el centro** como a
    cualquier sección y **pasa por detrás de tu foto**; justo cuando llega, se
    apaga y la foto se ilumina: el aro se enciende y un halo ámbar **sube
    desde abajo** y queda vivo. Al salir, la barrita sale de detrás de la foto
    hacia la sección elegida. Así lo pidió Sebastián.
    - El halo son dos capas cónicas borrosas con luces **desparejas** (una
      ancha, una chispa angosta, una tenue, a distancias distintas), que giran
      en sentido contrario a tirones (frenan y aceleran) y respiran a ritmos que
      no calzan. Con tres luces iguales y parejas se notaba el dibujo y no
      gustaba.
    - Si la barrita llegó deslizándose, el brillo la espera (`.after-slide`,
      `--halo-wait`); al entrar directo a tu perfil, brilla de una.
  - La sección actual lleva la barrita encendida en el borde de arriba, y su
    ícono y texto en ámbar, sin negrita: en negrita el texto salta y no cabe.
  - El globito suma los contadores de la sección.
  - Se ve en todas las pantallas con sesión. En las de más adentro (una lista,
    un perfil, editar) sigue encendida la sección desde la que se llegó
    (`shared/current-section.ts`), y tocarla vuelve a ella. El menú lateral
    marca lo mismo.
  - La barrita es una sola y se desliza hasta la sección elegida.
  - El menú lateral se apaga en el teléfono, así que el ☰ desaparece solo.
- **Desde `md`, menú lateral:** solo para navegar. Lleva el logo y las mismas
  cuatro secciones, nada más. Ancho fijo de 15rem. Los ajustes no van ahí: son
  la tuerca. Se probó llevar las secciones a la barra superior
  (sin menú lateral) y a Sebastián no lo convenció: el menú lateral se queda.
- **Desde `md`, tú arriba a la derecha** (`.top-bar-profile`, en `top-bar.ts`):
  tu foto con el aro con separación, después de la tuerca, del alto de los
  controles. Abre Mi perfil directo, como tu foto al centro de la barra
  inferior, que en escritorio no se ve. El aro es tenue, ámbar suave al pasar el
  mouse y encendido cuando estás en tu perfil (o en Mis gustos), donde además
  brilla con el mismo halo de la barra inferior, más chico. Antes iba al pie del
  menú lateral: en una pantalla alta quedaba sola al fondo, lejos de donde se
  mira; arriba a la derecha es donde se busca «lo mío» en la web (Sebastián lo
  eligió entre tres propuestas). En el teléfono no va.
- **Pestañas dentro de una pantalla** (`<app-segmented>`, `shared/segmented.ts`):
  texto sin caja sobre una línea tenue, y la actual en ámbar con la barrita
  encendida debajo, que se desliza hasta la otra al cambiar (la de la barra
  inferior, abajo en vez de arriba). Sin cajas se leen como pestañas y no
  como botones sueltos. La barrita la pone el CSS solo, según cuál esté
  elegida: no hace falta marcarla en el HTML.
  - Las usan Mis deseos, Amigos, un grupo, Notificaciones y Agregar regalo
    (desde una lista). Siempre ese componente: no escribir `.segmented` a mano
    en una pantalla.
  - Con tres pestañas, los textos son cortos y sin ícono, para que quepan en
    el teléfono. Las tres de Amigos caben justo, con su número y el globito,
    en 360 px.
  - **Cambiar de pestaña es inmediato**: no navega, no carga y no muestra
    esqueleto. Las dos son parte de la misma pantalla, que carga todo al
    entrar. Si cada una es grande, va en su propio componente y se esconde con
    `[hidden]` (Notificaciones: `notices-panel.ts` y `requests-panel.ts`; Mis
    regalos: `gifts-panel.ts` y `wishlists-panel.ts`).
  - Nada salta al cambiar: si un botón del título es de una sola pestaña, la
    fila guarda su alto.
  - Para abrir una desde afuera (un aviso), la pantalla la recibe por la
    dirección: `/amigos?ver=te-siguen`, `/amigos?ver=grupos`, `/avisos?ver=solicitudes`,
    `/regalos?ver=listas`.
  - Nunca `.control` en una pestaña (le vuelve a poner caja) ni
    `ion-segment`: sus mayúsculas y su raya son de Android.
- **Flecha de volver:** la muestra la barra superior en las pantallas de más
  adentro. Aparece con suavidad mientras el ícono del logo se corre para dejarle
  espacio, y al salir vuelve a su lugar (a Sebastián le gustó así). Vuelve a la
  pantalla anterior, tal como quedó; al recargar, a la que está por encima
  (`parentOf` en `top-bar.ts`). Una pantalla nueva de más adentro se agrega ahí.
- **Configuración: la tuerca** a la derecha de la barra superior
  (`settings-menu.ts`). Abre un menú con lo que es de la app y no de tu perfil:
  el modo claro u oscuro, el menú de administrador (solo mientras se
  desarrolla) y, al final y en rojo, Cerrar sesión. Tu perfil no está ahí: es
  tu foto al centro de la barra inferior y, en escritorio, tu foto a la derecha
  de la tuerca. Navegar y configurar no se mezclan.
- **Títulos de sección:** `.section-title`, con la cuenta tras un punto medio
  ("Regalos · 26", "Te siguen · 0"), nunca entre paréntesis.
  Aclaraciones: `.hint`. Texto secundario:
  `text-sm text-neutral-500 dark:text-neutral-400`.

## 7. Marca: logo, ícono y avatares

- **La marca se llama starwish**, en minúsculas (antes, tinamo; Sebastián la
  cambió cuando el fondo pasó a ser un cielo). Son dos piezas distintas, que
  no van juntas:
  - **El nombre** («starwish», con la «a» trazada en ámbar, una estrella ámbar
    sobre la «i» y un trazo ámbar debajo, como una estrella fugaz): en el menú
    lateral (`.app-logo`), al entrar y al crear cuenta (`.login-logo`). Dos
    archivos, con las letras crema o casi negras, elegidos con `theme.isDark()`:
    `[src]="theme.isDark() ? 'starwish-sobre-oscuro.png' : 'starwish-sobre-claro.png'"`,
    con `alt="starwish"`. La fuente es `marca/logotipo-sobre-oscuro.png`; la
    versión para fondos claros la saca `scripts/marca.py` de esa misma.
  - **El ícono** (el regalo ámbar con su cinta, sin destellos ni estrella): en
    la barra superior, en lo que no tiene foto (`.gift-mark`) y, sobre el «crema cálido» del kit (`#FBF9F4`), como ícono de la
    app (la pantalla de inicio del iPhone) y en la pestaña del navegador,
    dentro de un cuadrado redondeado: sin él, la cinta oscura se perdía en las
    pestañas oscuras. El ícono de la app sale de `marca/simbolo-regalo.png`,
    que alcanza para los 512 px de Android y los 1024 de las tiendas.
  - **La guía de la marca es `marca/kit-de-marca.png`**, de cuando se llamaba
    tinamo: el nombre ya no vale, lo demás sí. Trae el nombre en sus dos
    versiones, el regalo como símbolo principal (ícono de la app, avatar de
    redes y favicon), la «t» con cinta como alternativa que no se usa y la
    paleta. Se eligió el regalo y no la «t» porque el nombre no dice de qué es
    la app: el ícono tiene que decir «regalos», y la «t» a 32 px ya no lo dice.
    Queda una diferencia sin decidir: el ámbar del kit es `#FF9F00` y el de la
    app, `#f59e0b`.
  - En los textos de la interfaz, «starwish» (“Únete a «Navidad» en starwish”).
    "wishlist" y "whishlist" quedan solo en el código (carpetas, clases, claves
    guardadas, `APP_NAME`, que nombra los contenedores de Docker): no los
    propagues a textos nuevos.
  - Todo lo que sale de una fuente lo genera
    `scripts/marca.py` (el nombre para cada fondo, el regalo sin destellos, el
    favicon y el ícono del iPhone, en medio segundo): si cambia una fuente en `marca/`, se vuelve
    a correr.
- **El ícono en la barra superior, sin el nombre de la pantalla**: el
  regalo con su cinta, sin destellos (`.top-bar-icon`, `icono-sobre-*.png`,
  elegido con `theme.isDark()`). Reemplazó al regalo plano del
  patrón, a pedido de Sebastián, y después perdió los destellos del logo
  anterior, que tampoco le gustaban. El nombre de la pantalla va en el `h1`
  del contenido, que toda pantalla tiene que llevar.
  - Lo genera `scripts/marca.py`, igual que el `.gift-mark`.
- **Fuentes, redondeadas como el logo** (definidas en `tailwind.css`, junto
  al color de marca):
  - **Nunito** para todo el texto: es la `--ion-font-family` y `font-sans`.
  - **Fredoka** (`font-display`) para los títulos: el `h1` de cada pantalla
    y los `h2` de hojas, estados vacíos y encabezados de grupo ya la toman
    solos. También para un número que hace de título, como los del resumen de
    Lo que vas a regalar. No para `.section-title` ni para el texto de las tarjetas.
  - Vienen de `@fontsource-variable/*`, cargadas en `angular.json`: funcionan
    sin conexión y no avisan a Google de quién abre la app. Para cambiar una,
    se cambia el paquete y el nombre en `@theme`.
- **Avatares** (`app-avatar`): foto o iniciales. Cuando el avatar es un botón,
  o es "tú", lleva un **aro con separación**: 2 px de espacio entre la foto y el
  aro, que se enciende de ámbar al pasar el mouse o con lo que abre activo. Ver
  `.tab-bar-avatar` y `.user-menu-avatar`. El espacio hace que el aro se lea
  como marco con cualquier foto.

## 8. Movimiento

Solo `transform` y `opacity`, con las clases de `animations.css` y las curvas
`--ease-out` o `--ease-spring`:

| Clase | Cuándo |
|---|---|
| `.enter-up` | Bloques y filas que entran. En listas con `[style.--i]`, limitado a 10, para el escalonado |
| `.enter-down` | Avisos que aparecen arriba |
| `.pressable` | Todo lo que se toca: se hunde un poco |
| `.icon-float` | El ícono de un estado vacío |
| `menu-bar-in` | La barrita encendida al aparecer |

- El hover que mueve cosas va dentro de `@media (hover: hover)`, porque en el
  teléfono quedaría pegado después de tocar.
- `animations.css` ya respeta `prefers-reduced-motion`.
- Al cambiar de pantalla, la animación por defecto es el **fundido**
  (`core/transitions/`); el menú de administrador permite probar otras, hasta
  cerrar la pestaña. En
  todas se anima solo el contenido. Como las páginas son transparentes, la que
  entra no tapa a la que sale: una animación nueva tiene que hacer desaparecer a
  una y aparecer a la otra (lo comprueba `page-transitions.spec.ts`).
- Entre las secciones de la barra inferior, el contenido **se desliza hacia el
  lado** en que está la otra en la barra (`SECTION_SLIDE`, que pide
  `tab-bar.ts`), también con el atrás del teléfono. Las barras y el
  cielo del fondo quedan quietos. Desde una pantalla de más adentro también se
  desliza, según su sección. En escritorio o si la persona pidió menos
  movimiento, no. Las pestañas dentro de una sección (`.segmented`) tampoco:
  solo su barrita.
- Si hay datos y se recarga una parte (por ejemplo, al cambiar de página), esa
  parte baja a `opacity-60` con `aria-busy` en vez de volver al esqueleto.

## 9. Estados de carga y vacíos

- **Carga:** `ion-skeleton-text animated` con la forma real, sea la grilla de
  tarjetas cuadradas o las filas.
- **Vacío:** tarjeta centrada con un ícono en círculo ámbar suave
  (`bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300`,
  `.icon-float`), un `h2`, una frase de qué hacer y el botón con la acción.
  También para "no existe", "enlace roto" y "lista privada": nunca el círculo
  gris. Si una pantalla tiene varias secciones y todas están vacías, un solo
  estado vacío en vez de una tarjeta vacía por sección; si solo algunas lo
  están, esas no se muestran.

## 10. Trampas de Ionic ya resueltas

- **El vidrio de un popover o modal no desenfoca.** Ionic deja "llena" su
  animación de opacidad al abrir, y mientras exista Chrome corta lo que ve
  `backdrop-filter`. Al abrirse (`didPresent`), fijar el estado final y soltar
  la animación: ver `settle()` en `shared/settings-menu.ts`.
- **El vidrio tampoco desenfoca mientras su pantalla se apaga o aparece**
  (opacidad, recorte o desenfoque en la página). Durante la animación la página
  lleva `.page-fading`. Desde que las tarjetas no desenfocan (§2), ninguna
  regla la usa; si una superficie de vidrio que desenfoque vuelve a vivir
  dentro de una pantalla, ahí se la deja opaca.
- **Ni dentro de algo que se apaga o aparece.** Si un ancestro tiene opacidad
  menor que 1, el vidrio solo desenfoca lo que hay dentro de ese ancestro, y las
  estrellas del fondo se ven nítidas a través de la tarjeta (se notaba al cambiar
  rápido de pantalla, mientras las tarjetas entraban). La opacidad de la tarjeta
  misma sí funciona. Por eso, en modo oscuro, un `.enter-up`, `.enter-down`,
  `.enter-pop` o `.leave-fade` con vidrio adentro solo se mueve, y son sus
  `.card` y `.notice-info` las que aparecen o se apagan (`animations.css`). Ya
  está global; lo que no cubre es un `opacity-*` fijo sobre algo con vidrio
  adentro: ponlo en la tarjeta misma.
- **Las variables de Ionic no cambian.** Ionic las define con clases, que le
  ganan a una regla de solo elemento. Prefijar con `:root` (como en
  `:root ion-split-pane`) o con la clase del modo (`ion-header.header-md`).
- `ion-button` mueve su `aria-label` al botón interno. Para encontrarlo desde
  un script, buscar por el ícono o por el texto.
- Los estilos de afuera le ganan a `::slotted`, así que
  `ion-button.algo ion-icon { margin: 0 }` funciona.

## 11. Accesibilidad y textos

- Foco visible en todo lo que se toca, con un contorno de 2 px en
  `--accent-text`.
- `aria-label` en español en todo botón sin texto visible, y
  `aria-hidden="true"` en íconos y decoración. En menús: `role="menu"` y
  `menuitem`, `aria-haspopup` y `aria-expanded` en el disparador, y
  `aria-current="page"` en lo actual.
- Los textos de la interfaz van en español de Chile, tuteando, cortos y
  concretos.

## Revisar antes de terminar

- [ ] ¿Se ve bien en **modo claro y oscuro**, en el **teléfono (~420 px)** y en
      **escritorio (~1280 px)**?
- [ ] ¿El ámbar marca solo lo principal, lo elegido o lo encendido? ¿Los textos
      ámbar usan `--accent-text` y los rellenos ámbar llevan texto oscuro?
- [ ] ¿En modo oscuro las superficies nuevas son de vidrio, y se lee bien lo que
      tienen encima?
- [ ] ¿La página lleva un `h1`, y no trae barra ni fondo propios? Si es
      de más adentro, ¿tiene la flecha de volver?
- [ ] ¿Hay una sola acción principal por zona? ¿Las secundarias se compactan en
      el teléfono?
- [ ] ¿Las fotos se ven completas (`.photo-frame`) y lo que no tiene foto lleva
      el regalo sobre crema?
- [ ] ¿Hay esqueleto con la forma real, estado vacío con acción, `.pressable` y
      entradas de `animations.css`?

Para comprobarlo con capturas reales, sigue la sección siguiente.

## Comprobar con capturas

`scripts/capturas.mjs` abre Chrome sin ventana, entra con un token y saca una
captura por cada combinación de ruta, ancho y modo. Puede, además, pasar el
mouse sobre algo (para ver la barrita o un borde encendido) y tocar algo (abrir
un menú, una hoja...), y saca una captura más por cada cosa. Los pasos:

```bash
# 1. Un token para un usuario de prueba de los seeders (ver HANDOFF.md):
TOKEN=$(docker compose exec -T app php artisan tinker --execute \
  'echo App\Models\User::where("email","ana@whishlist.test")->first()->createToken("capturas")->plainTextToken;')

# 2. Las capturas (carpeta de salida en el scratchpad de la sesión):
node .claude/skills/diseno-wishlist/scripts/capturas.mjs --token="$TOKEN" \
  --out=<carpeta> --paths=/listas/1,/perfil --widths=420,1280 --themes=oscuro,claro \
  [--hover='.card > .tappable-row'] [--click=.settings-trigger] [--scroll=300] \
  [--scroll-modal=600] [--height=1000]

# 3. Revocar el token al terminar:
curl -s -X DELETE localhost:8080/api/v1/tokens/current \
  -H "Authorization: Bearer $TOKEN" -H 'Accept: application/json'
```

Mira las capturas antes de dar algo por terminado. Ahí se notan cosas que el
código no muestra: un vidrio que no desenfoca, un texto ámbar ilegible en modo
claro, una barra que tapa el contenido.

Ningún producto de prueba trae foto. Para revisar tarjetas con imágenes, sube
una foto a una ficha propia con `PUT /api/v1/products/{id}/image` y quítala al
terminar.
