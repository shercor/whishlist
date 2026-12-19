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
 * Las secciones, en orden: el menú lateral en escritorio y la barra inferior en el teléfono.
 * Son cuatro y, al centro de la barra inferior, tu perfil (PROFILE). Cada una es un trabajo distinto:
 * lo que pides (Mis deseos, con tus listas dentro), lo que regalas (Regalar: a quién y lo que ya
 * reservaste), tu gente (Amigos, con el buscador y los grupos) y lo que te espera (Notificaciones:
 * Avisos y Solicitudes). Notificaciones va al final: a la derecha en la barra inferior.
 */
export const SECTIONS: Section[] = [
  { url: '/deseos', title: 'Mis deseos', icon: 'gift-outline' },
  { url: '/regalar', title: 'Regalar', icon: 'bag-handle-outline' },
  { url: '/amigos', title: 'Amigos', icon: 'people-outline' },
  {
    url: '/avisos',
    title: 'Notificaciones',
    icon: 'notifications-outline',
    counts: ['unread_notifications', 'pending_requests'],
  },
];

/**
 * Mi perfil también es una sección: en el teléfono, tu foto al centro de la barra inferior; en
 * escritorio, tu foto arriba a la derecha de la barra superior. Va aparte de SECTIONS porque no es un
 * ícono más.
 */
export const PROFILE: Section = {
  url: '/perfil',
  title: 'Mi perfil',
  icon: 'person-circle-outline',
};

/** El orden de la barra inferior: dos secciones, tu perfil al centro y las otras dos. */
export const TAB_ORDER: Section[] = [SECTIONS[0], SECTIONS[1], PROFILE, SECTIONS[2], SECTIONS[3]];

/** Mis listas: una pestaña de Mis deseos. */
export const MY_LISTS_PATH = '/deseos?ver=listas';

/** Mis grupos: una pestaña de Amigos. */
export const MY_GROUPS_PATH = '/amigos?ver=grupos';

/**
 * La sección de una ruta, o undefined en las pantallas de más adentro (una lista, editar...). Para
 * saber en qué sección está la persona, también ahí, está CurrentSection (current-section.ts).
 */
export function sectionFor(path: string): Section | undefined {
  return TAB_ORDER.find((section) => section.url === path);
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
