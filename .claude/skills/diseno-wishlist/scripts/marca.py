"""
Las piezas de la marca que salen de otras: el nombre «tinamo» para cada fondo, el regalo sin destellos
y los íconos del navegador. Las fuentes están en .claude/skills/diseno-wishlist/marca/:

- tinamo-original.png: el nombre, con las letras blancas y el punto y el trazo en ámbar, sobre
  transparente. Sale tal cual para el modo oscuro (recortado y achicado) y con las letras casi negras
  para el claro. El ámbar no cambia.
- logo-wishlist-sobre-*.png: el logo anterior, del que sale el regalo (el ícono). De ahí, la pieza
  más grande de la izquierda, sin los destellos, que son piezas sueltas: para los regalos y las
  listas sin foto (.gift-mark), el favicon y el ícono de la pantalla de inicio del iPhone.
- kit-de-marca.png: la guía de la marca. No se lee de aquí, pero de ahí salen el crema y la
  proporción del ícono de la app y del favicon («símbolo principal»: el regalo sobre crema).

    python3 .claude/skills/diseno-wishlist/scripts/marca.py

Volver a correrlo si cambia alguna fuente.
"""

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[4]
FUENTES = Path(__file__).resolve().parents[1] / 'marca'
PUBLICO = RAIZ / 'app' / 'public'
# Junto a tailwind.css, que las enlaza con url(): así el build las empaqueta.
ESTILOS = RAIZ / 'app' / 'src'

VISIBLE = 10  # Alfa desde el que un píxel cuenta como parte del dibujo.
# El negro del texto del logo anterior sobre fondo claro: neutral-900, apenas más claro que negro.
TINTA = (23, 23, 23)
# El «crema cálido» del kit de marca (#FBF9F4): el fondo del ícono de la app y del favicon.
CREMA = (251, 249, 244)
# Aire alrededor del regalo en el ícono, como en el kit: el regalo ocupa cerca de tres cuartos.
MARGEN_ICONO = 0.13
# Alto del nombre en el archivo: el doble de lo más grande que se muestra (en la pantalla de entrar).
ALTO_NOMBRE = 240


def recortado(imagen: Image.Image) -> Image.Image:
    alfa = imagen.getchannel('A').point(lambda a: 255 if a >= VISIBLE else 0)
    return imagen.crop(alfa.getbbox())


def con_tinta(imagen: Image.Image) -> Image.Image:
    """Las letras (blancas o grises, sin color) pasan a TINTA; el ámbar queda igual."""
    salida = imagen.copy()
    px = salida.load()
    for x in range(salida.width):
        for y in range(salida.height):
            r, g, b, a = px[x, y]
            if a and max(r, g, b) - min(r, g, b) < 40:
                px[x, y] = (*TINTA, a)
    return salida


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


# El nombre.
nombre = recortado(Image.open(FUENTES / 'tinamo-original.png').convert('RGBA'))
nombre = nombre.resize(
    (round(nombre.width * ALTO_NOMBRE / nombre.height), ALTO_NOMBRE), Image.LANCZOS
)
guardar(nombre, PUBLICO / 'tinamo-sobre-oscuro.png')
guardar(con_tinta(nombre), PUBLICO / 'tinamo-sobre-claro.png')

# El regalo sin destellos, en sus dos cintas.
regalos = {
    fondo: regalo(Image.open(FUENTES / f'logo-wishlist-sobre-{fondo}.png').convert('RGBA'))
    for fondo in ('claro', 'oscuro')
}
for fondo, imagen in regalos.items():
    guardar(imagen, ESTILOS / f'regalo-sobre-{fondo}.png')

# La pestaña del navegador: como en el kit, el regalo sobre un cuadrado crema redondeado. Sin el
# cuadrado, la cinta oscura se perdía en las pestañas oscuras. Sin destellos: a 16 px serían puntos
# sueltos. Se dibuja grande y el .ico lo achica.
LADO_FAVICON = 256
favicon = Image.new('RGBA', (LADO_FAVICON, LADO_FAVICON), (0, 0, 0, 0))
ImageDraw.Draw(favicon).rounded_rectangle(
    (0, 0, LADO_FAVICON - 1, LADO_FAVICON - 1), radius=round(LADO_FAVICON * 0.22), fill=(*CREMA, 255)
)
favicon.alpha_composite(en_cuadrado(regalos['claro'], LADO_FAVICON, 0.1))
favicon.save(PUBLICO / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('app/public/favicon.ico', [16, 32, 48])

# La pantalla de inicio del iPhone: el cuadrado entero, porque iOS le redondea las esquinas solo.
guardar(
    en_cuadrado(regalos['claro'], 180, MARGEN_ICONO, (*CREMA, 255)), PUBLICO / 'apple-touch-icon.png'
)
