import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { SecretSanta, User, WishlistAccess } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { Notify } from '../../shared/notify';
import { RequestsPanel } from './requests-panel';

function person(username: string): User {
  return {
    username,
    handle: `@${username}`,
    display_name: `@${username}`,
    avatar: null,
    initials: username.slice(0, 1).toUpperCase(),
  };
}

function access(id: number, username: string, source: WishlistAccess['source']): WishlistAccess {
  return {
    id,
    status: 'aprobado',
    source,
    message: null,
    responded_at: null,
    user: person(username),
    wishlist: { id: 3, name: 'Navidad', owner: person('ana') },
  };
}

describe('RequestsPanel', () => {
  it('pregunta por los amigos secretos sin sortear, y no por los que ya respondí', async () => {
    await TestBed.configureTestingModule({
      imports: [RequestsPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
        { provide: AuthService, useValue: { refresh: vi.fn() } },
        { provide: Notify, useValue: { toast: vi.fn() } },
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const api = environment.apiUrl;
    const santa = (id: number, me: SecretSanta['me'], status: SecretSanta['status']) => ({
      id,
      name: `Navidad ${id}`,
      budget: 20000,
      exchange_date: null,
      status,
      group: { id: 4, name: 'Familia' },
      organizer: person('ana'),
      is_admin: false,
      participants_count: 2,
      pending_count: 1,
      me,
    });
    const flushAll = (santas: object[]) => {
      backend.expectOne(`${api}/follows`).flush({
        data: { pending_for_me: [], followers: [], following: [], my_pending: [] },
      });
      backend.expectOne(`${api}/groups`).flush({ data: { groups: [], invitations: [] } });
      backend.expectOne(`${api}/secret-santas`).flush({ data: santas });
      backend.expectOne(`${api}/access`).flush({ data: { received: [], sent: [] } });
    };

    const fixture = TestBed.createComponent(RequestsPanel);
    void fixture.componentInstance.load();
    flushAll([
      santa(1, { status: 'pendiente', wishlist: null, gives_to: null }, 'abierto'),
      santa(2, { status: 'aceptado', wishlist: null, gives_to: null }, 'abierto'),
      santa(3, null, 'sorteado'),
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const text = (page.textContent ?? '').replace(/\s+/g, ' ');

    expect(text).toContain('Por responder · 1');
    expect(text).toContain('@ana te invita al amigo secreto «Navidad 1»');
    expect(text).toContain('En «Familia» · Hasta $20.000');
    expect(text).not.toContain('Navidad 2');

    const participate = [...page.querySelectorAll('ion-button')].find(
      (one) => one.textContent?.trim() === 'Participar',
    )!;
    participate.click();
    const joined = backend.expectOne(`${api}/secret-santas/1/participation`);
    expect(joined.request.method).toBe('PUT');
    joined.flush(null);
    await new Promise((resolve) => setTimeout(resolve));
    flushAll([]);
    backend.verify();
  });

  it('en «Te pidieron una lista» deja fuera a quien invitaste o entró con el enlace', async () => {
    await TestBed.configureTestingModule({
      imports: [RequestsPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(RequestsPanel);
    void fixture.componentInstance.load();
    backend.expectOne(`${environment.apiUrl}/follows`).flush({
      data: { pending_for_me: [], followers: [], following: [], my_pending: [] },
    });
    backend.expectOne(`${environment.apiUrl}/groups`).flush({
      data: {
        groups: [],
        invitations: [
          { group: { id: 4, name: 'Familia', members_count: 3 }, invited_by: person('elena') },
        ],
      },
    });
    backend.expectOne(`${environment.apiUrl}/secret-santas`).flush({ data: [] });
    backend.expectOne(`${environment.apiUrl}/access`).flush({
      data: {
        received: [
          access(1, 'camila', 'solicitud'),
          access(2, 'bruno', 'invitacion'),
          access(3, 'sofi', 'enlace'),
        ],
        sent: [],
      },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('@camila');
    expect(text).not.toContain('@bruno');
    expect(text).not.toContain('@sofi');
    expect(text).toContain('Por responder · 1');
    expect(text).toContain('«Familia»');
    backend.verify();
  });
});
