import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { GiftFormPage } from './gift-form.page';

const api = environment.apiUrl;

describe('GiftFormPage', () => {
  let backend: HttpTestingController;
  let fixture: ComponentFixture<GiftFormPage>;
  let root: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GiftFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideIonicAngular(),
      ],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  const page = (data: unknown[]) => ({
    data,
    meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
  });

  const cumple = { id: 7, name: 'Cumpleaños' };
  const navidad = { id: 9, name: 'Navidad' };

  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  /** Abre la pantalla, desde una lista si se da su id; `own` son los míos que no están en ella. */
  async function open(id?: string, own: unknown[] = []) {
    fixture = TestBed.createComponent(GiftFormPage);
    root = fixture.nativeElement;
    if (id) {
      fixture.componentRef.setInput('id', id);
    }
    fixture.detectChanges();
    fixture.componentInstance.ionViewWillEnter();
    backend
      .expectOne(`${api}/categories`)
      .flush({ data: [{ id: 3, name: 'Hogar', slug: 'hogar' }] });
    backend.expectOne(({ url }) => url === `${api}/products`).flush(page([]));
    if (id) {
      backend.expectOne(`${api}/wishlists/${id}`).flush({ data: cumple });
      backend
        .expectOne(
          ({ url, params }) => url === `${api}/gifts` && params.get('without_wishlist') === id,
        )
        .flush(page(own));
    }
    await settle();
  }

  const tabs = () =>
    [...root.querySelectorAll('.segmented-item')].map((tab) => tab.textContent?.trim());

  async function tap(element: Element | null | undefined) {
    (element as HTMLElement).click();
    await settle();
  }

  async function write(selector: string, value: string, event = 'input') {
    const field = root.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event(event));
    await settle();
  }

  it('escrito a mano desde una lista: esa viene marcada y se puede sumar otra', async () => {
    await open('7');
    // Sin regalos que sumar, no hay pestaña Mis regalos.
    expect(tabs()).toEqual(['Del catálogo', 'Escribirlo yo']);

    await tap(root.querySelectorAll('.segmented-item')[1]);
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([cumple, navidad]));
    await settle();

    const boxes = [...root.querySelectorAll<HTMLInputElement>('app-list-picker input')];
    expect(boxes.map((box) => box.checked)).toEqual([true, false]);
    await tap(boxes[1]);

    await write('input[required]', 'Juguete');
    await write('select', '3', 'change');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));

    const request = backend.expectOne(`${api}/gifts`);
    expect(request.request.body).toMatchObject({
      name: 'Juguete',
      category_id: 3,
      wishlist_ids: [7, 9],
    });
    request.flush({ data: {} });
  });

  it('desde Mis regalos, sin listas marcadas', async () => {
    await open();
    expect(tabs()).toEqual(['Del catálogo', 'Escribirlo yo']);

    await tap(root.querySelectorAll('.segmented-item')[1]);
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([cumple]));
    await settle();

    expect(root.querySelector<HTMLInputElement>('app-list-picker input')!.checked).toBe(false);
    expect(root.querySelector('app-list-picker')!.textContent).toContain('solo tú lo ves');
  });

  it('desde una lista ofrece los que ya tengo, y los suma sin salir', async () => {
    const back = vi.spyOn(TestBed.inject(NavController), 'navigateBack').mockResolvedValue(true);
    const gift = { name: 'Dixit', notes: null, priority: 'media', received: false };
    await open('7', [
      { ...gift, id: 1, wishlists: [navidad] },
      { ...gift, id: 2, name: 'Dune', wishlists: [] },
    ]);
    expect(tabs()).toEqual(['Mis regalos', 'Catálogo', 'Escribirlo']);

    const rows = () =>
      [...root.querySelectorAll('app-own-gifts [role="listitem"]')].map((row) =>
        row.textContent?.replace(/\s+/g, ' ').trim(),
      );
    expect(rows()).toEqual(['Dixit Navidad Agregar', 'Dune Sin lista Agregar']);

    await tap(root.querySelector('app-own-gifts ion-button'));
    const request = backend.expectOne(`${api}/wishlists/7/gifts/1`);
    expect(request.request.method).toBe('PUT');
    request.flush(null);
    await settle();
    expect(rows()[0]).toBe('Dixit Navidad En la lista');
    expect(back).not.toHaveBeenCalled();

    // Ir a otra pestaña y volver no olvida lo que se sumó.
    await tap(root.querySelectorAll('.segmented-item')[1]);
    await tap(root.querySelectorAll('.segmented-item')[0]);
    expect(rows()[0]).toBe('Dixit Navidad En la lista');

    await tap([...root.querySelectorAll('app-own-gifts ion-button')].at(-1));
    expect(back).toHaveBeenCalledExactlyOnceWith(['/listas', '7']);
  });
});
