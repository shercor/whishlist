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
    expect(await go('/deseos', '/listas/5', '/listas/5/editar')).toBe('/deseos');
    expect(await go('/regalar', '/reservas', '/regalar/8', '/u/camila')).toBe('/regalar');
    expect(await go('/avisos?ver=solicitudes', '/regalar/8')).toBe('/avisos');
    // Mi perfil es una sección más: la foto al centro de la barra inferior.
    expect(await go('/avisos', '/perfil')).toBe('/perfil');
  });

  it('al recargar sigue siendo la misma', async () => {
    await go('/regalar', '/regalar/8');
    start();
    expect(await go('/regalar/8')).toBe('/regalar');
  });

  it('entrando directo, la que corresponde a la dirección', async () => {
    expect(await go('/listas/5')).toBe('/deseos');
    sessionStorage.clear();
    start();
    expect(await go('/regalar/8')).toBe('/regalar');
    sessionStorage.clear();
    start();
    // Lo que vas a regalar, entero, es de Regalar, también si se abre desde otra sección.
    expect(await go('/reservas')).toBe('/regalar');
    expect(await go('/avisos', '/reservas')).toBe('/regalar');
    sessionStorage.clear();
    start();
    expect(await go('/u/camila?x=1')).toBe('/amigos');
    sessionStorage.clear();
    start();
    expect(await go('/grupos/4/invitar')).toBe('/amigos');
    sessionStorage.clear();
    start();
    expect(await go('/perfil')).toBe('/perfil');
  });

  it('con el atrás del teléfono vuelve a la sección en que se abrió esa pantalla', async () => {
    TestBed.inject(Router).initialNavigation();
    await go('/regalar', '/regalar/8', '/amigos');
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/regalar/8'));
    await vi.waitFor(() => expect(TestBed.inject(CurrentSection).section()?.url).toBe('/regalar'));
  });
});
