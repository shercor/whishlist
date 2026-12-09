import { Type } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavController, ViewWillEnter, provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Group, GroupMember, User } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { Notify } from '../../shared/notify';
import { GroupFormPage } from './group-form.page';
import { GroupInvitePage } from './group-invite.page';
import { GroupLinkPage } from './group-link.page';
import { GroupPage } from './group.page';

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

function member(username: string, fields: Partial<GroupMember> = {}): GroupMember {
  return { status: 'aceptado', is_admin: false, user: person(username), ...fields };
}

/** El grupo como lo ve Ana, que es quien tiene la sesión. */
function familia(fields: Partial<Group> = {}): Group {
  const members = fields.members ?? [member('ana', { is_admin: true }), member('bruno')];
  return {
    id: 4,
    name: 'Familia',
    is_admin: true,
    invite_token: 'secreto',
    members_count: members.length,
    ...fields,
    members,
  };
}

describe('Grupos', () => {
  let backend: HttpTestingController;
  let fixture: ComponentFixture<ViewWillEnter>;
  let page: HTMLElement;
  let confirmed: boolean;
  const toasts: string[] = [];

  function start(component: Type<ViewWillEnter>, inputs: Record<string, string>) {
    confirmed = true;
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
            confirm: async () => confirmed,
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
  /** Por su texto o su title: Ionic mueve el aria-label de ion-button a un botón interno. */
  const button = (title: string) =>
    [...page.querySelectorAll<HTMLElement>('ion-button, button')].find(
      (one) => one.textContent?.trim() === title || one.title === title,
    );

  describe('el grupo', () => {
    async function open(group: Group) {
      start(GroupPage, { id: '4' });
      request('GET', '/groups/4').flush({ data: group });
      request('GET', '/groups/4/secret-santas').flush({ data: [] });
      request('GET', '/discover?group=4&page=1').flush({
        data: [
          {
            id: 9,
            name: 'Navidad de Bruno',
            description: null,
            visibility: 'publica',
            event_date: null,
            gifts_count: 2,
            is_mine: false,
            owner: person('bruno'),
          },
        ],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      });
      await settle();
    }

    it('abre en las listas de los demás, y quien administra puede invitar y configurar', async () => {
      await open(familia());

      expect(page.querySelector('button[aria-pressed="true"]')?.textContent).toContain(
        'Listas · 1',
      );
      expect(page.querySelector('a[href="/regalar/9"]')?.textContent).toContain('Navidad de Bruno');
      expect(page.querySelector('.floating-button')?.getAttribute('href')).toBe(
        '/grupos/4/invitar',
      );
      expect(button('Configurar')).toBeDefined();
      expect(button('Sacar a @bruno')).toBeDefined();
      expect(button('Sacar a @ana')).toBeUndefined();
    });

    it('a quien no administra no le ofrece nada de eso, solo salir', async () => {
      await open(
        familia({ is_admin: false, members: [member('bruno', { is_admin: true }), member('ana')] }),
      );

      expect(page.querySelector('.floating-button')).toBeNull();
      expect(button('Configurar')).toBeUndefined();
      expect(button('Sacar a @bruno')).toBeUndefined();

      const back = vi.spyOn(TestBed.inject(NavController), 'navigateBack').mockResolvedValue(true);
      button('Salir del grupo')!.click();
      await settle();
      request('DELETE', '/groups/4/membership').flush(null);
      await settle();
      expect(back).toHaveBeenCalledWith('/amigos?ver=grupos');
    });

    it('si es la única que administra, para salir tiene que nombrar a otra persona', async () => {
      await open(familia());
      expect(button('Salir del grupo')).toBeUndefined();
      expect(button('Nombrar a alguien')).toBeDefined();
    });

    it('sacar a alguien pregunta antes, y los invitados van aparte de los integrantes', async () => {
      await open(
        familia({
          members: [
            member('ana', { is_admin: true }),
            member('bruno'),
            member('diego', { status: 'pendiente' }),
          ],
        }),
      );
      expect(text()).toContain('Integrantes · 2');
      expect(text()).toContain('Esperando respuesta · 1');

      confirmed = false;
      button('Sacar a @bruno')!.click();
      await settle();
      backend.verify();

      confirmed = true;
      button('Sacar a @bruno')!.click();
      await settle();
      request('DELETE', '/groups/4/members/bruno');
    });
  });

  describe('configurarlo', () => {
    async function open() {
      start(GroupFormPage, { id: '4' });
      request('GET', '/groups/4').flush({ data: familia() });
      await settle();
    }
    const toggle = (index: number) => page.querySelectorAll('ion-toggle')[index];
    const flip = (index: number, checked: boolean) => {
      toggle(index).checked = checked;
      toggle(index).dispatchEvent(new CustomEvent('ionChange', { detail: { checked } }));
    };

    it('nombrar administrador se guarda al tocarlo', async () => {
      await open();
      flip(1, true);
      const sent = request('PATCH', '/groups/4/members/bruno');
      expect(sent.request.body).toEqual({ is_admin: true });
      sent.flush({ data: member('bruno', { is_admin: true }) });
      await settle();
      request('GET', '/groups/4').flush({ data: familia() });
      await settle();
      expect(toasts).toEqual(['@bruno ahora administra el grupo.']);
    });

    it('si la API no lo permite, el interruptor vuelve y dice por qué', async () => {
      await open();
      flip(0, false);
      await settle();
      const reason = 'El grupo se quedaría sin administrador. Nombra a otro primero.';
      request('PATCH', '/groups/4/members/ana').flush(
        { errors: { group: [reason] } },
        { status: 422, statusText: 'Unprocessable' },
      );
      await settle();
      expect(toggle(0).checked).toBe(true);
      expect(toasts).toEqual([reason]);
    });
  });

  describe('invitar', () => {
    it('da el enlace completo y ofrece a mis amigos que no están', async () => {
      start(GroupInvitePage, { id: '4' });
      request('GET', '/groups/4').flush({
        data: familia({
          members: [
            member('ana', { is_admin: true }),
            member('bruno'),
            member('diego', { status: 'pendiente' }),
          ],
        }),
      });
      const follow = (id: number, fields: object) => ({ id, status: 'aceptado', ...fields });
      request('GET', '/follows').flush({
        data: {
          pending_for_me: [],
          my_pending: [],
          following: [
            follow(1, { followed: person('bruno') }),
            follow(2, { followed: person('camila') }),
          ],
          // Camila me sigue y la sigo: sale una sola vez.
          followers: [
            follow(3, { follower: person('camila') }),
            follow(4, { follower: person('diego') }),
          ],
        },
      });
      await settle();

      const link = page.querySelector<HTMLInputElement>('input[readonly]')!;
      expect(link.value).toBe(`${location.origin}/g/secreto`);
      const rows = [...page.querySelectorAll('app-person-row')].map((row) =>
        row.textContent?.replace(/\s+/g, ' ').trim(),
      );
      expect(rows.length).toBe(2);
      expect(rows[0]).toContain('@camila');
      expect(rows[1]).toContain('@diego');
      expect(rows[1]).toContain('Invitación enviada');

      button('Invitar')!.click();
      const sent = request('POST', '/groups/4/members');
      expect(sent.request.body).toEqual({ username: 'camila' });
      sent.flush({ data: member('camila', { status: 'pendiente' }) });
      await settle();
      expect(button('Invitar')).toBeUndefined();
      expect(text().match(/Invitación enviada/g)?.length).toBe(2);
    });
  });

  describe('el enlace', () => {
    const preview = { id: 4, name: 'Familia', members_count: 3 };

    it('dice de qué grupo es y no une a nadie hasta tocar «Unirme»', async () => {
      start(GroupLinkPage, { token: 'secreto' });
      request('GET', '/group-links/secreto').flush({ data: { ...preview, is_member: false } });
      await settle();
      expect(page.querySelector('h1')?.textContent?.trim()).toBe('Familia');
      expect(text()).toContain('ellos ven tus listas públicas');
      backend.verify();

      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      button('Unirme')!.click();
      request('POST', '/group-links/secreto').flush({ data: preview });
      await settle();
      expect(navigate).toHaveBeenCalledWith(['/grupos', 4], { replaceUrl: true });
    });

    it('si ya estoy adentro, lleva directo al grupo', async () => {
      start(GroupLinkPage, { token: 'secreto' });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      request('GET', '/group-links/secreto').flush({ data: { ...preview, is_member: true } });
      await settle();
      expect(navigate).toHaveBeenCalledWith(['/grupos', 4], { replaceUrl: true });
    });

    it('si lo cambiaron, dice a quién pedirlo', async () => {
      start(GroupLinkPage, { token: 'viejo' });
      request('GET', '/group-links/viejo').flush(null, { status: 404, statusText: 'Not Found' });
      await settle();
      expect(text()).toContain('Este enlace no abre ningún grupo');
    });
  });
});
