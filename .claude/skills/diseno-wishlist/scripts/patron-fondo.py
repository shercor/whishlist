#!/usr/bin/env python3
"""
Arma app/src/patron-regalos.svg, el fondo del modo oscuro: muchas cosas que se regalan (un control
de juegos, una aspiradora, audífonos, un libro...), esparcidas sin que se toquen y cada una girada a
su modo, con algunos regalos de la marca entre ellas. El dibujo se repite sin costuras: lo que toca
un borde aparece también en el opuesto.

Casi todos los íconos son los rellenos de ionicons (MIT), que la app ya usa: se leen de
app/node_modules/ionicons. La aspiradora, el peluche, la guitarra y el regalo están dibujados aquí,
con el mismo estilo (relleno, bordes redondeados, caja de 512).

Uso, desde la raíz del repo:  python3 .claude/skills/diseno-wishlist/scripts/patron-fondo.py
Cambiar SEED da otro orden; cambiar ICONOS, otras cosas.
"""
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
IONICONS = ROOT / 'app/node_modules/ionicons/dist/svg'
OUT = ROOT / 'app/src/patron-regalos.svg'

SEED = 11
GAP = 30  # aire mínimo entre dos cosas, en px
SIZE = 640  # lado del cuadro que se repite (tailwind.css lo muestra a este tamaño)
AMBER = '#f59e0b'

ICONOS = [
    'game-controller', 'headset', 'camera', 'book', 'musical-notes', 'bicycle', 'cafe', 'watch',
    'laptop', 'phone-portrait', 'shirt', 'football', 'basketball', 'barbell', 'airplane', 'rose',
    'glasses', 'umbrella', 'wine', 'pizza', 'ice-cream', 'paw', 'diamond', 'tv', 'bulb',
    'color-palette', 'ticket', 'dice', 'extension-puzzle', 'car-sport', 'trophy', 'telescope',
    'balloon', 'rocket', 'tennisball', 'bag-handle', 'mic', 'flower', 'brush',
]

# Las que más dicen «aquí hay de todo», a la vista en cualquier pantalla.
DESTACADAS = ['aspiradora', 'game-controller', 'peluche', 'headset']

# Las delgadas o alargadas se ven más chicas que las macizas del mismo tamaño: un poco más grandes.
AJUSTE = {
    'bicycle': 1.25, 'glasses': 1.3, 'guitarra': 1.3, 'brush': 1.15, 'wine': 1.1, 'mic': 1.1,
    'telescope': 1.1, 'aspiradora': 1.15, 'regalo': 0.9,
}


def circle(cx, cy, r):
    return f'M{cx - r} {cy}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0Z'


def ellipse(cx, cy, rx, ry):
    return f'M{cx - rx} {cy}a{rx} {ry} 0 1 0 {2 * rx} 0a{rx} {ry} 0 1 0 {-2 * rx} 0Z'


# Dibujados aquí, en la caja de 512 de ionicons.
PROPIOS = {
    # Aspiradora de arrastre: el cuerpo con sus ruedas, la manguera hasta el mango y el tubo al cepillo.
    'aspiradora': (
        '<rect x="236" y="248" width="244" height="152" rx="66"/>'
        '<rect x="300" y="222" width="116" height="44" rx="22"/>'
        f'<path d="{circle(298, 440, 34)}{circle(420, 440, 34)}"/>'
        '<path d="M240 322C150 322 108 250 150 156M150 156 92 416" fill="none" stroke="currentColor"'
        ' stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>'
        '<path d="M150 156 192 104" fill="none" stroke="currentColor" stroke-width="38"'
        ' stroke-linecap="round"/>'
        '<rect x="26" y="414" width="152" height="54" rx="27"/>'
    ),
    # Peluche: orejas, cabeza con ojos y hocico calados, cuerpo, brazos y patas.
    'peluche': (
        f'<path d="{circle(148, 120, 52)}{circle(364, 120, 52)}"/>'
        f'<path fill-rule="evenodd" d="{circle(256, 192, 112)}{circle(212, 172, 15)}'
        f'{circle(300, 172, 15)}{ellipse(256, 240, 48, 38)}{ellipse(256, 229, 17, 12)}"/>'
        f'<path d="{ellipse(256, 404, 116, 94)}"/>'
        '<ellipse cx="142" cy="352" rx="44" ry="58" transform="rotate(30 142 352)"/>'
        '<ellipse cx="370" cy="352" rx="44" ry="58" transform="rotate(-30 370 352)"/>'
        f'<path d="{circle(178, 462, 46)}{circle(334, 462, 46)}"/>'
    ),
    # Guitarra: la caja en forma de ocho con la boca calada, el mástil y la cabeza.
    'guitarra': (
        '<path fill-rule="evenodd" d="M195.5 284.2A78 78 0 1 1 316.5 284.2A105 105 0 1 1 195.5 284.2Z'
        f'{circle(256, 302, 30)}"/>'
        '<rect x="241" y="40" width="30" height="128"/>'
        '<rect x="230" y="12" width="52" height="60" rx="12"/>'
        '<rect x="206" y="400" width="100" height="18" rx="9"/>'
    ),
}


