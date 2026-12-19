import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { FollowStatus, UserProfile } from '../../core/api/models';
import { PeopleService } from '../../core/api/people.service';
import { AuthService } from '../../core/auth/auth.service';
import { Notify } from '../../shared/notify';
import { emptyTastes } from '../../shared/tastes';
import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  const bruno = (extra: Partial<UserProfile> = {}): UserProfile => ({
    username: 'bruno',
    handle: '@bruno',
    display_name: '@bruno',
    avatar: null,
    initials: 'BR',
    is_private: true,
    follow_status: null,
    profile_open: true,
    birthday: null,
    tastes: null,
    wishlists: [],
    ...extra,
  });

  async function render(profile: UserProfile) {
    const confirm = vi.fn().mockResolvedValue(false);
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        provideIonicAngular(),
        { provide: PeopleService, useValue: { show: vi.fn().mockResolvedValue(profile) } },
        { provide: AuthService, useValue: { user: signal({ username: 'ana' }) } },
        { provide: Notify, useValue: { confirm, toast: vi.fn() } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.componentRef.setInput('username', 'bruno');
    fixture.componentInstance.ionViewWillEnter();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return { root, fixture, confirm, text: () => root.textContent!.replace(/\s+/g, ' ') };
  }

  it.each<[FollowStatus | null, boolean]>([
    [null, true],
    ['pendiente', true],
    ['aceptado', false],
  ])('con follow_status %s, «Perfil privado» se ve: %s', async (status, shown) => {
    const { text } = await render(bruno({ follow_status: status }));
    expect(text().includes('Perfil privado')).toBe(shown);
  });

  it('siguiéndolo, el botón dice Siguiendo y pregunta antes de dejar de seguir', async () => {
    const { root, confirm } = await render(bruno({ follow_status: 'aceptado' }));
    const button = root.querySelector<HTMLElement>('.profile-action')!;
    expect(button.textContent?.trim()).toBe('Siguiendo');
    button.click();
    expect(confirm).toHaveBeenCalledWith(
      '¿Dejar de seguir a @bruno?',
      expect.any(String),
      'Dejar de seguir',
    );
  });

  it('con gustos, van en la misma tarjeta, en su propia columna', async () => {
    const { root } = await render(bruno({ tastes: { ...emptyTastes(), avoid: 'Tazas' } }));
    const card = root.querySelector('section.card')!;
    expect(card.querySelector('.profile-split')).not.toBeNull();
    expect(card.querySelector('.profile-side app-tastes-card')?.textContent).toContain('Tazas');
  });

  it('sin gustos, la tarjeta es solo quién es', async () => {
    const { root } = await render(bruno());
    expect(root.querySelector('.profile-split')).toBeNull();
    expect(root.querySelector('.profile-side')).toBeNull();
  });
});
