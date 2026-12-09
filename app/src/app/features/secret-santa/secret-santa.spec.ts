import { Type } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController, ViewWillEnter, provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Group, SecretSanta, User } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { Notify } from '../../shared/notify';
import { GroupPage } from '../groups/group.page';
import { ReservationsPage } from '../reservations/reservations.page';
import { SecretSantaFormPage } from './secret-santa-form.page';
import { SecretSantaPage } from './secret-santa.page';

const api = environment.apiUrl;

function person(username: string): User {
  return {
    username,
    handle: `@${username}`,
    display_name: `@${username}`,
    avatar: null,
    initials: username.slice(0, 1).toUpperCase(),
  };
}

/** Un amigo secreto de la Familia, abierto, como lo ve Ana, que participa. */
function navidad(fields: Partial<SecretSanta> = {}): SecretSanta {
  return {
    id: 1,
    name: 'Navidad en familia',
    budget: 20000,
    exchange_date: null,
    status: 'abierto',
    group: { id: 4, name: 'Familia' },
    organizer: person('ana'),
    is_admin: true,
    participants_count: 3,
    pending_count: 1,
    participants: [
      { status: 'aceptado', user: person('ana') },
      { status: 'aceptado', user: person('bruno') },
      { status: 'aceptado', user: person('camila') },
      { status: 'pendiente', user: person('diego') },
    ],
    me: { status: 'aceptado', wishlist: null, gives_to: null },
    ...fields,
  };
}

const page1 = (data: object[]) => ({
  data,
  meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
});

/** Una fecha a tantos días de hoy, como la manda la API. */
function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

