import { TestBed } from '@angular/core/testing';
import { BirthdayChip } from './birthday-chip';

describe('BirthdayChip', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 19, 10, 0));
  });

  afterEach(() => vi.useRealTimers());

  function render(birthday: string, mine = false, short = false) {
    const fixture = TestBed.createComponent(BirthdayChip);
    fixture.componentRef.setInput('birthday', birthday);
    fixture.componentRef.setInput('mine', mine);
    fixture.componentRef.setInput('short', short);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return { root, text: () => root.textContent!.replace(/\s+/g, ' ').trim() };
  }

  it('dice el día, el mes y cuánto falta, en ámbar solo el último mes', () => {
    const soon = render('12-31');
    expect(soon.text()).toBe('Cumpleaños: 31 de diciembre · Faltan 12 días');
    expect(soon.root.classList).toContain('event-chip-upcoming');

    const far = render('03-14');
    expect(far.text()).toContain('14 de marzo · Faltan 85 días');
    expect(far.root.classList).not.toContain('event-chip-upcoming');
  });

  it('si ya pasó este año, cuenta hasta el del año que viene', () => {
    expect(render('12-18').text()).toContain('18 de diciembre · Faltan 364 días');
  });

  it('corto, dice solo cuánto falta y deja la fecha en el title', () => {
    const chip = render('12-28', false, true);
    expect(chip.text()).toBe('Cumpleaños: Faltan 9 días');
    expect(chip.root.title).toBe('Cumpleaños: 28 de diciembre');
    expect(render('12-19', false, true).text()).toBe('Cumpleaños: ¡Hoy!');
  });

  it('el mismo día lo celebra, en el perfil de otro y en el tuyo', () => {
    expect(render('12-19').text()).toBe('Cumpleaños: ¡Hoy está de cumpleaños!');
    expect(render('12-19', true).text()).toBe('Cumpleaños: ¡Hoy es tu cumpleaños!');
  });
});
