import { GiftPreference, Tastes, TopSize } from '../core/api/models';

/**
 * Los colores que se pueden elegir como favoritos, con su nombre y una muestra. Son los mismos de
 * la API (`Tastes::COLORS`): si cambia uno, cambia en los dos lados.
 */
export const TASTE_COLORS: { slug: string; name: string; swatch: string }[] = [
  { slug: 'negro', name: 'Negro', swatch: '#171717' },
  { slug: 'blanco', name: 'Blanco', swatch: '#ffffff' },
  { slug: 'gris', name: 'Gris', swatch: '#9ca3af' },
  { slug: 'beige', name: 'Beige', swatch: '#e7d8bc' },
  { slug: 'cafe', name: 'Café', swatch: '#7c4a2d' },
  { slug: 'rojo', name: 'Rojo', swatch: '#dc2626' },
  { slug: 'rosado', name: 'Rosado', swatch: '#f472b6' },
  { slug: 'morado', name: 'Morado', swatch: '#8b5cf6' },
  { slug: 'azul', name: 'Azul', swatch: '#2563eb' },
  { slug: 'celeste', name: 'Celeste', swatch: '#7dd3fc' },
  { slug: 'verde', name: 'Verde', swatch: '#16a34a' },
  { slug: 'amarillo', name: 'Amarillo', swatch: '#facc15' },
  { slug: 'naranjo', name: 'Naranjo', swatch: '#f97316' },
  { slug: 'dorado', name: 'Dorado', swatch: 'linear-gradient(135deg, #b8860b, #f5d77a, #b8860b)' },
  {
    slug: 'plateado',
    name: 'Plateado',
    swatch: 'linear-gradient(135deg, #8e9196, #e9eaec, #8e9196)',
  },
];

export const MAX_COLORS = 5;

export const TOP_SIZES: TopSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const PREFERENCES: { value: GiftPreference; label: string; hint: string }[] = [
  { value: 'cosas', label: 'Cosas', hint: 'Algo que se pueda abrir y guardar.' },
  { value: 'experiencias', label: 'Experiencias', hint: 'Una salida, un curso, un viaje.' },
  { value: 'ambas', label: 'Me da igual', hint: 'Las dos me gustan.' },
];

/** Gustos vacíos: el punto de partida del formulario. */
export function emptyTastes(): Tastes {
  return {
    sizes: { top: null, bottom: null, shoes: null, ring: null },
    colors: [],
    prefers: null,
    loves: null,
    avoid: null,
    diet: null,
    stores: null,
    categories: [],
  };
}

/** Las tallas en una línea: «Polera M · Zapatos 38,5». Vacío si no dio ninguna. */
export function sizesLine(sizes: Tastes['sizes']): string {
  const parts: [string, string | null][] = [
    ['Polera', sizes.top],
    ['Pantalón', sizes.bottom],
    ['Zapatos', sizes.shoes],
    ['Anillo', sizes.ring],
  ];
  return parts
    .filter(([, size]) => size)
    .map(([name, size]) => `${name} ${size}`)
    .join(' · ');
}

/** Cuántas de las ocho partes de los gustos llenó, para decirlo en Mi perfil. */
export function tastesFilled(tastes: Tastes): number {
  return [
    tastes.categories.length > 0,
    tastes.colors.length > 0,
    !!tastes.prefers,
    !!sizesLine(tastes.sizes),
    !!tastes.loves,
    !!tastes.avoid,
    !!tastes.diet,
    !!tastes.stores,
  ].filter(Boolean).length;
}

export const TASTES_PARTS = 8;

export function colorOf(slug: string) {
  return TASTE_COLORS.find((color) => color.slug === slug);
}

export function preferenceLabel(value: GiftPreference): string {
  return {
    cosas: 'Cosas, más que experiencias',
    experiencias: 'Experiencias, más que cosas',
    ambas: 'Cosas o experiencias, le da igual',
  }[value];
}
