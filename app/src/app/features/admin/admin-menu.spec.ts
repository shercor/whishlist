import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular';
import { AdminMenu } from './admin-menu';

describe('AdminMenu', () => {
  const navigateRoot = vi.fn();

  /** Abre el menú, toca «Probar» y devuelve si el menú sigue abierto. */
  async function tryIt(wide: boolean): Promise<boolean> {
    vi.stubGlobal('matchMedia', () => ({ matches: wide }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: NavController, useValue: { navigateRoot } }],
    });
    const fixture = TestBed.createComponent(AdminMenu);
    const element: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    element.querySelector<HTMLElement>('button[aria-controls]')?.click();
    await fixture.whenStable();
    element.querySelector<HTMLElement>('#admin-menu footer ion-button')?.click();
    await fixture.whenStable();
    return element.querySelector('button[aria-controls]')?.getAttribute('aria-expanded') === 'true';
  }

  beforeEach(() => navigateRoot.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it('«Probar» pide la animación, que navigateRoot no hace por su cuenta', async () => {
    await tryIt(true);
    expect(navigateRoot).toHaveBeenCalledWith(expect.any(String), { animated: true });
  });

  it('en el teléfono «Probar» cierra el menú, que taparía la animación; en escritorio no', async () => {
    expect(await tryIt(false)).toBe(false);
    TestBed.resetTestingModule();
    expect(await tryIt(true)).toBe(true);
  });
});