describe('Amigo secreto', () => {
  let backend: HttpTestingController;
  let fixture: ComponentFixture<ViewWillEnter>;
  let page: HTMLElement;
  let confirmed: boolean;
  let questions: string[];
  const toasts: string[] = [];

  function start(component: Type<ViewWillEnter>, inputs: Record<string, string>) {
    confirmed = true;
    questions = [];
    toasts.length = 0;
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
        { provide: AuthService, useValue: { user: () => person('ana'), refresh: vi.fn() } },
        {
          provide: Notify,
          useValue: {
            toast: async (text: string) => void toasts.push(text),
            confirm: async (header: string, message: string) => {
              questions.push(`${header} ${message}`);
              return confirmed;
            },
          },
        },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(component);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    fixture.componentInstance.ionViewWillEnter();
    page = fixture.nativeElement;
  }

  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  const request = (method: string, path: string) =>
    backend.expectOne((one) => one.method === method && one.urlWithParams === api + path);
  const text = () => (page.textContent ?? '').replace(/\s+/g, ' ');
  const button = (title: string) =>
    [...page.querySelectorAll<HTMLElement>('ion-button, button')].find(
      (one) => one.textContent?.trim() === title || one.title === title,
    );

  describe('en el grupo', () => {
    async function open(santas: SecretSanta[], group: Partial<Group> = {}) {
      start(GroupPage, { id: '4', ver: 'amigo-secreto' });
      request('GET', '/groups/4').flush({
        data: { id: 4, name: 'Familia', is_admin: true, members_count: 1, members: [], ...group },
      });
      request('GET', '/groups/4/secret-santas').flush({ data: santas });
      request('GET', '/discover?group=4&page=1').flush(page1([]));
      await settle();
    }

    it('?ver=amigo-secreto abre esa pestaña, y cuenta los que esperan mi respuesta', async () => {
      await open([
        navidad({
          id: 2,
          name: 'Año nuevo',
          me: { status: 'pendiente', wishlist: null, gives_to: null },
        }),
        navidad(),
      ]);

      const tab = page.querySelector('button[aria-pressed="true"]');
      expect(tab?.textContent).toContain('Amigo secreto');
      expect(tab?.querySelector('.segmented-count')?.textContent?.trim()).toBe('1');

      const rows = [...page.querySelectorAll('app-secret-santas-panel a')];
      expect(rows.map((row) => row.getAttribute('href'))).toEqual([
        '/grupos/4/amigo-secreto/2',
        '/grupos/4/amigo-secreto/1',
        '/grupos/4/amigo-secreto/nuevo',
      ]);
      expect(rows[0].textContent).toContain('Responde si participas');
      expect(rows[1].textContent).toContain('Participas · 3 en total');
    });

    it('sin ninguno, solo quien administra puede organizar uno', async () => {
      await open([], { is_admin: false });
      expect(text()).toContain('Lo organiza quien administra el grupo.');
      expect(button('Organizar amigo secreto')).toBeUndefined();
    });
  });

  describe('el detalle', () => {
    async function open(santa: SecretSanta) {
      start(SecretSantaPage, { id: '4', santa: '1' });
      request('GET', '/secret-santas/1').flush({ data: santa });
      request('GET', '/wishlists?page=1').flush(
        page1([
          { id: 7, name: 'Navidad', visibility: 'privada' },
          { id: 8, name: 'Cumpleaños', visibility: 'publica' },
        ]),
      );
      await settle();
    }

    it('después del sorteo dice a quién le regalo, con la lista que eligió para mí', async () => {
      await open(
        navidad({
          status: 'sorteado',
          pending_count: 0,
          participants: navidad().participants!.slice(0, 3),
          me: {
            status: 'aceptado',
            wishlist: null,
            gives_to: { user: person('camila'), wishlist: { id: 9, name: 'Para mi pieza' } },
          },
        }),
      );

      const hero = page.querySelector('section[aria-labelledby="le-regalas"]')!;
      expect(hero.querySelector('#le-regalas')?.textContent?.trim()).toBe('Le regalas a');
      expect(hero.querySelector('h2')?.textContent?.trim()).toBe('@camila');
      expect(page.querySelector('ion-button[href="/regalar/9"]')?.textContent).toContain(
        'Ver su lista «Para mi pieza»',
      );
      expect(button('Sortear')).toBeUndefined();
      expect(text()).toContain('Participan · 3');
    });

    it('la lista para quien me saque se guarda al elegirla', async () => {
      await open(navidad());
      const select = page.querySelector('select')!;
      expect([...select.options].map((option) => option.textContent?.trim())).toEqual([
        'Ninguna: que vea mis listas públicas',
        'Navidad (privada)',
        'Cumpleaños',
      ]);

      select.value = '7';
      select.dispatchEvent(new Event('change'));
      const sent = request('PATCH', '/secret-santas/1/participation');
      expect(sent.request.body).toEqual({ wishlist_id: 7 });
    });

    it('sortear avisa que quien no respondió queda fuera', async () => {
      await open(navidad());
      expect(text()).toContain('Sin responder · 1');

      confirmed = false;
      button('Sortear')!.click();
      await settle();
      expect(questions[0]).toContain('Participan 3. Quien no respondió queda fuera.');
      backend.verify();

      confirmed = true;
      button('Sortear')!.click();
      await settle();
      request('POST', '/secret-santas/1/draw');
    });

    it('con menos de tres no se puede sortear', async () => {
      await open(
        navidad({
          participants_count: 2,
          participants: navidad().participants!.slice(0, 2),
        }),
      );
      expect(text()).toContain('Hacen falta al menos tres personas que participen.');
      expect(button('Sortear')?.hasAttribute('disabled')).toBe(true);
    });

    it('si no respondí, me pregunta si participo', async () => {
      await open(
        navidad({ is_admin: false, me: { status: 'pendiente', wishlist: null, gives_to: null } }),
      );
      expect(page.querySelector('select')).toBeNull();

      button('Participar')!.click();
      request('PUT', '/secret-santas/1/participation').flush(null);
      await settle();
      expect(toasts).toEqual(['Participas. Te avisamos cuando se sortee.']);
    });
  });

  describe('organizarlo', () => {
    it('crea uno con el presupuesto y la fecha, y abre su detalle', async () => {
      start(SecretSantaFormPage, { id: '4' });
      await settle();
      const forward = vi.spyOn(TestBed.inject(NavController), 'navigateForward');
      forward.mockResolvedValue(true);

      const field = (selector: string, value: string) => {
        const input = page.querySelector<HTMLInputElement>(selector)!;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      field('input[type="number"]', '20000');
      field('input[type="date"]', '2026-12-24');
      fixture.detectChanges();
      page.querySelector('form')!.dispatchEvent(new Event('submit'));

      const sent = request('POST', '/groups/4/secret-santas');
      expect(sent.request.body).toEqual({
        name: `Navidad ${new Date().getFullYear()}`,
        budget: 20000,
        exchange_date: '2026-12-24',
      });
      sent.flush({ data: navidad({ id: 5 }) });
      await settle();
      expect(forward).toHaveBeenCalledWith(['/grupos', '4', 'amigo-secreto', 5], {
        replaceUrl: true,
      });
    });
  });

  describe('en Voy a regalar', () => {
    it('muestra a quién me tocó mientras no pase la fecha', async () => {
      const drawn = (id: number, date: string, username: string) =>
        navidad({
          id,
          name: `Amigo ${id}`,
          status: 'sorteado',
          exchange_date: date,
          me: {
            status: 'aceptado',
            wishlist: null,
            gives_to: { user: person(username), wishlist: null },
          },
        });

      start(ReservationsPage, {});
      request('GET', '/reservations?page=1').flush(page1([]));
      request('GET', '/secret-santas').flush({
        data: [drawn(1, inDays(15), 'bruno'), drawn(2, inDays(-3), 'camila'), navidad({ id: 3 })],
      });
      await settle();

      const rows = [...page.querySelectorAll('nav[aria-label="Amigos secretos"] a')];
      expect(rows.length).toBe(1);
      expect(rows[0].getAttribute('href')).toBe('/grupos/4/amigo-secreto/1');
      expect(rows[0].textContent?.replace(/\s+/g, ' ')).toContain('Le regalas a @bruno');
      expect(rows[0].textContent).toContain('Faltan 15 días');
    });
  });
});