def ionicon(name):
    svg = (IONICONS / f'{name}.svg').read_text()
    inner = re.sub(r'^<svg[^>]*>|</svg>\s*$', '', svg.strip())
    return inner.replace('stroke-width="32px"', 'stroke-width="32"')


def main():
    rng = random.Random(SEED)

    defs = []
    for name in ICONOS:
        defs.append(f'<g id="{name}" transform="scale(0.1953) translate(-256 -256)">{ionicon(name)}</g>')
    for name, body in PROPIOS.items():
        defs.append(f'<g id="{name}" transform="scale(0.1953) translate(-256 -256)">{body}</g>')
    # El regalo de la marca (el mismo de .gift-mark), centrado.
    defs.append(
        '<g id="regalo" transform="translate(-50 -53)">'
        '<rect x="8" y="34" width="38" height="14" rx="1.5"/><rect x="54" y="34" width="38" height="14" rx="1.5"/>'
        '<rect x="13" y="51" width="33" height="42" rx="1.5"/><rect x="54" y="51" width="33" height="42" rx="1.5"/>'
        '<path d="M50 31C42 14 23 13 25 25c1.5 8 15 8 25 6Z M50 31C58 14 77 13 75 25c-1.5 8-15 8-25 6Z"'
        ' fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>'
        '<circle cx="50" cy="31" r="4"/></g>'
    )

    # Puntos esparcidos sin tocarse, contando que el cuadro se repite (distancia "en dona").
    def dist(a, b):
        dx = abs(a[0] - b[0]); dy = abs(a[1] - b[1])
        dx = min(dx, SIZE - dx); dy = min(dy, SIZE - dy)
        return math.hypot(dx, dy)

    placed = []  # (x, y, tamaño)
    for _ in range(40000):
        size = rng.uniform(34, 50)
        p = (rng.uniform(0, SIZE), rng.uniform(0, SIZE), size)
        if all(dist(p, q) >= (p[2] + q[2]) / 2 + GAP for q in placed):
            placed.append(p)

    # Cada punto con una cosa distinta; los regalos, unos cuantos; si sobran puntos, se repite lo
    # que esté más lejos de su gemelo.
    names = list(ICONOS) + list(PROPIOS)
    rng.shuffle(names)
    # Las de DESTACADAS van grandes, poco giradas y donde se ven en un teléfono: a la izquierda y
    # arriba, antes de que el fondo se oscurezca.
    assigned = {}
    for name in DESTACADAS:
        free = [i for i, (x, y, _) in enumerate(placed) if i not in assigned and 30 < x < 380 and y < 460]
        assigned[max(free, key=lambda i: placed[i][2])] = name
    names = [n for n in names if n not in DESTACADAS]
    gifts = 6
    order = [i for i in range(len(placed)) if i not in assigned]
    rng.shuffle(order)
    for idx in order[:gifts]:
        assigned[idx] = 'regalo'
    rest = order[gifts:]
    for idx, name in zip(rest, names):
        assigned[idx] = name
    for idx in rest[len(names):]:
        def far(name):  # noqa: B023
            same = [placed[j] for j, n in assigned.items() if n == name]
            return min((dist(placed[idx], s) for s in same), default=SIZE)
        assigned[idx] = max(names, key=lambda n: (far(n), rng.random()))

    uses = []
    for idx, (x, y, size) in enumerate(placed):
        name = assigned[idx]
        rot = rng.uniform(-14, 14) if name in DESTACADAS else rng.uniform(-38, 38)
        scale = size / 100 * AJUSTE.get(name, 1)
        reach = size * 0.75
        for dx in (-SIZE, 0, SIZE):
            for dy in (-SIZE, 0, SIZE):
                cx, cy = x + dx, y + dy
                if -reach < cx < SIZE + reach and -reach < cy < SIZE + reach:
                    uses.append(
                        f'  <use href="#{name}" transform="translate({cx:.1f} {cy:.1f}) '
                        f'rotate({rot:.0f}) scale({scale:.3f})"/>'
                    )

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" '
        f'viewBox="0 0 {SIZE} {SIZE}" fill="{AMBER}" color="{AMBER}">\n'
        '  <!-- Fondo del modo oscuro (tailwind.css, .app-background): cosas que se regalan, esparcidas\n'
        '       y sin repetirse en el cuadro, con algunos regalos de la marca. Se repite sin costuras.\n'
        '       Generado por .claude/skills/diseno-wishlist/scripts/patron-fondo.py: no editar a mano.\n'
        '       Íconos de ionicons (MIT) y, propios, la aspiradora, el peluche, la guitarra y el regalo. -->\n'
        '  <defs>\n    ' + '\n    '.join(defs) + '\n  </defs>\n' + '\n'.join(uses) + '\n</svg>\n'
    )
    OUT.write_text(svg)
    counts = {}
    for n in assigned.values():
        counts[n] = counts.get(n, 0) + 1
    print(f'{len(placed)} cosas, {len(set(assigned.values()))} distintas, {len(svg)} bytes')
    print({n: c for n, c in counts.items() if c > 1})


if __name__ == '__main__':
    main()
