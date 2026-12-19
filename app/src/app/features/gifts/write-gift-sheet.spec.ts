import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Notify } from '../../shared/notify';
import { WriteGiftSheet } from './write-gift-sheet';

const api = environment.apiUrl;

describe('WriteGiftSheet', () => {
  let backend: HttpTestingController;
  let fixture: ComponentFixture<WriteGiftSheet>;
  let root: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WriteGiftSheet],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideIonicAngular()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  const page = (data: unknown[]) => ({
    data,
    meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
  });

  const cumple = { id: 7, name: 'Cumpleaños' };
  const navidad = { id: 9, name: 'Navidad' };
  const casa = { id: 11, name: 'Casa' };

  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  /** Abre la hoja como la abre Agregar un regalo: desde Mis deseos, en todas mis listas. */
  async function open({
    wishlistIds = [] as number[],
    allLists = true,
    link = null as string | null,
  } = {}) {
    fixture = TestBed.createComponent(WriteGiftSheet);
    root = fixture.nativeElement;
    fixture.componentRef.setInput('categories', [{ id: 3, name: 'Hogar', slug: 'hogar' }]);
    fixture.componentRef.setInput('wishlistIds', wishlistIds);
    fixture.componentRef.setInput('allLists', allLists);
    fixture.componentRef.setInput('link', link);
    fixture.detectChanges();
    await settle();
  }

  /** «Todas mis listas» y después una por lista. */
  const boxes = () => [...root.querySelectorAll<HTMLInputElement>('app-list-picker input')];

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

  it('desde una lista, esa viene marcada y se puede sumar otra', async () => {
    await open({ wishlistIds: [7], allLists: false });
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([cumple, navidad, casa]));
    await settle();

    // Solo esa, no «Todas mis listas»: agregar desde Cumpleaños no lo pone en las demás.
    expect(boxes().map((box) => box.checked)).toEqual([false, true, false, false]);
    await tap(boxes()[2]);

    await write('input[required]', 'Juguete');
    await write('select', '3', 'change');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    const request = backend.expectOne(`${api}/gifts`);
    expect(request.request.body).toMatchObject({
      name: 'Juguete',
      category_id: 3,
      in_all_wishlists: false,
      wishlist_ids: [7, 9],
    });
    request.flush({ data: {} });
  });

  it('desde Mis deseos, en todas mis listas', async () => {
    await open();
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([cumple]));
    await settle();

    expect(boxes().map((box) => box.checked)).toEqual([true, true]);
    expect(boxes()[1].disabled).toBe(true);
    expect(root.querySelector('app-list-picker')!.textContent).toContain('las que crees después');

    await write('input[required]', 'Juguete');
    await write('select', '3', 'change');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    expect(backend.expectOne(`${api}/gifts`).request.body).toMatchObject({
      in_all_wishlists: true,
      wishlist_ids: [],
    });
  });

  it('sin ninguna lista avisa antes de guardar, y si prefiere elegir, no guarda', async () => {
    const ask = vi.spyOn(TestBed.inject(Notify), 'ask').mockResolvedValue(false);
    await open();
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([cumple]));
    await settle();

    // Desmarcar «Todas mis listas» deja las listas sin marcar.
    await tap(boxes()[0]);
    expect(boxes().map((box) => box.checked)).toEqual([false, false]);
    expect(root.querySelector('app-list-picker')!.textContent).toContain('solo tú lo ves');

    await write('input[required]', 'Juguete');
    await write('select', '3', 'change');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    expect(ask).toHaveBeenCalledOnce();
    backend.expectNone(`${api}/gifts`);
  });

  it('cerrar con algo escrito pregunta antes, y sin nada, no', async () => {
    const confirm = vi.spyOn(TestBed.inject(Notify), 'confirm').mockResolvedValue(false);
    await open();
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([]));
    const sheet = fixture.componentInstance;

    expect(await sheet.canLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();

    await write('input[required]', 'Juguete');
    expect(await sheet.canLeave()).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('un link pegado en el buscador se lee al abrir', async () => {
    await open({ link: 'https://www.paris.cl/consola-123.html' });
    backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([]));
    const request = backend.expectOne(`${api}/link-previews`);
    expect(request.request.body).toEqual({ url: 'https://www.paris.cl/consola-123.html' });
  });

  describe('completar desde el link', () => {
    const link =
      'https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/?srsltid=AY6E';
    const preview = {
      url: 'https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/',
      name: 'Consola Nintendo Switch 2',
      image_url: 'https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg',
      price: 629900,
      currency: 'CLP',
      page_read: true,
    };

    async function manual() {
      await open();
      backend.expectOne(({ url }) => url === `${api}/wishlists`).flush(page([]));
      await settle();
    }

    const value = (selector: string) => root.querySelector<HTMLInputElement>(selector)!.value;
    // Los espacios como se ven: el HTML junta los seguidos en uno.
    const status = () =>
      root.querySelector('#gift-url-status')!.textContent?.replace(/\s+/g, ' ').trim();

    async function completeWith(response: unknown) {
      await write('#gift-url', link);
      await tap(root.querySelector('#gift-url + ion-button'));
      const request = backend.expectOne(`${api}/link-previews`);
      expect(request.request.body).toEqual({ url: link });
      request.flush({ data: response });
      await settle();
    }

    it('llena el nombre, la foto y el precio, y los guarda con el regalo', async () => {
      await manual();
      await completeWith(preview);

      expect(value('#gift-url')).toBe(preview.url);
      expect(value('input[required]')).toBe('Consola Nintendo Switch 2');
      expect(value('input[type="number"]')).toBe('629900');
      expect(root.querySelector('img[alt="La foto de la tienda"]')?.getAttribute('src')).toBe(
        preview.image_url,
      );
      expect(status()).toBe('Completamos el nombre, la foto y el precio.');

      await write('select', '3', 'change');
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
      const request = backend.expectOne(`${api}/gifts`);
      expect(request.request.body).toMatchObject({
        name: 'Consola Nintendo Switch 2',
        url: preview.url,
        image_url: preview.image_url,
        reference_price: 629900,
      });
      request.flush({ data: {} });
    });

    it('no pisa lo que la persona escribió, ni pone un precio que no es en pesos', async () => {
      await manual();
      await write('input[required]', 'La Switch para Tomás');
      await completeWith({ ...preview, price: 449.99, currency: 'USD' });

      expect(value('input[required]')).toBe('La Switch para Tomás');
      expect(value('input[type="number"]')).toBe('');
      expect(status()).toBe('Completamos la foto.');
    });

    it('si la tienda no deja leer su página, dice qué se consiguió igual', async () => {
      await manual();
      await completeWith({
        ...preview,
        image_url: null,
        price: null,
        currency: null,
        page_read: false,
      });

      expect(value('input[required]')).toBe('Consola Nintendo Switch 2');
      // Sin foto, dice cómo ponerla a mano.
      expect(status()).toBe(
        'La tienda no deja leer su página. Conseguimos el nombre. Para la foto, cópiala en la tienda y pégala aquí.',
      );
    });

    it('con la excepción de una tienda grande, también la foto', async () => {
      await manual();
      await completeWith({ ...preview, price: null, currency: null, page_read: false });

      expect(root.querySelector('img[alt="La foto de la tienda"]')).not.toBeNull();
      expect(status()).toBe('La tienda no deja leer su página. Conseguimos el nombre y la foto.');
    });

    it('quitar la foto de la tienda no la manda al guardar', async () => {
      await manual();
      await completeWith(preview);
      await tap(root.querySelector('button[aria-label="Quitar foto"]'));

      expect(root.querySelector('.photo-frame')).toBeNull();
      await write('select', '3', 'change');
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
      const request = backend.expectOne(`${api}/gifts`);
      expect(request.request.body.image_url).toBeUndefined();
      request.flush({ data: {} });
    });

    /** Lo que trae el portapapeles: archivos o textos por tipo, como lo da el navegador. */
    function clipboard({ files = [] as File[], text = {} as Record<string, string> } = {}) {
      return {
        files,
        items: [],
        getData: (type: string) => text[type] ?? '',
      } as unknown as DataTransfer;
    }

    async function paste(target: Element, data: DataTransfer) {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: data });
      target.dispatchEvent(event);
      await settle();
      return event;
    }

    it('una foto copiada en la tienda se pega en cualquier parte de la hoja', async () => {
      vi.stubGlobal(
        'URL',
        Object.assign(URL, {
          createObjectURL: () => 'blob:foto',
          revokeObjectURL: () => undefined,
        }),
      );
      await manual();
      await completeWith({ ...preview, image_url: null, price: null, page_read: false });
      expect(status()).toContain('Para la foto, cópiala en la tienda y pégala aquí.');

      const photo = new File(['png'], 'foto.png', { type: 'image/png' });
      // Con el foco en el nombre: la imagen va a la foto, no al texto.
      const event = await paste(
        root.querySelector('input[required]')!,
        clipboard({ files: [photo], text: { 'text/html': '<img src="https://x.cl/a.png">' } }),
      );

      expect(event.defaultPrevented).toBe(true);
      expect(root.querySelector('img[alt="La foto elegida"]')?.getAttribute('src')).toBe(
        'blob:foto',
      );
      // La pista ya no hace falta.
      expect(status()).toBe('La tienda no deja leer su página. Conseguimos el nombre.');
      vi.unstubAllGlobals();
    });

    it('el link de una foto pegado en el del producto queda como la foto, sin leerlo', async () => {
      await manual();
      const foto = 'https://assets.adidas.com/images/w_600/abc/Traje_KT4556_01_standard.jpg';
      await paste(root.querySelector('#gift-url')!, clipboard({ text: { 'text/plain': foto } }));

      backend.expectNone(`${api}/link-previews`);
      expect(value('#gift-url')).toBe('');
      expect(root.querySelector('img[alt="La foto de la tienda"]')?.getAttribute('src')).toBe(foto);
    });

    it('un texto pegado en la descripción sigue siendo texto, aunque traiga una foto', async () => {
      await manual();
      const event = await paste(
        root.querySelector('textarea')!,
        clipboard({ text: { 'text/html': '<p>Talla M <img src="https://x.cl/a.jpg"></p>' } }),
      );

      expect(event.defaultPrevented).toBe(false);
      expect(root.querySelector('.photo-frame')).toBeNull();
    });
  });
});
