import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { Page, UpcomingBirthday, User, Wishlist } from '../../core/api/models';
import { DiscoverPage } from './discover.page';

function lists(from: number, count: number): Wishlist[] {
  return Array.from({ length: count }, (_, index) => ({
    id: from + index,
    name: `Lista ${from + index}`,
    description: null,
    visibility: 'publica',
    event_date: null,
    gifts_count: 1,
    is_mine: false,
  }));
}

function page(data: Wishlist[], current = 1, total = data.length): Page<Wishlist> {
  return {
    data,
    meta: { current_page: current, last_page: Math.ceil(total / 20) || 1, per_page: 20, total },
  };
}

describe('DiscoverPage', () => {
  async function render(followed: Page<Wishlist>, others: Page<Wishlist>) {
    await TestBed.configureTestingModule({
      imports: [DiscoverPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DiscoverPage);
    fixture.componentInstance.ionViewWillEnter();

    const answer = async (people: string, number: number, body: Page<Wishlist>) => {
      backend
        .expectOne(
          ({ params }) => params.get('people') === people && params.get('page') === `${number}`,
        )
        .flush(body);
      // La página junta dos respuestas con promesas: se espera a que terminen todas.
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    await answer('others', 1, others);
    await answer('following', 1, followed);

    const element: HTMLElement = fixture.nativeElement;
    return {
      answer,
      async birthdays(body: UpcomingBirthday[]) {
        backend.expectOne(({ url }) => url.endsWith('/birthdays')).flush({ data: body });
        await new Promise((resolve) => setTimeout(resolve));
        fixture.detectChanges();
      },
      birthdayCards: () =>
        [...element.querySelectorAll<HTMLElement>('.birthday-card')].map((card) => ({
          text: card.textContent?.replace(/\s+/g, ' ').trim(),
          href: card.getAttribute('href'),
          today: card.classList.contains('is-highlighted'),
        })),
      titles: () => [...element.querySelectorAll('h2')].map((title) => title.textContent?.trim()),
      highlighted: () => element.querySelectorAll('.is-highlighted').length,
      cards: () => element.querySelectorAll('app-wishlist-card').length,
      more: () => element.querySelector<HTMLElement>('section ion-button'),
      async tapMore() {
        element.querySelector<HTMLElement>('section ion-button')?.click();
        fixture.detectChanges();
      },
    };
  }

  it('separa las de quienes sigues, destacadas, de las demás', async () => {
    const view = await render(page(lists(1, 2)), page(lists(100, 3)));
    expect(view.titles()).toEqual(['De tus amigos y grupos', 'Más listas']);
    expect(view.highlighted()).toBe(2);
    expect(view.cards()).toBe(5);
    expect(view.more()).toBeNull();
  });

  it('muestra seis y el resto a pedido, también si son más de una página', async () => {
    const view = await render(page(lists(1, 20), 1, 22), page([]));
    expect(view.highlighted()).toBe(6);
    expect(view.more()?.textContent?.trim()).toBe('Ver las 22');

    await view.tapMore();
    expect(view.highlighted()).toBe(20);
    expect(view.more()?.textContent?.trim()).toBe('Ver más');

    await view.tapMore();
    await view.answer('following', 2, page(lists(21, 2), 2, 22));
    expect(view.highlighted()).toBe(22);
    expect(view.more()).toBeNull();
  });

  it('arriba van los próximos cumpleaños de tu gente, y el de hoy encendido', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 19, 10, 0));
    const person = (username: string): User => ({
      username,
      handle: `@${username}`,
      display_name: `@${username}`,
      avatar: null,
      initials: username.slice(0, 2).toUpperCase(),
    });
    const view = await render(page(lists(1, 1)), page([]));
    await view.birthdays([
      { user: person('bruno'), birthday: '12-19', date: '2026-12-19' },
      { user: person('camila'), birthday: '12-28', date: '2026-12-28' },
    ]);
    vi.useRealTimers();

    expect(view.titles()[0]).toBe('Próximos cumpleaños');
    expect(view.birthdayCards()).toEqual([
      { text: 'BR @bruno 19 de diciembre Cumpleaños: ¡Hoy!', href: '/u/bruno', today: true },
      {
        text: 'CA @camila 28 de diciembre Cumpleaños: Faltan 9 días',
        href: '/u/camila',
        today: false,
      },
    ]);
  });

  it('sin listas de quienes sigues no hay secciones', async () => {
    const view = await render(page([]), page(lists(100, 3)));
    expect(view.titles()).toEqual([]);
    expect(view.cards()).toBe(3);
  });
});
