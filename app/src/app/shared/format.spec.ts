import {
  dayGroup,
  eventCountdown,
  followRequestDetail,
  formatAgo,
  formatBirthday,
  formatEventDate,
  formatShortEventDate,
  giftCount,
  giftLists,
  nextBirthday,
  releaseCountdown,
} from './format';

describe('formatEventDate', () => {
  it('escribe la fecha del evento en español sin correrse de día', () => {
    expect(formatEventDate('2026-03-01')).toBe('1 de marzo de 2026');
    expect(formatEventDate('2026-12-31')).toBe('31 de diciembre de 2026');
    expect(formatShortEventDate('2026-09-20')).toBe('20 sept 2026');
  });
});

describe('giftCount', () => {
  it('nombra la lista vacía como un paso pendiente, no como «0 regalos»', () => {
    expect(giftCount(0)).toBe('Vacía todavía');
    expect(giftCount(1)).toBe('1 regalo');
    expect(giftCount(3)).toBe('3 regalos');
  });
});

describe('giftLists', () => {
  it('nombra la lista si es una, y las cuenta si son más', () => {
    const lists = (...names: string[]) => names.map((name, id) => ({ id, name }));
    expect(giftLists({ wishlists: [] })).toBe('Sin lista');
    expect(giftLists({ wishlists: lists('Navidad') })).toBe('Navidad');
    expect(giftLists({ wishlists: lists('Navidad', 'Cumpleaños') })).toBe('En 2 listas');
  });

  it('dice que está en todas, aunque todavía no haya listas', () => {
    expect(giftLists({ wishlists: [], in_all_wishlists: true })).toBe('En todas tus listas');
  });
});

describe('formatAgo', () => {
  it('dice hace cuánto, con la unidad más grande que cabe', () => {
    const now = Date.parse('2026-11-24T12:00:00Z');
    expect(formatAgo('2026-11-24T11:59:40Z', now)).toBe('ahora');
    expect(formatAgo('2026-11-24T11:55:00Z', now)).toBe('hace 5 minutos');
    expect(formatAgo('2026-11-23T12:00:00Z', now)).toBe('ayer');
    expect(formatAgo('2026-11-03T12:00:00Z', now)).toBe('hace 3 semanas');
  });
});

describe('eventCountdown', () => {
  // Las 23:30 de quien mira: a esa hora ya es mañana en UTC, y no debe restar un día.
  const today = new Date(2026, 10, 25, 23, 30);

  it('cuenta los días que faltan, con hoy y mañana por su nombre', () => {
    expect(eventCountdown('2026-11-25', today)).toEqual({ text: 'Hoy', upcoming: true, days: 0 });
    expect(eventCountdown('2026-11-26', today)).toEqual({
      text: 'Mañana',
      upcoming: true,
      days: 1,
    });
    expect(eventCountdown('2026-12-24', today)).toEqual({
      text: 'Faltan 29 días',
      upcoming: true,
      days: 29,
    });
  });

  it('dice hace cuánto fue si ya pasó', () => {
    expect(eventCountdown('2026-11-24', today)).toEqual({
      text: 'Fue ayer',
      upcoming: false,
      days: -1,
    });
    expect(eventCountdown('2026-11-20', today)).toEqual({
      text: 'Fue hace 5 días',
      upcoming: false,
      days: -5,
    });
  });
});

describe('cumpleaños', () => {
  it('escribe el día y el mes, sin año', () => {
    expect(formatBirthday('03-14')).toBe('14 de marzo');
    expect(formatBirthday('12-01')).toBe('1 de diciembre');
  });

  it('el próximo es este año si todavía no pasa, hoy incluido, y si no, el que viene', () => {
    const today = new Date(2026, 10, 25, 23, 30);
    expect(nextBirthday('11-25', today)).toBe('2026-11-25');
    expect(nextBirthday('12-24', today)).toBe('2026-12-24');
    expect(nextBirthday('03-14', today)).toBe('2027-03-14');
  });

  it('un 29 de febrero se celebra el 28 en los años no bisiestos', () => {
    expect(nextBirthday('02-29', new Date(2026, 5, 1))).toBe('2027-02-28');
    expect(nextBirthday('02-29', new Date(2027, 5, 1))).toBe('2028-02-29');
  });
});

describe('releaseCountdown', () => {
  const now = new Date(2026, 10, 25, 22, 0);
  const at = (day: number, hour = 10) => new Date(2026, 10, day, hour).toISOString();

  it('cuenta los días del calendario, con hoy y mañana por su nombre', () => {
    expect(releaseCountdown(at(25, 23), now)).toEqual({ text: 'Se suelta hoy', soon: true });
    // Menos de 24 horas, pero ya es otro día.
    expect(releaseCountdown(at(26, 8), now)).toEqual({ text: 'Se suelta mañana', soon: true });
    expect(releaseCountdown(at(28), now)).toEqual({ text: 'Se suelta en 3 días', soon: true });
    expect(releaseCountdown(at(29), now)).toEqual({ text: 'Se suelta en 4 días', soon: false });
  });

  it('avisa si el plazo ya venció', () => {
    expect(releaseCountdown(at(25, 21), now)).toEqual({
      text: 'Se suelta en cualquier momento',
      soon: true,
    });
  });
});

describe('dayGroup', () => {
  it('agrupa por días del calendario, no por horas transcurridas', () => {
    const now = new Date(2026, 10, 26, 9, 0);
    expect(dayGroup(new Date(2026, 10, 26, 0, 5).toISOString(), now)).toBe('Hoy');
    // Anoche a las 23:50 fue «Ayer», aunque hayan pasado menos de 10 horas.
    expect(dayGroup(new Date(2026, 10, 25, 23, 50).toISOString(), now)).toBe('Ayer');
    expect(dayGroup(new Date(2026, 10, 20, 12, 0).toISOString(), now)).toBe('Esta semana');
    expect(dayGroup(new Date(2026, 10, 19, 12, 0).toISOString(), now)).toBe('Antes');
  });
});

describe('followRequestDetail', () => {
  it('no repite el usuario cuando ya es lo que se ve como nombre', () => {
    const bruno = { username: 'bruno', handle: '@bruno', avatar: null, initials: 'B' };
    expect(followRequestDetail({ ...bruno, display_name: 'Bruno Díaz' })).toBe(
      '@bruno · Si aceptas, ve tus listas públicas.',
    );
    expect(followRequestDetail({ ...bruno, display_name: '@bruno' })).toBe(
      'Si aceptas, ve tus listas públicas.',
    );
  });
});
