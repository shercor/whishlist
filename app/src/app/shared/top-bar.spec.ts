import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { AuthService } from '../core/auth/auth.service';
import { TopBar } from './top-bar';

@Component({ template: '' })
class Blank {}

describe('TopBar', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [TopBar],
      providers: [
        provideHttpClient(),
        provideIonicAngular(),
        provideRouter([{ path: '**', component: Blank }]),
      ],
    });
  });

  /** Pasa por unas rutas, toca la flecha sin pantalla anterior y devuelve adónde va. */
  async function backFrom(...urls: string[]) {
    const fixture = TestBed.createComponent(TopBar);
    for (const url of urls) {
      await TestBed.inject(Router).navigateByUrl(url);
    }
    await fixture.whenStable();
    const nav = TestBed.inject(NavController);
    vi.spyOn(nav, 'pop').mockResolvedValue(false);
    const navigate = vi.spyOn(nav, 'navigateBack').mockResolvedValue(true);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.top-bar-back');
    if (button.disabled) {
      return null;
    }
    button.click();
    await Promise.resolve();
    return navigate.mock.calls[0]?.[0];
  }

  it.each([
    '/deseos',
    '/regalar',
    '/avisos?ver=solicitudes',
    '/perfil',
    '/s/abc',
    '/g/abc',
    '/no/existe',
  ])('en %s no hay flecha', async (url) => {
    expect(await backFrom(url)).toBeNull();
  });

  it.each(['/listas/5/editar', '/listas/5/acceso', '/listas/5/regalos/nuevo'])(
    'de %s vuelve a la lista',
    async (url) => {
      expect(await backFrom(url)).toBe('/listas/5');
    },
  );

  it.each([
    [['/amigos', '/grupos/4'], '/amigos?ver=grupos'],
    [['/grupos/nuevo'], '/amigos?ver=grupos'],
    [['/grupos/4/editar'], '/grupos/4'],
    [['/grupos/4/invitar'], '/grupos/4'],
    [['/grupos/4/amigo-secreto/nuevo'], '/grupos/4'],
    [['/amigos', '/grupos/4/amigo-secreto/9'], '/grupos/4'],
    [['/grupos/4/amigo-secreto/9/editar'], '/grupos/4/amigo-secreto/9'],
    [['/regalar', '/grupos/4/amigo-secreto/9'], '/regalar'],
    // Lo que vas a regalar, entero, es una pantalla de más adentro de Regalar.
    [['/reservas'], '/regalar'],
    [['/regalar', '/reservas'], '/regalar'],
    // Mis gustos es de más adentro de Mi perfil, se llegue de donde se llegue.
    [['/perfil/gustos'], '/perfil'],
    [['/u/ana', '/perfil/gustos'], '/perfil'],
    [['/avisos', '/grupos/4'], '/avisos'],
  ])('pasando por %s vuelve a %s', async (urls, expected) => {
    expect(await backFrom(...urls)).toBe(expected);
  });

  it('de una lista o un perfil vuelve a la sección encendida', async () => {
    expect(await backFrom('/regalar', '/regalar/8')).toBe('/regalar');
  });

  it('de una lista mía, o de crear una, vuelve a la pestaña Listas de Mis deseos', async () => {
    expect(await backFrom('/deseos', '/listas/5')).toBe('/deseos?ver=listas');
    expect(await backFrom('/listas/nueva')).toBe('/deseos?ver=listas');
  });

  it('una lista mía abierta desde otra sección vuelve a ella', async () => {
    expect(await backFrom('/avisos', '/listas/5')).toBe('/avisos');
  });

  it('agregar un regalo vuelve a Mis deseos', async () => {
    expect(await backFrom('/deseos/nuevo')).toBe('/deseos');
  });

  describe('tu foto (en escritorio)', () => {
    /** Entra a una ruta con sesión y devuelve la barra y el enlace de tu foto. */
    async function photoAt(url: string) {
      TestBed.inject(AuthService).setUser({
        username: 'ana',
        handle: '@ana',
        display_name: 'Ana Rojas',
        avatar: null,
        initials: 'AR',
      });
      await TestBed.inject(Router).navigateByUrl(url);
      const fixture = TestBed.createComponent(TopBar);
      await fixture.whenStable();
      const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.top-bar-profile');
      return { fixture, link };
    }

    it('va después de la tuerca y abre Mi perfil como una sección más', async () => {
      const { link } = await photoAt('/deseos');
      expect(link.getAttribute('href')).toBe('/perfil');
      expect(link.getAttribute('aria-label')).toBe('Mi perfil');
      expect(link.previousElementSibling?.tagName).toBe('APP-SETTINGS-MENU');
      expect(link.getAttribute('aria-current')).toBeNull();

      const root = vi.spyOn(TestBed.inject(NavController), 'navigateRoot').mockResolvedValue(true);
      link.click();
      expect(root).toHaveBeenCalledExactlyOnceWith('/perfil');
    });

    it('en tu perfil se enciende; desde Mis gustos vuelve a él', async () => {
      expect((await photoAt('/perfil')).link.getAttribute('aria-current')).toBe('page');

      const { link } = await photoAt('/perfil/gustos');
      expect(link.getAttribute('aria-current')).toBe('true');
      const back = vi.spyOn(TestBed.inject(NavController), 'navigateBack').mockResolvedValue(true);
      link.click();
      expect(back).toHaveBeenCalledExactlyOnceWith('/perfil');
    });

    it('sin sesión no está', async () => {
      const fixture = TestBed.createComponent(TopBar);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('.top-bar-profile')).toBeNull();
    });
  });
});
