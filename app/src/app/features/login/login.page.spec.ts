import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { LoginPage } from './login.page';

@Component({ template: '' })
class Blank {}

describe('LoginPage con Google', () => {
  const api = environment.apiUrl;

  function configure({
    query = {} as Record<string, string>,
    fragment = null as string | null,
  } = {}) {
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
        provideRouter([{ path: '**', component: Blank }]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query), fragment } },
        },
      ],
    });
  }

  function open(options: Parameters<typeof configure>[0] = {}) {
    configure(options);
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => localStorage.clear());

  it('el botón lleva a Google por la API, con la página adonde volver', () => {
    const fixture = open({ query: { volver: '/s/abc' } });
    const button = fixture.nativeElement.querySelector('app-google-button ion-button');
    expect(button.href).toBe(`${api}/auth/google?volver=%2Fs%2Fabc`);
  });

  it('de vuelta con un código, lo cambia por la sesión y sigue adonde iba', async () => {
    configure({ query: { volver: '/s/abc' }, fragment: 'google=codigo123' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.createComponent(LoginPage).detectChanges();

    const request = TestBed.inject(HttpTestingController).expectOne(`${api}/auth/google/token`);
    expect(request.request.body).toEqual({ code: 'codigo123', device_name: 'Navegador web' });
    request.flush({ token: 't0k3n', user: { username: 'ana' } });
    await new Promise((resolve) => setTimeout(resolve));

    expect(localStorage.getItem('whishlist.token')).toBe('t0k3n');
    expect(navigate).toHaveBeenCalledWith('/s/abc', { replaceUrl: true });
  });

  it('si Google no verificó el correo, lo dice', () => {
    const fixture = open({ query: { google: 'sin-correo' } });
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'no tiene el correo verificado',
    );
  });

  it('si canceló en Google, no dice nada', () => {
    const fixture = open({ query: { google: 'cancelado' } });
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
