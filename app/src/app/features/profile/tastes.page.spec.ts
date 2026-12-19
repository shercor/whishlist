import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { Tastes } from '../../core/api/models';
import { Notify } from '../../shared/notify';
import { emptyTastes } from '../../shared/tastes';
import { TastesPage } from './tastes.page';

describe('TastesPage', () => {
  const categories = [
    { id: 1, name: 'Libros', slug: 'libros' },
    { id: 2, name: 'Música', slug: 'musica' },
  ];

  async function render(tastes: Partial<Tastes> = {}) {
    await TestBed.configureTestingModule({
      imports: [TastesPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
        { provide: Notify, useValue: { toast: vi.fn() } },
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TastesPage);
    const loaded = fixture.componentInstance.ionViewWillEnter();
    backend
      .expectOne(({ url }) => url.endsWith('/me/tastes'))
      .flush({ data: { ...emptyTastes(), ...tastes } });
    backend.expectOne(({ url }) => url.endsWith('/categories')).flush({ data: categories });
    await loaded;
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('button.control')].find(
        (candidate) => candidate.textContent?.trim() === text,
      )!;
    const check = (text: string) =>
      [...root.querySelectorAll('label.control')]
        .find((label) => label.textContent?.trim() === text)!
        .querySelector('input')!;
    return {
      backend,
      fixture,
      button,
      tap(element: HTMLElement) {
        element.click();
        fixture.detectChanges();
      },
      check,
      async save() {
        root.querySelector('form')!.dispatchEvent(new Event('submit'));
        return backend.expectOne(
          ({ url, method }) => method === 'PUT' && url.endsWith('/me/tastes'),
        );
      },
    };
  }

  it('guarda lo que se toca, con las categorías por id', async () => {
    const view = await render({ loves: 'El café' });
    view.tap(view.check('Música'));
    view.tap(view.button('Verde'));
    view.tap(view.button('M'));
    view.tap(view.check('Experiencias'));

    const request = await view.save();
    expect(request.request.body).toEqual({
      sizes: { top: 'M', bottom: null, shoes: null, ring: null },
      colors: ['verde'],
      prefers: 'experiencias',
      loves: 'El café',
      avoid: null,
      diet: null,
      stores: null,
      category_ids: [2],
    });
  });

  it('con cinco colores, los demás no se pueden elegir, y tocar la talla elegida la suelta', async () => {
    const view = await render({
      colors: ['negro', 'blanco', 'gris', 'rojo', 'azul'],
      sizes: { top: 'L', bottom: null, shoes: null, ring: null },
    });
    expect(view.button('Verde').disabled).toBe(true);
    expect(view.button('Rojo').disabled).toBe(false);
    expect(view.button('L').getAttribute('aria-pressed')).toBe('true');

    view.tap(view.button('L'));
    expect(view.button('L').getAttribute('aria-pressed')).toBe('false');
  });
});
