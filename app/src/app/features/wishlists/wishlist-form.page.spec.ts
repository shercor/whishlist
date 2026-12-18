import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Notify } from '../../shared/notify';
import { WishlistFormPage } from './wishlist-form.page';

const api = environment.apiUrl;

describe('WishlistFormPage', () => {
  let backend: HttpTestingController;
  let fixture: ComponentFixture<WishlistFormPage>;
  let forward: { mock: { calls: unknown[][] } };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
        { provide: Notify, useValue: { toast: async () => undefined } },
      ],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    forward = vi.spyOn(TestBed.inject(NavController), 'navigateForward').mockResolvedValue(true);
  });

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };

  /** Crea «Verano» y responde que los míos para sumarle son `own`. */
  async function create(own: unknown[]) {
    fixture = TestBed.createComponent(WishlistFormPage);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const name = root.querySelector<HTMLInputElement>('input')!;
    name.value = 'Verano';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    root.querySelector('form')!.dispatchEvent(new Event('submit'));

    backend.expectOne(`${api}/wishlists`).flush({ data: { id: 12, name: 'Verano' } });
    await settle();
    backend
      .expectOne(
        ({ url, params }) => url === `${api}/gifts` && params.get('without_wishlist') === '12',
      )
      .flush({
        data: own,
        meta: { current_page: 1, last_page: 1, per_page: 20, total: own.length },
      });
    await settle();
  }

  it('creada, abre la elección de mis regalos, con la lista debajo para volver a ella', async () => {
    await create([{ id: 1, name: 'Lego', in_all_wishlists: true }]);

    expect(forward.mock.calls).toEqual([
      [['/listas', 12], { replaceUrl: true, animated: false }],
      [['/listas', 12, 'regalos', 'nuevo']],
    ]);
  });

  it('sin regalos que elegir, abre la lista vacía', async () => {
    await create([]);

    expect(forward.mock.calls).toEqual([[['/listas', 12], { replaceUrl: true }]]);
  });
});
