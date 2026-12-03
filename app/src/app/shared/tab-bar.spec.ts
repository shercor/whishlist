import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { SECTION_SLIDE } from '../core/transitions/page-transitions';
import { TabBar } from './tab-bar';

@Component({ template: '' })
class Blank {}

describe('TabBar', () => {
  let phone: boolean;

  beforeEach(() => {
    phone = true;
    sessionStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: phone }));
    TestBed.configureTestingModule({
      imports: [TabBar],
      providers: [
        provideHttpClient(),
        provideIonicAngular(),
        provideRouter([{ path: '**', component: Blank }]),
      ],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  /** Parte en una ruta, toca una sección de la barra y devuelve con qué animación navegó. */
  async function tap(from: string, to: string) {
    await TestBed.inject(Router).navigateByUrl(from);
    const fixture = TestBed.createComponent(TabBar);
    await fixture.whenStable();
    const navigate = vi
      .spyOn(TestBed.inject(NavController), 'navigateRoot')
      .mockResolvedValue(true);

    fixture.nativeElement.querySelector(`a[href="${to}"]`).click();

    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate.mock.calls[0][0]).toBe(to);
    return navigate.mock.calls[0][1]?.animation;
  }

  it('a una sección de más a la derecha, desliza hacia ese lado', async () => {
    expect(await tap('/descubrir', '/amigos')).toBe(SECTION_SLIDE.right);
  });

  it('a una de más a la izquierda, al revés', async () => {
    expect(await tap('/amigos', '/regalos')).toBe(SECTION_SLIDE.left);
  });

  it('con ?ver= sigue contando su sección (Solicitudes, en Notificaciones)', async () => {
    expect(await tap('/avisos?ver=solicitudes', '/amigos')).toBe(SECTION_SLIDE.left);
  });

  it('desde una pantalla de más adentro desliza según su sección', async () => {
    expect(await tap('/listas/1', '/amigos')).toBe(SECTION_SLIDE.right);
  });

  it('en una lista, su sección sigue marcada y tocarla vuelve a ella', async () => {
    await TestBed.inject(Router).navigateByUrl('/listas/1');
    const fixture = TestBed.createComponent(TabBar);
    await fixture.whenStable();
    const back = vi.spyOn(TestBed.inject(NavController), 'navigateBack').mockResolvedValue(true);

    const item = fixture.nativeElement.querySelector('a[href="/regalos"]');
    expect(item.getAttribute('aria-current')).toBe('true');
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.is-hidden')).toBeNull();
    item.click();

    expect(back).toHaveBeenCalledExactlyOnceWith('/regalos');
  });

  it('sin la barra a la vista o pidiendo menos movimiento no desliza', async () => {
    phone = false;
    expect(await tap('/descubrir', '/amigos')).toBeUndefined();
  });
});
