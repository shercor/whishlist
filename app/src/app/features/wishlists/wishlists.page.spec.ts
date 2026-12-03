import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Wishlist } from '../../core/api/models';
import { WishlistsPage } from './wishlists.page';

function wishlist(overrides: Partial<Wishlist>): Wishlist {
  return {
    id: 1,
    name: 'Cumpleaños',
    description: null,
    visibility: 'privada',
    event_date: null,
    items_count: 0,
    is_mine: true,
    ...overrides,
  };
}

describe('WishlistsPage', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistsPage],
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

  async function render(data: Wishlist[]): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(WishlistsPage);
    fixture.componentInstance.ionViewWillEnter();
    backend
      .expectOne((request) => request.url === `${environment.apiUrl}/wishlists`)
      .flush({ data, meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length } });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('muestra cada lista con sus regalos, quién puede verla y cuánto falta', async () => {
    const page = await render([
      wishlist({
        id: 1,
        name: 'Navidad',
        items_count: 3,
        event_date: '2026-12-24',
        visibility: 'publica',
      }),
      wishlist({ id: 2, name: 'Cumpleaños', items_count: 0 }),
    ]);

    const cards = [...page.querySelectorAll('[role="listitem"]')];
    const text = (card: Element) => card.textContent?.replace(/\s+/g, ' ').trim();
    // Sin inicial delante: cada tarjeta lleva el regalo de la marca, que es una imagen sin texto.
    // Cuánto falta depende del día en que corre la prueba; la fecha completa va en el title.
    expect(text(cards[0])).toMatch(
      /^Navidad 3 regalos Pública (Hoy|Mañana|Faltan \d+ días|Fue .+)$/,
    );
    expect(cards[0].querySelector('app-event-chip')?.getAttribute('title')).toBe(
      '24 de diciembre de 2026',
    );
    // Sin fecha no hay chip, y la lista vacía lo dice con palabras, no «0 regalos».
    expect(text(cards[1])).toBe('Cumpleaños Vacía todavía Privada');
  });

  it('sin listas invita a crear la primera', async () => {
    const page = await render([]);

    expect(page.textContent).toContain('Todavía no tienes listas');
    expect(page.querySelector('ion-button[routerLink="/listas/nueva"]')).not.toBeNull();
  });
});
