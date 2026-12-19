import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { Section, TAB_ORDER, sectionFor } from './navigation';

const KEY = 'whishlist.seccion';

/**
 * La sección en que está la persona, para marcarla en la barra inferior y en el menú lateral. En una
 * pantalla de más adentro (una lista, un perfil, editar) sigue siendo la sección desde la que se
 * llegó: la misma lista ajena se abre desde Regalar, un perfil o un aviso.
 */
@Injectable({ providedIn: 'root' })
export class CurrentSection {
  private readonly router = inject(Router);
  /** En qué sección se abrió cada pantalla, para que el atrás del teléfono vuelva también a ella. */
  private readonly opened = new Map<string, Section>();
  private readonly current = signal<Section | undefined>(saved());

  /** Solo falta si se entra directo a una pantalla que no es de ninguna, como la de error. */
  readonly section = this.current.asReadonly();

  constructor() {
    let fromHistory = false;
    this.visit(this.router.url, fromHistory);
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        fromHistory = event.navigationTrigger === 'popstate';
      } else if (event instanceof NavigationEnd) {
        this.visit(event.urlAfterRedirects, fromHistory);
      }
    });
  }

  /** La sección en que quedaría al ir a una dirección; `fromHistory`, con el atrás o el adelante. */
  sectionAt(url: string, fromHistory: boolean): Section | undefined {
    const path = pathOf(url);
    return (
      sectionFor(path) ??
      ownerOf(path) ??
      (fromHistory ? (this.opened.get(path) ?? homeOf(path)) : undefined) ??
      this.current() ??
      homeOf(path)
    );
  }

  private visit(url: string, fromHistory: boolean): void {
    const section = this.sectionAt(url, fromHistory);
    this.current.set(section);
    if (section) {
      this.opened.set(pathOf(url), section);
      save(section);
    }
  }
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/**
 * La sección de una pantalla de más adentro que es de una sola, se llegue de donde se llegue: lo
 * que vas a regalar, entero, es de Regalar (su flecha vuelve ahí), aunque se abra desde un aviso; Mis
 * gustos, de tu perfil.
 */
function ownerOf(path: string): Section | undefined {
  const owners: Record<string, string> = { '/reservas': '/regalar', '/perfil/gustos': '/perfil' };
  return owners[path] ? sectionFor(owners[path]) : undefined;
}

/** La sección de una pantalla de más adentro cuando no se sabe desde dónde se abrió. */
function homeOf(path: string): Section | undefined {
  const homes: Record<string, string> = {
    '/deseos/': '/deseos',
    '/listas/': '/deseos',
    '/regalar/': '/regalar',
    '/u/': '/amigos',
    '/grupos/': '/amigos',
  };
  const prefix = Object.keys(homes).find((start) => path.startsWith(start));
  return prefix ? sectionFor(homes[prefix]) : undefined;
}

// En sessionStorage: se conserva al recargar, y cada pestaña del navegador tiene la suya.
function saved(): Section | undefined {
  try {
    const url = sessionStorage.getItem(KEY);
    return TAB_ORDER.find((section) => section.url === url);
  } catch {
    return undefined;
  }
}

function save(section: Section): void {
  try {
    sessionStorage.setItem(KEY, section.url);
  } catch {
    // Sin dónde guardarla: vale hasta recargar.
  }
}
