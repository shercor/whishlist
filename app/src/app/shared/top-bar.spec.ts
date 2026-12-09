import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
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

  it.each(['/regalos', '/avisos?ver=solicitudes', '/perfil', '/s/abc', '/g/abc', '/no/existe'])(
    'en %s no hay flecha',
    async (url) => {
      expect(await backFrom(url)).toBeNull();
    },
  );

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
    [['/grupos/4/amigo-secreto/nuevo'], '/grupos/4?ver=amigo-secreto'],
    [['/amigos', '/grupos/4/amigo-secreto/9'], '/grupos/4?ver=amigo-secreto'],
    [['/grupos/4/amigo-secreto/9/editar'], '/grupos/4/amigo-secreto/9'],
    [['/reservas', '/grupos/4/amigo-secreto/9'], '/reservas'],
    [['/avisos', '/grupos/4'], '/avisos'],
  ])('pasando por %s vuelve a %s', async (urls, expected) => {
    expect(await backFrom(...urls)).toBe(expected);
  });

  it('de una lista o un perfil vuelve a la sección encendida', async () => {
    expect(await backFrom('/reservas', '/regalar/8')).toBe('/reservas');
  });

  it('de una lista mía, o de crear una, vuelve a la pestaña Listas de Mis regalos', async () => {
    expect(await backFrom('/regalos', '/listas/5')).toBe('/regalos?ver=listas');
    expect(await backFrom('/listas/nueva')).toBe('/regalos?ver=listas');
  });

  it('una lista mía abierta desde otra sección vuelve a ella', async () => {
    expect(await backFrom('/avisos', '/listas/5')).toBe('/avisos');
  });

  it('agregar un regalo vuelve a Mis regalos', async () => {
    expect(await backFrom('/regalos/nuevo')).toBe('/regalos');
  });
});
