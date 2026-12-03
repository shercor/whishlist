import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Follow, User } from '../../core/api/models';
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
  async function render(ver?: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [FollowsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(FollowsPage);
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
      },
    });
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
});
