"""
Las piezas de la marca que salen de otras: el nombre «starwish» para cada fondo, el regalo sin
destellos y los íconos del navegador. Las fuentes están en .claude/skills/diseno-wishlist/marca/:

- kit-de-marca.png: la guía de la marca, de cuando se llamaba tinamo. No se lee de aquí, pero de ahí
  salen el crema y la proporción del ícono de la app y del favicon («símbolo principal»: el regalo
  sobre crema), que siguen valiendo.
- logotipo-sobre-oscuro.png: el nombre, «starwish», con las letras crema (para fondos oscuros), la
  «a» con un trazo ámbar, una estrella ámbar sobre la «i» y un trazo ámbar debajo, en 1024 px y
  sobre transparente. Sale recortado y achicado. La versión para fondos claros sale de la misma:
  las letras crema pasan a casi negras y lo ámbar queda igual.
- logotipo-tinamo-sobre-*.png: el nombre anterior, «tinamo». No se usa.
- simbolo-regalo.png: el símbolo principal del kit, el regalo con su cinta oscura, en 1024 px. Sin
  su estrella, es el ícono de la app (el del iPhone) y el de la pestaña del navegador.
- simbolo-t.png: la «t» con cinta, la alternativa del kit. No se usa.
- logo-wishlist-sobre-*.png: el logo anterior. De ahí sale el regalo de lo que no tiene foto
  (.gift-mark) y el de la barra superior, en sus dos cintas, oscura y blanca, que el símbolo nuevo no
  trae: la pieza más grande de la izquierda, sin los destellos, que son piezas sueltas.

    python3 .claude/skills/diseno-wishlist/scripts/marca.py

Volver a correrlo si cambia alguna fuente.
"""

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

RAIZ = Path(__file__).resolve().parents[4]
FUENTES = Path(__file__).resolve().parents[1] / 'marca'
PUBLICO = RAIZ / 'app' / 'public'
# Junto a tailwind.css, que las enlaza con url(): así el build las empaqueta.
ESTILOS = RAIZ / 'app' / 'src'

VISIBLE = 10  # Alfa desde el que un píxel cuenta como parte del dibujo.
# El «crema cálido» del kit de marca (#FBF9F4): el fondo del ícono de la app y del favicon.
CREMA = (251, 249, 244)
# Las letras del nombre sobre fondos claros: el neutral 900 de la app (#1c1917).
TINTA = (28, 25, 23)
# Aire alrededor del regalo en el ícono, como en el kit: el regalo ocupa cerca de tres cuartos.
MARGEN_ICONO = 0.13
# Alto del nombre en el archivo: el doble de lo más grande que se muestra (en la pantalla de entrar).
ALTO_NOMBRE = 240


def recortado(imagen: Image.Image) -> Image.Image:
    alfa = imagen.getchannel('A').point(lambda a: 255 if a >= VISIBLE else 0)
    return imagen.crop(alfa.getbbox())


