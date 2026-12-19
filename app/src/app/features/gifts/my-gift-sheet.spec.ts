import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { environment } from '../../../environments/environment';
import { Gift, Wishlist } from '../../core/api/models';
import { Notify } from '../../shared/notify';
import { MyGiftSheet } from './my-gift-sheet';

const api = environment.apiUrl;

describe('MyGiftSheet', () => {
  const cumple = { id: 7, name: 'Cumpleaños' } as Wishlist;
  const navidad = { id: 9, name: 'Navidad' } as Wishlist;
  const gift: Gift = {
    id: 1,
    name: 'Dixit',
    notes: 'En español',
    priority: 'media',
    received: false,
    wishlists: [cumple],
  };

  /** `answer` es lo que se responde a lo que pregunte; `asked`, lo que preguntó. */
  async function render(wishlist: Wishlist | null, shown: Gift = gift, answer = true) {
    const asked: string[] = [];
    await TestBed.configureTestingModule({
      imports: [MyGiftSheet],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
        {
          provide: Notify,
          useValue: {
            toast: async () => undefined,
            confirm: async () => true,
            ask: async (header: string) => {
              asked.push(header);
              return answer;
            },
          },
        },
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyGiftSheet);
    fixture.componentRef.setInput('gift', shown);
    fixture.componentRef.setInput('wishlist', wishlist);
    const changed: Gift[] = [];
    fixture.componentInstance.changed.subscribe((one) => changed.push(one));
    fixture.detectChanges();
    backend
      .expectOne(({ url }) => url === `${api}/wishlists`)
      .flush({
        data: [cumple, navidad],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 },
      });
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    await settle();
    const root: HTMLElement = fixture.nativeElement;
    const button = (title: string) =>
      [...root.querySelectorAll('button')].find((one) => one.textContent?.trim() === title);
    const boxes = () => [...root.querySelectorAll<HTMLInputElement>('app-list-picker input')];
    const submit = async () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    };
    return { backend, root, changed, button, settle, boxes, submit, asked };
  }

  it('guarda en qué listas va junto con lo demás', async () => {
    const view = await render(null);
    // «Todas mis listas», Cumpleaños y Navidad.
    expect(view.boxes().map((box) => box.checked)).toEqual([false, true, false]);

    view.boxes()[1].click();
    view.boxes()[2].click();
    await view.submit();

    const request = view.backend.expectOne(`${api}/gifts/1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toMatchObject({
      notes: 'En español',
      in_all_wishlists: false,
      wishlist_ids: [9],
    });
    request.flush({ data: { ...gift, wishlists: [navidad] } });
    await view.settle();
    expect(view.changed.at(-1)?.wishlists).toEqual([navidad]);
    expect(view.asked).toEqual([]);
  });

  it('en todas mis listas, las listas se ven marcadas y bloqueadas', async () => {
    const view = await render(null, {
      ...gift,
      wishlists: [cumple, navidad],
      in_all_wishlists: true,
    });
    expect(view.boxes().map((box) => box.checked)).toEqual([true, true, true]);
    expect(view.boxes().map((box) => box.disabled)).toEqual([false, true, true]);
    expect(view.root.querySelectorAll('app-list-picker ion-icon')).toHaveLength(2);

    await view.submit();
    const body = view.backend.expectOne(`${api}/gifts/1`).request.body;
    expect(body.in_all_wishlists).toBe(true);
    expect(body).not.toHaveProperty('wishlist_ids');
  });

  it('desmarcar «Todas mis listas» deja las listas sin marcar, para elegirlas', async () => {
    const view = await render(null, { ...gift, in_all_wishlists: true });
    view.boxes()[0].click();
    await view.settle();
    expect(view.boxes().map((box) => box.checked)).toEqual([false, false, false]);
    expect(view.boxes()[1].disabled).toBe(false);
  });

  it('marcar todas las listas una por una vuelve a marcar «Todas mis listas»', async () => {
    const view = await render(null);
    view.boxes()[2].click();
    await view.settle();
    expect(view.boxes().map((box) => box.checked)).toEqual([true, true, true]);
    expect(view.boxes()[1].disabled).toBe(true);

    await view.submit();
    const body = view.backend.expectOne(`${api}/gifts/1`).request.body;
    expect(body.in_all_wishlists).toBe(true);
  });

  it('dejarlo sin lista pregunta antes, y si prefiere elegir, no guarda', async () => {
    const view = await render(null, gift, false);
    view.boxes()[1].click();
    await view.submit();

    expect(view.asked).toEqual(['No está en ninguna lista']);
    view.backend.expectNone(`${api}/gifts/1`);
  });

  it('a uno que ya era solo mío no le pregunta al guardar', async () => {
    const view = await render(null, { ...gift, wishlists: [] }, false);
    await view.submit();

    expect(view.asked).toEqual([]);
    view.backend.expectOne(`${api}/gifts/1`);
  });

  it('abierta desde una lista, sacarlo de ella no lo elimina', async () => {
    const view = await render(cumple);
    view.button('Sacar de esta lista')!.click();

    const request = view.backend.expectOne(`${api}/wishlists/7/gifts/1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await view.settle();
    expect(view.changed.at(-1)?.wishlists).toEqual([]);
    expect(view.asked).toEqual([]);
  });

  it('si está en todas, pregunta antes de sacarlo, porque deja de estarlo', async () => {
    const view = await render(cumple, { ...gift, in_all_wishlists: true });
    view.button('Sacar de esta lista')!.click();
    await view.settle();

    expect(view.asked).toEqual(['¿Sacarlo de esta lista?']);
    view.backend.expectOne(`${api}/wishlists/7/gifts/1`).flush(null);
    await view.settle();
    expect(view.changed.at(-1)?.in_all_wishlists).toBe(false);
  });

  it('en Mis regalos solo ofrece eliminarlo', async () => {
    const view = await render(null);
    expect(view.button('Sacar de esta lista')).toBeUndefined();

    view.button('Eliminar regalo')!.click();
    await view.settle();
    expect(view.backend.expectOne(`${api}/gifts/1`).request.method).toBe('DELETE');
  });
});
