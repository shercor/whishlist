"""
El regalo del logo, sin los destellos: el ícono de los regalos y las listas sin foto (.gift-mark).

Recorta la parte izquierda de cada logo (hasta la primera columna vacía antes del nombre) y se queda
con la pieza más grande, que es el regalo con su cinta; los destellos son piezas sueltas y quedan
fuera. Sale una versión por cada logo: cinta oscura (sobre fondos claros) y cinta blanca (sobre
fondos oscuros).

    python3 .claude/skills/diseno-wishlist/scripts/regalo-sin-destellos.py

Volver a correrlo si cambia el logo.
"""

from collections import deque
from pathlib import Path

from PIL import Image

LOGOS = Path(__file__).resolve().parents[4] / 'app' / 'public'
# Junto a tailwind.css, que las enlaza con url(): así el build las empaqueta.
SALIDA = LOGOS.parent / 'src'
VISIBLE = 10  # Alfa desde el que un píxel cuenta como parte del dibujo.


def regalo(logo: Image.Image) -> Image.Image:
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


for fondo in ('claro', 'oscuro'):
    logo = Image.open(LOGOS / f'logo-wishlist-sobre-{fondo}.png').convert('RGBA')
    imagen = regalo(logo)
    imagen.save(SALIDA / f'regalo-sobre-{fondo}.png', optimize=True)
    print(f'regalo-sobre-{fondo}.png', imagen.size)
