import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { Counts } from '../core/api/models';

export interface Section {
  /** Adonde lleva tocarla. */
  url: string;
  title: string;
  icon: string;
  /** Los contadores que suma su globito, si lleva. */
  counts?: (keyof Counts)[];
}

/**
 * Las secciones, en orden: el menú lateral en escritorio y la barra inferior en el teléfono son la
 * misma lista. Son cinco porque es lo que cabe cómodo en la barra inferior; por eso Personas (el
 * buscador) y los grupos viven dentro de Amigos; Avisos y Solicitudes, dentro de Notificaciones, y las
 * listas, dentro de Mis regalos. Notificaciones va al final: a la derecha en la barra inferior.
 */
export const SECTIONS: Section[] = [
  { url: '/regalos', title: 'Mis regalos', icon: 'gift-outline' },
  { url: '/descubrir', title: 'Descubrir', icon: 'compass-outline' },
  { url: '/reservas', title: 'Voy a regalar', icon: 'bag-handle-outline' },
  { url: '/amigos', title: 'Amigos', icon: 'people-outline' },
  {
    url: '/avisos',
    title: 'Notificaciones',
    icon: 'notifications-outline',
    counts: ['unread_notifications', 'pending_requests'],
  },
];

/** Mis listas: una pestaña de Mis regalos. */
export const MY_LISTS_PATH = '/regalos?ver=listas';

/** Mis grupos: una pestaña de Amigos. */
export const MY_GROUPS_PATH = '/amigos?ver=grupos';

/**
 * La sección de una ruta, o undefined en las pantallas de más adentro (una lista, editar...). Para
 * saber en qué sección está la persona, también ahí, está CurrentSection (current-section.ts).
 */
export function sectionFor(path: string): Section | undefined {
  return SECTIONS.find((section) => section.url === path);
}

/** El número del globito de una sección: la suma de sus contadores. */
export function sectionCount(section: Section, counts: Counts): number {
  return (section.counts ?? []).reduce((total, key) => total + counts[key], 0);
}

/** La ruta actual, sin ?consulta ni #ancla, al día con cada navegación. */
export function injectCurrentPath(): Signal<string> {
  const router = inject(Router);
  const pathOf = (url: string) => url.split(/[?#]/)[0];
  return toSignal(
    router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => pathOf(router.url)),
    ),
    { initialValue: pathOf(router.url) },
  );
}
