import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { NotificationsPage } from './notifications.page';

describe('NotificationsPage', () => {
  async function render(ver?: string) {
    await TestBed.configureTestingModule({
      imports: [NotificationsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NotificationsPage);
    if (ver) {
      fixture.componentRef.setInput('ver', ver);
    }
    fixture.detectChanges();
    fixture.componentInstance.ionViewWillEnter();

    const api = environment.apiUrl;
    backend
      .expectOne(({ url }) => url === `${api}/notifications`)
      .flush({
        data: [
          {
            id: 'a1',
            title: 'Respondieron tu pedido',
            detail: null,
            url: '/avisos?ver=solicitudes',
            read: true,
            created_at: null,
          },
        ],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      });
    backend
      .expectOne(`${api}/follows`)
      .flush({ data: { pending_for_me: [], followers: [], following: [], my_pending: [] } });
    backend.expectOne(`${api}/groups`).flush({ data: { groups: [], invitations: [] } });
    backend.expectOne(`${api}/secret-santas`).flush({ data: [] });
    backend.expectOne(`${api}/access`).flush({ data: { received: [], sent: [] } });
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    const isShown = (panel: string) => !page.querySelector(panel)?.closest('[hidden]');
    return {
      backend,
      page,
      shown: () => ['app-notices-panel', 'app-requests-panel'].filter(isShown),
      tap(selector: string, index = 0) {
        page.querySelectorAll<HTMLElement>(selector)[index].click();
        fixture.detectChanges();
      },
    };
  }

  it('cambiar de pestaña muestra la otra sin volver a cargar ni crear nada', async () => {
    const view = await render();
    const panels = [...view.page.querySelectorAll('app-notices-panel, app-requests-panel')];
    expect(view.shown()).toEqual(['app-notices-panel']);

    view.tap('.segmented-item', 1);
    expect(view.shown()).toEqual(['app-requests-panel']);
    view.tap('.segmented-item', 0);
    expect(view.shown()).toEqual(['app-notices-panel']);

    expect([...view.page.querySelectorAll('app-notices-panel, app-requests-panel')]).toEqual(
      panels,
    );
    view.backend.verify();
  });

  it('con ?ver=solicitudes abre en Solicitudes (la dirección vieja /solicitudes)', async () => {
    expect((await render('solicitudes')).shown()).toEqual(['app-requests-panel']);
  });

  it('un aviso que lleva a Solicitudes cambia de pestaña', async () => {
    const view = await render();
    view.tap('app-notices-panel [role="listitem"]');
    expect(view.shown()).toEqual(['app-requests-panel']);
  });
});
