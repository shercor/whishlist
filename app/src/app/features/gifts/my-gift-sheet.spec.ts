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

  async function render(wishlist: Wishlist | null) {
    await TestBed.configureTestingModule({
      imports: [MyGiftSheet],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
        { provide: Notify, useValue: { toast: async () => undefined, confirm: async () => true } },
      ],
    }).compileComponents();
    const backend = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyGiftSheet);
    fixture.componentRef.setInput('gift', gift);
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
    return { backend, root, changed, button, settle };
  }

  it('guarda en qué listas va junto con lo demás', async () => {
    const view = await render(null);
    const boxes = [...view.root.querySelectorAll<HTMLInputElement>('app-list-picker input')];
    expect(boxes.map((box) => box.checked)).toEqual([true, false]);

    boxes[0].click();
    boxes[1].click();
    view.root.querySelector('form')!.dispatchEvent(new Event('submit'));

    const request = view.backend.expectOne(`${api}/gifts/1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toMatchObject({ notes: 'En español', wishlist_ids: [9] });
    request.flush({ data: { ...gift, wishlists: [navidad] } });
    await view.settle();
    expect(view.changed.at(-1)?.wishlists).toEqual([navidad]);
  });

  it('abierta desde una lista, sacarlo de ella no lo elimina', async () => {
    const view = await render(cumple);
    view.button('Sacar de esta lista')!.click();

    const request = view.backend.expectOne(`${api}/wishlists/7/gifts/1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await view.settle();
    expect(view.changed.at(-1)?.wishlists).toEqual([]);
  });

  it('en Mis regalos solo ofrece eliminarlo', async () => {
    const view = await render(null);
    expect(view.button('Sacar de esta lista')).toBeUndefined();

    view.button('Eliminar regalo')!.click();
    await view.settle();
    expect(view.backend.expectOne(`${api}/gifts/1`).request.method).toBe('DELETE');
  });
});
