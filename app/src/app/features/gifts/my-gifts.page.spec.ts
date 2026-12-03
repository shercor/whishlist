import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Gift, Wishlist } from '../../core/api/models';
import { MyGiftsPage } from './my-gifts.page';

function wishlist(overrides: Partial<Wishlist>): Wishlist {
  return {
    id: 1,
    name: 'Cumpleaños',
    description: null,
    visibility: 'privada',
    event_date: null,
    gifts_count: 0,
    is_mine: true,
    ...overrides,
  };
}

function gift(overrides: Partial<Gift>): Gift {
  return {
    id: 1,
    name: 'Dixit',
    notes: null,
    priority: 'media',
    received: false,
    wishlists: [],
    ...overrides,
  };
}

describe('MyGiftsPage', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyGiftsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  const page = <T>(data: T[]) => ({
    data,
    meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
  });

  async function render(gifts: Gift[], wishlists: Wishlist[], ver?: string) {
    const fixture = TestBed.createComponent(MyGiftsPage);
    if (ver) {
      fixture.componentRef.setInput('ver', ver);
    }
    fixture.detectChanges();
    fixture.componentInstance.ionViewWillEnter();
    backend.expectOne(({ url }) => url === `${environment.apiUrl}/gifts`).flush(page(gifts));
    backend
      .expectOne(({ url }) => url === `${environment.apiUrl}/wishlists`)
      .flush(page(wishlists));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    return {
      root,
      shown: () =>
        ['app-gifts-panel', 'app-wishlists-panel'].filter(
          (panel) => !root.querySelector(panel)?.closest('[hidden]'),
        ),
      /** La acción de arriba a la derecha, que depende de la pestaña. */
      action: () => text(root.querySelector('h1')!.parentElement!.nextElementSibling),
      /** El «+» del teléfono: adónde lleva y cómo lo nombra un lector de pantalla. */
      add: () => {
        const link = root.querySelector('app-add-button a');
        return link && [link.getAttribute('aria-label'), link.getAttribute('href')];
      },
      tap(index: number) {
        root.querySelectorAll<HTMLElement>('.segmented-item')[index].click();
        fixture.detectChanges();
      },
    };
  }

  const text = (element: Element | null) => element?.textContent?.replace(/\s+/g, ' ').trim();
  const cards = (root: HTMLElement, panel: string) =>
    [...root.querySelectorAll(`${panel} [role="listitem"]`)].map(text);

  it('abre en los regalos y dice en qué listas está cada uno', async () => {
    const view = await render(
      [
        gift({ id: 1, name: 'Juguete' }),
        gift({ id: 2, name: 'Dixit', wishlists: [{ id: 1, name: 'Navidad' }] }),
        gift({
          id: 3,
          name: 'Dune',
          wishlists: [
            { id: 1, name: 'Navidad' },
            { id: 2, name: 'Cumpleaños' },
          ],
        }),
      ],
      [wishlist({})],
    );

    expect(view.shown()).toEqual(['app-gifts-panel']);
    expect(cards(view.root, 'app-gifts-panel')).toEqual([
      'Media Juguete Sin lista',
      'Media Dixit Navidad',
      'Media Dune En 2 listas',
    ]);
    expect([...view.root.querySelectorAll('.segmented-item')].map(text)).toEqual([
      'Regalos · 3',
      'Listas · 1',
    ]);
  });

  it('la acción de arriba cambia con la pestaña, sin volver a cargar', async () => {
    const view = await render([gift({})], [wishlist({})]);
    expect(view.action()).toBe('Agregar regalo');
    expect(view.add()).toEqual(['Agregar regalo', '/regalos/nuevo']);

    view.tap(1);
    expect(view.shown()).toEqual(['app-wishlists-panel']);
    expect(view.action()).toBe('Nueva lista');
    expect(view.add()).toEqual(['Nueva lista', '/listas/nueva']);
  });

  it('con ?ver=listas abre en Listas (la dirección vieja /listas)', async () => {
    const view = await render(
      [],
      [
        wishlist({
          name: 'Navidad',
          gifts_count: 3,
          visibility: 'publica',
          event_date: '2026-12-24',
        }),
        wishlist({ id: 2 }),
      ],
      'listas',
    );

    expect(view.shown()).toEqual(['app-wishlists-panel']);
    const lists = cards(view.root, 'app-wishlists-panel');
    // Cuánto falta depende del día en que corre la prueba.
    expect(lists[0]).toMatch(/^Navidad 3 regalos Pública (Hoy|Mañana|Faltan \d+ días|Fue .+)$/);
    // Sin fecha no hay chip, y la lista vacía lo dice con palabras, no «0 regalos».
    expect(lists[1]).toBe('Cumpleaños Vacía todavía Privada');
  });

  it('sin nada, cada pestaña invita a su primer paso', async () => {
    const view = await render([], []);

    expect(text(view.root.querySelector('app-gifts-panel'))).toContain('Todavía no tienes regalos');
    expect(text(view.root.querySelector('app-wishlists-panel'))).toContain(
      'Todavía no tienes listas',
    );
    expect(view.root.querySelector('ion-button[routerLink="/regalos/nuevo"]')).not.toBeNull();
    expect(view.root.querySelector('ion-button[routerLink="/listas/nueva"]')).not.toBeNull();
    // Esa es la acción: sin el «+», que diría lo mismo.
    expect(view.add()).toBeNull();
  });
});
