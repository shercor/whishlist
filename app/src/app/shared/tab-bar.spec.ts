import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { AuthService } from '../core/auth/auth.service';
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
    expect(await tap('/regalar', '/amigos')).toBe(SECTION_SLIDE.right);
  });

  it('a una de más a la izquierda, al revés', async () => {
    expect(await tap('/amigos', '/deseos')).toBe(SECTION_SLIDE.left);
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

    const item = fixture.nativeElement.querySelector('a[href="/deseos"]');
    expect(item.getAttribute('aria-current')).toBe('true');
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.is-hidden')).toBeNull();
    item.click();

    expect(back).toHaveBeenCalledExactlyOnceWith('/deseos');
  });

  it('tu foto va al centro, abre Mi perfil y la barrita se va detrás de ella', async () => {
    TestBed.inject(AuthService).setUser({
      username: 'ana',
      handle: '@ana',
      display_name: 'Ana Rojas',
      avatar: null,
      initials: 'AR',
    });
    const fixture = TestBed.createComponent(TabBar);
    await fixture.whenStable();
    const links = [...fixture.nativeElement.querySelectorAll('nav a')] as HTMLAnchorElement[];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/deseos',
      '/regalar',
      '/perfil',
      '/amigos',
      '/avisos',
    ]);
    expect(links[2].getAttribute('aria-label')).toBe('Mi perfil');

    expect(await tap('/regalar', '/perfil')).toBe(SECTION_SLIDE.right);

    const router = TestBed.inject(Router);
    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;
    await router.navigateByUrl('/regalar');
    fixture.detectChanges();
    await fixture.whenStable();
    await router.navigateByUrl('/perfil');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(links[2].getAttribute('aria-current')).toBe('page');
    // Se desliza hasta el centro, como a cualquier sección, y ahí se esconde tras la foto, que
    // espera a que llegue para brillar.
    expect(nav.style.getPropertyValue('--tab-index')).toBe('2');
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.is-behind')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.no-slide')).toBeNull();
    expect(links[2].classList).toContain('after-slide');

    // Al salir, sale de detrás de la foto deslizándose.
    await router.navigateByUrl('/amigos');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(nav.style.getPropertyValue('--tab-index')).toBe('3');
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.is-behind')).toBeNull();
    expect(fixture.nativeElement.querySelector('.tab-bar-indicator.no-slide')).toBeNull();
  });

  it('sin la barra a la vista o pidiendo menos movimiento no desliza', async () => {
    phone = false;
    expect(await tap('/regalar', '/amigos')).toBeUndefined();
  });
});
