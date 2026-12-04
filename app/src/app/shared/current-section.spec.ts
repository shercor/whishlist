import { Component } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { CurrentSection } from './current-section';

@Component({ template: '' })
class Blank {}

describe('CurrentSection', () => {
  beforeEach(() => {
    sessionStorage.clear();
    start();
  });

  /** Arranca la app; una segunda vez es como recargar la página. */
  function start() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Blank }])],
    });
  }

  async function go(...urls: string[]) {
    const current = TestBed.inject(CurrentSection);
    for (const url of urls) {
      await TestBed.inject(Router).navigateByUrl(url);
    }
    return current.section()?.url;
  }

  it('en una pantalla de más adentro sigue la sección desde la que se llegó', async () => {
    expect(await go('/regalos', '/listas/5', '/listas/5/editar')).toBe('/regalos');
    expect(await go('/reservas', '/regalar/8', '/u/camila')).toBe('/reservas');
    expect(await go('/avisos?ver=solicitudes', '/regalar/8', '/perfil')).toBe('/avisos');
  });

  it('al recargar sigue siendo la misma', async () => {
    await go('/reservas', '/regalar/8');
    start();
    expect(await go('/regalar/8')).toBe('/reservas');
  });

  it('entrando directo, la que corresponde a la dirección', async () => {
    expect(await go('/listas/5')).toBe('/regalos');
    sessionStorage.clear();
    start();
    expect(await go('/regalar/8')).toBe('/descubrir');
    sessionStorage.clear();
    start();
    expect(await go('/u/camila?x=1')).toBe('/amigos');
    sessionStorage.clear();
    start();
    expect(await go('/grupos/4/invitar')).toBe('/amigos');
    sessionStorage.clear();
    start();
    expect(await go('/perfil')).toBeUndefined();
  });

  it('con el atrás del teléfono vuelve a la sección en que se abrió esa pantalla', async () => {
    TestBed.inject(Router).initialNavigation();
    await go('/reservas', '/regalar/8', '/amigos');
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/regalar/8'));
    await vi.waitFor(() => expect(TestBed.inject(CurrentSection).section()?.url).toBe('/reservas'));
  });
});