def regalo(logo: Image.Image) -> Image.Image:
    """La pieza más grande de la izquierda del logo (hasta la primera columna vacía)."""
    ancho, alto = logo.size
    px = logo.load()
    vacia = lambda x: all(px[x, y][3] < VISIBLE for y in range(alto))
    corte = next(x for x in range(ancho // 5, ancho) if vacia(x))

    vistos: set[tuple[int, int]] = set()
    mayor: list[tuple[int, int]] = []
    for x0 in range(corte):
        for y0 in range(alto):
            if (x0, y0) in vistos or px[x0, y0][3] < VISIBLE:
                continue
            pieza, cola = [], deque([(x0, y0)])
            vistos.add((x0, y0))
            while cola:
                x, y = cola.popleft()
                pieza.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        n = (x + dx, y + dy)
                        if (
                            0 <= n[0] < corte
                            and 0 <= n[1] < alto
                            and n not in vistos
                            and px[n][3] >= VISIBLE
                        ):
                            vistos.add(n)
                            cola.append(n)
            if len(pieza) > len(mayor):
                mayor = pieza

    salida = Image.new('RGBA', logo.size, (0, 0, 0, 0))
    destino = salida.load()
    for punto in mayor:
        destino[punto] = px[punto]
    return salida.crop(salida.getbbox())


def sin_piezas_sueltas(imagen: Image.Image) -> Image.Image:
    """
    Solo la pieza más grande (el regalo, con su cinta y su moño), sin la estrella ni nada suelto. Las
    piezas se separan por lo bien opaco; el borde suave de la grande (su antialias y su brillo) se
    conserva ensanchándola unos píxeles.
    """
    chica = imagen.resize((imagen.width // 4, imagen.height // 4), Image.LANCZOS)
    px = chica.load()
    vistos: set[tuple[int, int]] = set()
    mayor: list[tuple[int, int]] = []
    for x0 in range(chica.width):
        for y0 in range(chica.height):
            if (x0, y0) in vistos or px[x0, y0][3] < 128:
                continue
            pieza, cola = [], deque([(x0, y0)])
            vistos.add((x0, y0))
            while cola:
                x, y = cola.popleft()
                pieza.append((x, y))
                for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if (
                        0 <= n[0] < chica.width
                        and 0 <= n[1] < chica.height
                        and n not in vistos
                        and px[n][3] >= 128
                    ):
                        vistos.add(n)
                        cola.append(n)
            if len(pieza) > len(mayor):
                mayor = pieza

    mascara = Image.new('L', chica.size, 0)
    for punto in mayor:
        mascara.putpixel(punto, 255)
    mascara = mascara.filter(ImageFilter.MaxFilter(5)).resize(imagen.size, Image.NEAREST)
    salida = Image.new('RGBA', imagen.size, (0, 0, 0, 0))
    salida.paste(imagen, (0, 0), mascara)
    return recortado(salida)


def en_cuadrado(imagen: Image.Image, lado: int, margen: float, fondo=(0, 0, 0, 0)) -> Image.Image:
    """Centrada en un cuadrado de `lado`, dejando `margen` (fracción del lado) a cada borde."""
    util = round(lado * (1 - 2 * margen))
    escala = util / max(imagen.size)
    chica = imagen.resize(
        (round(imagen.width * escala), round(imagen.height * escala)), Image.LANCZOS
    )
    cuadro = Image.new('RGBA', (lado, lado), fondo)
    cuadro.alpha_composite(chica, ((lado - chica.width) // 2, (lado - chica.height) // 2))
    return cuadro


def guardar(imagen: Image.Image, ruta: Path) -> None:
    imagen.save(ruta, optimize=True)
    print(ruta.relative_to(RAIZ), imagen.size)


def sobre_claro(nombre: Image.Image) -> Image.Image:
    """
    Las letras crema, casi negras (el neutral 900 de la app); lo ámbar, igual. Lo que tiene color
    (el ámbar) se distingue por su croma, y los bordes entre los dos se mezclan en proporción.
    """
    salida = nombre.copy()
    px = salida.load()
    for y in range(salida.height):
        for x in range(salida.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            ambar = min(max((max(r, g, b) - min(r, g, b) - 30) / 90, 0), 1)
            px[x, y] = (
                round(r * ambar + TINTA[0] * (1 - ambar)),
                round(g * ambar + TINTA[1] * (1 - ambar)),
                round(b * ambar + TINTA[2] * (1 - ambar)),
                a,
            )
    return salida


# El nombre, para cada fondo. Los píxeles casi invisibles del original (restos sueltos) se borran.
nombre = Image.open(FUENTES / 'logotipo-sobre-oscuro.png').convert('RGBA')
nombre.putalpha(nombre.getchannel('A').point(lambda a: a if a >= VISIBLE else 0))
nombre = recortado(nombre)
nombre = nombre.resize(
    (round(nombre.width * ALTO_NOMBRE / nombre.height), ALTO_NOMBRE), Image.LANCZOS
)
guardar(nombre, PUBLICO / 'starwish-sobre-oscuro.png')
guardar(sobre_claro(nombre), PUBLICO / 'starwish-sobre-claro.png')

# El símbolo principal, sin su estrella: a 16 px sería un punto suelto.
simbolo = sin_piezas_sueltas(Image.open(FUENTES / 'simbolo-regalo.png').convert('RGBA'))

# El regalo sin destellos de lo que no tiene foto, en sus dos cintas.
regalos = {
    fondo: regalo(Image.open(FUENTES / f'logo-wishlist-sobre-{fondo}.png').convert('RGBA'))
    for fondo in ('claro', 'oscuro')
}
for fondo, imagen in regalos.items():
    guardar(imagen, ESTILOS / f'regalo-sobre-{fondo}.png')
    # El mismo, en la barra superior (top-bar.ts, un <img>, por eso va en public). Antes llevaba los
    # destellos del logo; sin ellos se lee como el ícono de la app.
    guardar(imagen, PUBLICO / f'icono-sobre-{fondo}.png')

# La pestaña del navegador: como en el kit, el regalo sobre un cuadrado crema redondeado. Sin el
# cuadrado, la cinta oscura se perdía en las pestañas oscuras. Sin destellos: a 16 px serían puntos
# sueltos. Se dibuja grande y el .ico lo achica.
LADO_FAVICON = 256
favicon = Image.new('RGBA', (LADO_FAVICON, LADO_FAVICON), (0, 0, 0, 0))
ImageDraw.Draw(favicon).rounded_rectangle(
    (0, 0, LADO_FAVICON - 1, LADO_FAVICON - 1), radius=round(LADO_FAVICON * 0.22), fill=(*CREMA, 255)
)
favicon.alpha_composite(en_cuadrado(simbolo, LADO_FAVICON, 0.1))
favicon.save(PUBLICO / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('app/public/favicon.ico', [16, 32, 48])

# La pantalla de inicio del iPhone: el cuadrado entero, porque iOS le redondea las esquinas solo.
guardar(
    en_cuadrado(simbolo, 180, MARGEN_ICONO, (*CREMA, 255)), PUBLICO / 'apple-touch-icon.png'
)
