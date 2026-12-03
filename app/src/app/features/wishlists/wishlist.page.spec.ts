import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Wishlist, Gift } from '../../core/api/models';
import { WishlistPage, pageNumbers } from './wishlist.page';

function gift(overrides: Partial<Gift>): Gift {
  return {
    id: 1,
    name: 'Dixit',
    notes: null,
    priority: 'media',
    received: false,
    ...overrides,
  };
}

describe('WishlistPage', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistPage],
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

  /** La lista y su primera página de regalos llegan por dos pedidos. */
  async function open(wishlist: Wishlist, gifts: Gift[]) {
    const fixture = TestBed.createComponent(WishlistPage);
    fixture.componentRef.setInput('id', String(wishlist.id));
    fixture.componentInstance.ionViewWillEnter();
    backend.expectOne(`${environment.apiUrl}/wishlists/${wishlist.id}`).flush({ data: wishlist });
    backend
      .expectOne(
        (request) => request.url === `${environment.apiUrl}/wishlists/${wishlist.id}/gifts`,
      )
      .flush({
        data: gifts,
        meta: { current_page: 1, last_page: 1, per_page: 10, total: gifts.length },
      });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  async function render(wishlist: Wishlist, gifts: Gift[]): Promise<string> {
    const { nativeElement } = await open(wishlist, gifts);
    return (nativeElement as HTMLElement).textContent ?? '';
  }

  const gifts = [
    gift({ id: 1, name: 'Dixit', is_reserved: true, reserved_by_me: true, my_reservation_id: 9 }),
    gift({ id: 2, name: 'Dune', is_reserved: true }),
    gift({ id: 3, name: 'Acuarelas', is_reserved: false }),
  ];

  it('a quien regala le muestra qué está tomado, y en lo disponible el botón para reservarlo', async () => {
    const { nativeElement } = await open(
      {
        id: 15,
        name: 'Amigo secreto',
        description: null,
        visibility: 'publica',
        event_date: null,
        is_mine: false,
        owner: {
          username: 'bruno',
          handle: '@bruno',
          display_name: 'Bruno',
          avatar: null,
          initials: 'B',
        },
      },
      gifts,
    );

    const root: HTMLElement = nativeElement;
    const text = root.textContent ?? '';
    expect(text).toContain('Bruno no ve qué está reservado ni por quién');
    expect(text).toContain('Lo reservaste tú');
    expect(text).toContain('Ya lo reservaron');
    expect(text).not.toContain('Disponible');
    // Solo Acuarelas está libre: un único «Lo regalo yo».
    expect(text.split('Lo regalo yo').length - 1).toBe(1);
    // Al pie de la tarjeta, no en la fila del precio y los estados.
    expect(root.querySelector('app-gift-card .mt-auto .gift-card-action')).toBeNull();
    // El «+» es para la lista propia.
    expect(root.querySelector('app-add-button')).toBeNull();
  });

  it('al dueño no le muestra nada de reservas, aunque la respuesta trajera esos campos', async () => {
    const text = await render(
      {
        id: 2,
        name: 'Navidad',
        description: null,
        visibility: 'privada',
        event_date: null,
        is_mine: true,
        share_token: 'abc',
      },
      gifts,
    );

    expect(text).toContain('No verás si alguien reservó tus regalos');
    expect(text).not.toContain('Lo reservaste tú');
    expect(text).not.toContain('Lo regalo yo');
    expect(text).not.toContain('Ya lo reservaron');
  });

  it('un regalo mío que sale de la lista desaparece de la pantalla; si sigue en ella, se queda', async () => {
    const navidad = { id: 2, name: 'Navidad' };
    const mine = [
      gift({ id: 1, name: 'Dixit', wishlists: [navidad] }),
      gift({ id: 2, name: 'Dune', wishlists: [navidad] }),
    ];
    const fixture = await open(
      { ...navidad, description: null, visibility: 'privada', event_date: null, is_mine: true },
      mine,
    );
    const names = () =>
      [...fixture.nativeElement.querySelectorAll('app-gift-card')].map(
        (card: HTMLElement) => card.textContent?.match(/Dixit|Dune/)?.[0],
      );

    // En su hoja se suma otra lista: sigue en esta.
    const lists = [navidad, { id: 7, name: 'Cumpleaños' }];
    fixture.componentInstance['onChanged']({ ...mine[0], wishlists: lists });
    fixture.detectChanges();
    expect(names()).toEqual(['Dixit', 'Dune']);
    const add: HTMLElement = fixture.nativeElement.querySelector('app-add-button a');
    expect(add.getAttribute('href')).toBe('/listas/2/regalos/nuevo');

    fixture.componentInstance['onChanged']({ ...mine[0], wishlists: [lists[1]] });
    fixture.detectChanges();
    expect(names()).toEqual(['Dune']);
    // Y pide la página otra vez, por si otro regalo sube a ocupar su lugar.
    backend
      .expectOne(({ url }) => url === `${environment.apiUrl}/wishlists/2/gifts`)
      .flush({
        data: [mine[1]],
        meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
      });
  });

  it('numera las páginas con «…» cuando son muchas', () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(1, 12)).toEqual([1, 2, null, 12]);
    expect(pageNumbers(5, 12)).toEqual([1, null, 4, 5, 6, null, 12]);
    expect(pageNumbers(12, 12)).toEqual([1, null, 11, 12]);
  });
});
