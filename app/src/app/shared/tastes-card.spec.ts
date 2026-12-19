import { TestBed } from '@angular/core/testing';
import { Tastes } from '../core/api/models';
import { TastesCard } from './tastes-card';
import { emptyTastes } from './tastes';

describe('TastesCard', () => {
  function render(tastes: Partial<Tastes>, mine = false) {
    const fixture = TestBed.createComponent(TastesCard);
    fixture.componentRef.setInput('tastes', { ...emptyTastes(), ...tastes });
    fixture.componentRef.setInput('mine', mine);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const clean = (node: Element) => node.textContent!.replace(/\s+/g, ' ').trim();
    return {
      terms: () => [...root.querySelectorAll('dt')].map(clean),
      values: () => [...root.querySelectorAll('dd')].map(clean),
    };
  }

  it('muestra solo lo que llenó, con lo que le encanta y lo que no primero', () => {
    const card = render({
      avoid: 'Perfumes',
      loves: 'El café',
      colors: ['verde', 'dorado'],
      sizes: { top: 'M', bottom: null, shoes: '38,5', ring: null },
      prefers: 'experiencias',
      categories: [{ id: 1, name: 'Libros', slug: 'libros' }],
    });
    expect(card.terms()).toEqual([
      'Le encanta',
      'Mejor no le regalen',
      'Categorías favoritas',
      'Colores',
      'Prefiere',
      'Tallas',
    ]);
    expect(card.values()).toEqual([
      'El café',
      'Perfumes',
      'Libros',
      'Verde Dorado',
      'Experiencias, más que cosas',
      'Polera M · Zapatos 38,5',
    ]);
  });

  it('en tus propios gustos te habla a ti', () => {
    const card = render({ loves: 'El café', avoid: 'Tazas', prefers: 'ambas' }, true);
    expect(card.terms()).toEqual(['Te encanta', 'Mejor no te regalen', 'Prefieres']);
    expect(card.values()[2]).toBe('Cosas o experiencias, te da igual');
  });
});
