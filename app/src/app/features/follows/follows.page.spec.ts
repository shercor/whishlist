import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Follow, FollowLists, GroupLists, User } from '../../core/api/models';
import { FollowsPage } from './follows.page';

function person(username: string): User {
  return {
    username,
    handle: `@${username}`,
    display_name: `@${username}`,
    avatar: null,
    initials: username.slice(0, 1).toUpperCase(),
  };
}

function follow(id: number, fields: Partial<Follow>): Follow {
  return { id, status: 'aceptado', ...fields };
}

describe('FollowsPage', () => {
  let fixture: ComponentFixture<FollowsPage>;
  let backend: HttpTestingController;

  async function render(
    ver?: string,
    lists: Partial<FollowLists> = {},
    groups: Partial<GroupLists> = {},
    santas: object[] = [],
  ): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [FollowsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(FollowsPage);
    if (ver) {
      fixture.componentRef.setInput('ver', ver);
    }
    fixture.componentInstance.ionViewWillEnter();
    backend.expectOne(`${environment.apiUrl}/follows`).flush({
      data: {
        pending_for_me: [],
        followers: [follow(1, { follower: person('bruno') })],
        following: [follow(2, { followed: person('camila') })],
        my_pending: [follow(3, { status: 'pendiente', followed: person('diego') })],
        ...lists,
      },
    });
    backend.expectOne(`${environment.apiUrl}/groups`).flush({
      data: { groups: [], invitations: [], ...groups },
    });
    backend.expectOne(`${environment.apiUrl}/secret-santas`).flush({ data: santas });
    await fixture.whenStable();
    fixture.detectChanges();
    backend.verify();
    return fixture.nativeElement;
  }

  const pressed = (page: HTMLElement) =>
    page.querySelector('button[aria-pressed="true"]')?.textContent?.replace(/\s+/g, ' ').trim();

  it('abre en «Sigues a», con lo que pediste y no te aceptan al final', async () => {
    const page = await render();

    expect(pressed(page)).toBe('Sigues a · 1');
    expect(page.textContent).toContain('@camila');
    expect(page.textContent).toContain('Esperando respuesta · 1');
    expect(page.textContent).toContain('@diego');
    expect(page.textContent).not.toContain('@bruno');
  });

  it('con ?ver=te-siguen abre en quién te sigue (el aviso de un seguidor nuevo)', async () => {
    const page = await render('te-siguen');

    expect(pressed(page)).toBe('Te siguen · 1');
    expect(page.textContent).toContain('@bruno');
    expect(page.textContent).not.toContain('@camila');
  });

  const title = (page: HTMLElement) => page.querySelector('h1')?.textContent?.trim();
  const floating = (page: HTMLElement) => page.querySelector<HTMLElement>('.floating-button');

  it('«Buscar amigos» toma el lugar de tus amigos, con el campo enfocado en el mismo toque', async () => {
    const page = await render();
    expect(title(page)).toBe('Amigos');
    expect(page.querySelector('input')).toBeNull();

    floating(page)!.click();
    // Sin esperar nada: en el iPhone el teclado solo se abre si el foco llega dentro del toque.
    expect(document.activeElement).toBe(page.querySelector('input[type="search"]'));
    expect(title(page)).toBe('Buscar amigos');
    expect(page.textContent).not.toContain('@camila');
    expect(floating(page)).toBeNull();

    page.querySelector<HTMLElement>('ion-button[aria-label="Cerrar la búsqueda"]')!.click();
    fixture.detectChanges();
    expect(title(page)).toBe('Amigos');
    expect(page.textContent).toContain('@camila');
  });

  it('al volver de un perfil, la búsqueda sigue donde estaba y no abre el teclado', async () => {
    const page = await render('buscar');
    expect(title(page)).toBe('Buscar amigos');
    const field = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    fixture.componentInstance.ionViewDidEnter();
    expect(document.activeElement).toBe(field);

    field.value = 'eva';
    field.dispatchEvent(new Event('input'));
    field.blur();
    await new Promise((resolve) => setTimeout(resolve, 320));
    backend
      .expectOne((request) => request.urlWithParams.includes('eva'))
      .flush({ data: [person('eva_soto')] });
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    fixture.componentInstance.ionViewDidEnter();
    expect(page.textContent).toContain('@eva_soto');
    expect(document.activeElement).not.toBe(field);
  });

  it('sin seguir a nadie, «Buscar amigos» va en el medio y no también abajo', async () => {
    const page = await render(undefined, { following: [] });
    expect(page.textContent).toContain('Todavía no sigues a nadie');
    expect(floating(page)).toBeNull();

    page.querySelectorAll<HTMLElement>('.segmented-item')[1].click();
    fixture.detectChanges();
    expect(floating(page)?.textContent?.trim()).toBe('Buscar amigos');
  });

  const familia = { id: 4, name: 'Familia', members_count: 3, is_admin: true };

  it('con ?ver=grupos abre en mis grupos, y el botón de abajo crea uno en vez de buscar', async () => {
    // Un amigo secreto en curso en ese grupo, sin fecha.
    const santa = {
      id: 1,
      name: 'Navidad',
      status: 'abierto',
      exchange_date: null,
      group: { id: 4, name: 'Familia' },
      me: { status: 'pendiente', wishlist: null, gives_to: null },
    };
    const page = await render('grupos', {}, { groups: [familia] }, [santa]);

    expect(pressed(page)).toBe('Grupos · 1');
    const row = page.querySelector('a[href="/grupos/4"]');
    expect(row?.textContent).toContain('3 integrantes');
    expect(row?.querySelector('.event-chip')?.textContent?.trim()).toBe('Amigo secreto');
    expect(page.querySelectorAll('.floating-button').length).toBe(1);
    expect(floating(page)?.getAttribute('href')).toBe('/grupos/nuevo');
  });

  it('una invitación se marca en la pestaña y se acepta ahí mismo', async () => {
    const page = await render(
      undefined,
      {},
      {
        invitations: [{ group: familia, invited_by: person('ana') }],
      },
    );
    const tab = page.querySelectorAll<HTMLElement>('.segmented-item')[2];
    expect(tab.querySelector('.segmented-count')?.textContent).toBe('1');

    tab.click();
    fixture.detectChanges();
    // Sin ningún grupo, crear va en el medio y no también abajo.
    expect(floating(page)).toBeNull();
    const item = page.querySelector('app-request-item')!;
    expect(item.textContent?.replace(/\s+/g, ' ')).toContain('@ana te invitó a «Familia»');

    const join = [...item.querySelectorAll('ion-button')].at(-1)!;
    expect(join.textContent?.trim()).toBe('Unirme');
    join.click();
    const request = backend.expectOne(`${environment.apiUrl}/groups/4/membership`);
    expect(request.request.method).toBe('PUT');
  });
});
