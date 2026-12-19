import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Wishlist } from '../core/api/models';
import { WishlistCard } from './wishlist-card';

describe('WishlistCard', () => {
  const list: Wishlist = {
    id: 3,
    name: 'Cosas para la casa',
    description: null,
    visibility: 'privada',
    event_date: null,
    gifts_count: 5,
    is_mine: true,
  };

  function render(extra: Partial<Wishlist> = {}, withOwner = false) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(WishlistCard);
    fixture.componentRef.setInput('wishlist', { ...list, ...extra });
    fixture.componentRef.setInput('link', ['/listas', 3]);
    fixture.componentRef.setInput('withOwner', withOwner);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const cells = () => [...root.querySelectorAll<HTMLElement>('.photo-frame')];
    return { fixture, root, cells };
  }

  it('con fotos, su portada es un mosaico: la primera ocupa más si son menos de cuatro', () => {
    const { cells, root } = render({ cover: ['a.jpg', 'b.jpg', 'c.jpg'] });
    expect(cells()).toHaveLength(3);
    expect(cells()[0].classList).toContain('row-span-2');
    expect(cells()[1].classList).not.toContain('row-span-2');
    expect(root.querySelector('.gift-mark')).toBeNull();
  });

  it('con una sola foto, la foto ocupa toda la portada', () => {
    const { cells } = render({ cover: ['a.jpg'] });
    expect(cells()).toHaveLength(1);
    expect(cells()[0].classList).toContain('col-span-2');
    expect(cells()[0].classList).toContain('row-span-2');
  });

  it('una foto que no carga se quita, y sin ninguna vuelve el regalo de la marca', () => {
    const { cells, root, fixture } = render({ cover: ['a.jpg'] });
    cells()[0].querySelectorAll('img')[1].dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(cells()).toHaveLength(0);
    expect(root.querySelector('.gift-mark')).not.toBeNull();
  });

  it('de otra persona: con portada, su foto va chica junto a su usuario', () => {
    const owner = {
      username: 'felipe',
      handle: '@felipe',
      display_name: 'Felipe Rojas',
      avatar: null,
      initials: 'FR',
    };
    const { root } = render({ cover: ['a.jpg'], is_mine: false, owner }, true);
    expect(root.querySelectorAll('app-avatar')).toHaveLength(1);
    expect(root.querySelector('app-avatar')!.classList).toContain('size-5');
    expect(root.textContent).toContain('@felipe');
  });
});
