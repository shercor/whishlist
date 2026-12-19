import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController, provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Notify } from '../../shared/notify';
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

  describe('escribirlo yo', () => {
    /** Lo que la pantalla le pasa a la hoja. Ionic, al abrirla, pregunta por el ancho de la pantalla. */
    const writer = () =>
      fixture.componentInstance as unknown as {
        writing: () => boolean;
        writerLink: () => string | null;
      };

    // Sin deshacerlo al terminar: Ionic termina de abrir la hoja después de la prueba.
    beforeEach(() => {
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
          matches: false,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        })),
      );
    });

    it('desde Mis deseos es solo el catálogo, sin pestañas, y el botón abre la hoja', async () => {
      await open();
      expect(tabs()).toEqual([]);
      expect(writer().writing()).toBe(false);

      // El de escritorio, junto al título; en el teléfono está el flotante, que hace lo mismo.
      await tap(
        [...root.querySelectorAll('ion-button')].find(
          (button) => button.textContent?.trim() === 'Escribirlo yo',
        ),
      );
      expect(writer().writing()).toBe(true);
      expect(writer().writerLink()).toBeNull();
      expect(root.querySelector('.floating-slot')!.textContent).toContain('Escribirlo yo');
    });

    it('pegar un link en el buscador abre la hoja con ese link, sin buscarlo', async () => {
      await open();
      const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
      const paste = new Event('paste', { cancelable: true }) as ClipboardEvent;
      Object.defineProperty(paste, 'clipboardData', {
        value: { getData: () => 'Mira esto: https://www.paris.cl/consola-123.html' },
      });
      search.dispatchEvent(paste);
      await settle();

      expect(paste.defaultPrevented).toBe(true);
      expect(writer().writing()).toBe(true);
      expect(writer().writerLink()).toBe('https://www.paris.cl/consola-123.html');
      backend.expectNone(({ url }) => url === `${api}/products`);
    });
  });

  it('desde una lista ofrece los que ya tengo, y los suma sin salir', async () => {
    const back = vi.spyOn(TestBed.inject(NavController), 'navigateBack').mockResolvedValue(true);
    const gift = { name: 'Dixit', notes: null, priority: 'media', received: false };
    await open('7', [
      { ...gift, id: 1, wishlists: [navidad] },
      { ...gift, id: 2, name: 'Dune', wishlists: [] },
    ]);
    expect(tabs()).toEqual(['Mis deseos', 'Del catálogo']);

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

  it('los que están en todas ya vienen en la lista, y sacarlos pregunta antes', async () => {
    const ask = vi.spyOn(TestBed.inject(Notify), 'ask').mockResolvedValue(true);
    const gift = { name: 'Lego', notes: null, priority: 'media', received: false };
    await open('7', [{ ...gift, id: 3, wishlists: [cumple, navidad], in_all_wishlists: true }]);

    const row = () =>
      root
        .querySelector('app-own-gifts [role="listitem"]')!
        .textContent?.replace(/\s+/g, ' ')
        .trim();
    expect(row()).toBe('Lego En todas tus listas En la lista');
    // Ya hay algo en la lista: se puede terminar sin sumar nada.
    expect(root.querySelector('app-own-gifts')!.textContent).toContain('Listo');

    // Por su ícono: ion-button se lleva el aria-label a su botón interno.
    await tap(
      root.querySelector('app-own-gifts ion-icon[name="close-outline"]')!.closest('ion-button'),
    );
    expect(ask).toHaveBeenCalledOnce();
    const request = backend.expectOne(`${api}/wishlists/7/gifts/3`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await settle();

    expect(row()).toBe('Lego Navidad Agregar');
  });
});
