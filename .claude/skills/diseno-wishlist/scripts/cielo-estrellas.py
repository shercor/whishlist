#!/usr/bin/env python3
"""
Arma las estrellas del fondo del modo oscuro: tres capas que se repiten sin costuras y que
tailwind.css (.starfield) desliza de lado a distinta velocidad, para que el cielo se sienta vivo.

- app/src/estrellas-lejos.svg: muchas estrellas chicas y tenues, las del fondo. Van más lento.
- app/src/estrellas-cerca.svg: menos, más grandes y brillantes, algunas con halo. Van más rápido.
- app/src/estrellas-brillo.svg: unas pocas ámbar con halo grande, que además titilan.

Casi todas son cálidas (blanco crema, dorado pálido, ámbar): el ámbar es la marca. Lo que toca un
borde del cuadro aparece también en el opuesto, así el cuadro se repite sin que se note la unión.

Uso, desde la raíz del repo:  python3 .claude/skills/diseno-wishlist/scripts/cielo-estrellas.py
Cambiar SEED da otro cielo; cambiar las cantidades, más o menos estrellas.
"""
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
SRC = ROOT / 'app/src'

SEED = 7
SIZE = 1000  # lado del cuadro que se repite (tailwind.css lo muestra a este tamaño)

CREMA = '#fff4e0'
DORADO = '#fde68a'
AMBAR_CLARO = '#fbbf24'
AMBAR = '#f59e0b'

# (archivo, cantidad, radio mínimo y máximo, opacidad mínima y máxima, colores con su peso,
#  qué parte lleva halo y de qué tamaño respecto del radio)
CAPAS = [
    ('estrellas-lejos.svg', 580, (0.35, 0.9), (0.3, 0.78),
     [(CREMA, 6), (DORADO, 3), (AMBAR_CLARO, 2)], 0.0, 0),
    ('estrellas-cerca.svg', 95, (0.7, 1.4), (0.55, 0.95),
     [(CREMA, 4), (DORADO, 3), (AMBAR_CLARO, 2), (AMBAR, 2)], 0.3, 4.5),
    ('estrellas-brillo.svg', 14, (1.1, 1.7), (0.85, 1.0),
     [(AMBAR_CLARO, 2), (AMBAR, 3), (DORADO, 1)], 1.0, 7),
]


def elegir(colores):
    total = sum(peso for _, peso in colores)
    n = random.uniform(0, total)
    for color, peso in colores:
        n -= peso
        if n <= 0:
            return color
    return colores[-1][0]


def copias(x, y, margen):
    """La estrella y, si está cerca de un borde, sus copias del otro lado."""
    xs = [x] + ([x + SIZE] if x < margen else []) + ([x - SIZE] if x > SIZE - margen else [])
    ys = [y] + ([y + SIZE] if y < margen else []) + ([y - SIZE] if y > SIZE - margen else [])
    return [(cx, cy) for cx in xs for cy in ys]


def capa(nombre, cantidad, radios, opacidades, colores, con_halo, halo):
    defs = []
    for color in {c for c, _ in colores}:
        defs.append(
            f'<radialGradient id="h{color[1:]}">'
            f'<stop offset="0" stop-color="{color}" stop-opacity=".55"/>'
            f'<stop offset=".35" stop-color="{color}" stop-opacity=".16"/>'
            f'<stop offset="1" stop-color="{color}" stop-opacity="0"/>'
            '</radialGradient>'
        )
    puntos = []
    for _ in range(cantidad):
        x, y = random.uniform(0, SIZE), random.uniform(0, SIZE)
        # Más chicas que grandes, como en un cielo de verdad.
        r = radios[0] + (radios[1] - radios[0]) * random.random() ** 2
        o = random.uniform(*opacidades)
        color = elegir(colores)
        brilla = random.random() < con_halo
        for cx, cy in copias(x, y, r * halo + 2):
            if brilla:
                puntos.append(
                    f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r * halo:.1f}" '
                    f'fill="url(#h{color[1:]})" opacity="{o:.2f}"/>'
                )
            puntos.append(
                f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.2f}" fill="{color}" opacity="{o:.2f}"/>'
            )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" '
        f'viewBox="0 0 {SIZE} {SIZE}"><defs>{"".join(defs)}</defs>{"".join(puntos)}</svg>\n'
    )
    (SRC / nombre).write_text(svg)
    print(f'{nombre}: {cantidad} estrellas, {len(svg) // 1024} KB')


random.seed(SEED)
for c in CAPAS:
    capa(*c)
