import { Gift, GroupSummary, SecretSanta, User } from '../core/api/models';

const eventDate = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  // La fecha del evento no tiene hora: se lee en UTC para que no cambie de día según la zona.
  timeZone: 'UTC',
});

const shortEventDate = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** «15 de marzo de 2026» a partir de «2026-03-15». */
export function formatEventDate(date: string): string {
  return eventDate.format(new Date(`${date}T00:00:00Z`));
}

/** «15 mar 2026»: para el teléfono, donde la fecha larga no cabe en la fila. */
export function formatShortEventDate(date: string): string {
  return shortEventDate.format(new Date(`${date}T00:00:00Z`));
}

const birthdayDate = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** «14 de marzo»: un cumpleaños («mm-dd»), sin año. */
export function formatBirthday(birthday: string): string {
  const [month, day] = birthday.split('-').map(Number);
  return birthdayDate.format(new Date(Date.UTC(2000, month - 1, day)));
}

/**
 * La fecha («aaaa-mm-dd») del próximo cumpleaños, contando hoy. Un 29 de febrero se celebra el 28
 * en los años que no son bisiestos.
 */
export function nextBirthday(birthday: string, today = new Date()): string {
  const [month, day] = birthday.split('-').map(Number);
  const on = (year: number) => {
    const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    const realDay = month === 2 && day === 29 && !leap ? 28 : day;
    return `${year}-${String(month).padStart(2, '0')}-${String(realDay).padStart(2, '0')}`;
  };
  const year = today.getFullYear();
  const todayKey = `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return on(year) >= todayKey ? on(year) : on(year + 1);
}

/**
 * Cuántos días faltan para el evento, contados en días del calendario de quien mira: «Hoy»,
 * «Mañana», «Faltan 12 días», «Fue ayer», «Fue hace 3 días». `upcoming` dice si todavía no pasa, y
 * `days`, cuántos días faltan (negativo si ya pasó).
 */
export function eventCountdown(
  date: string,
  today = new Date(),
): { text: string; upcoming: boolean; days: number } {
  const [year, month, day] = date.split('-').map(Number);
  const event = Date.UTC(year, month - 1, day);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((event - now) / 86_400_000);

  if (days === 0) {
    return { text: 'Hoy', upcoming: true, days };
  }
  if (days === 1) {
    return { text: 'Mañana', upcoming: true, days };
  }
  if (days > 1) {
    return { text: `Faltan ${days} días`, upcoming: true, days };
  }
  return { text: days === -1 ? 'Fue ayer' : `Fue hace ${-days} días`, upcoming: false, days };
}

/**
 * En qué listas está un regalo: «En todas tus listas», «Sin lista», el nombre si es una, «En 3
 * listas» si son más.
 */
export function giftLists(gift: Pick<Gift, 'wishlists' | 'in_all_wishlists'>): string {
  if (gift.in_all_wishlists) {
    return 'En todas tus listas';
  }
  const lists = gift.wishlists;
  if (!lists?.length) {
    return 'Sin lista';
  }

  return lists.length === 1 ? lists[0].name : `En ${lists.length} listas`;
}

/** «Vacía todavía», «1 regalo», «3 regalos». */
export function giftCount(count: number): string {
  if (count === 0) {
    return 'Vacía todavía';
  }

  return count === 1 ? '1 regalo' : `${count} regalos`;
}

/** «$12.990» o «US$12,50». La API manda el precio en la unidad normal de la moneda. */
export function formatPrice(amount: number | string, currency: string | null): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: currency ?? 'CLP',
    maximumFractionDigits: (currency ?? 'CLP') === 'CLP' ? 0 : 2,
  }).format(Number(amount));
}

const day = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long' });

/** «12 de diciembre» a partir de una fecha y hora ISO, en la zona de quien mira. */
export function formatDay(iso: string): string {
  return day.format(new Date(iso));
}

/**
 * Cuándo se suelta sola una reserva, en días del calendario de quien mira: «Se suelta hoy»,
 * «Se suelta mañana», «Se suelta en 5 días». `soon` dice si quedan 3 días o menos, o si ya venció:
 * es cuando conviene avisar.
 */
export function releaseCountdown(iso: string, now = new Date()): { text: string; soon: boolean } {
  const expires = new Date(iso);
  if (expires.getTime() <= now.getTime()) {
    return { text: 'Se suelta en cualquier momento', soon: true };
  }
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Redondeado: con cambio de horario un día dura 23 o 25 horas.
  const days = Math.round((startOf(expires) - startOf(now)) / 86_400_000);
  if (days === 0) {
    return { text: 'Se suelta hoy', soon: true };
  }
  if (days === 1) {
    return { text: 'Se suelta mañana', soon: true };
  }
  return { text: `Se suelta en ${days} días`, soon: days <= 3 };
}

const relative = new Intl.RelativeTimeFormat('es-CL', { numeric: 'auto' });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** «hace 5 minutos», «ayer», «hace 3 semanas». Menos de un minuto es «ahora». */
export function formatAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) {
      return relative.format(Math.round(seconds / size), unit);
    }
  }
  return 'ahora';
}

/** Los grupos de Avisos, del más nuevo al más viejo. */
export type DayGroup = 'Hoy' | 'Ayer' | 'Esta semana' | 'Antes';

/**
 * En qué grupo de Avisos va algo que pasó en `iso`, en días del calendario de quien mira: hoy,
 * ayer, en los últimos 7 días o antes.
 */
export function dayGroup(iso: string, now = new Date()): DayGroup {
  const date = new Date(iso);
  const startOf = (day: Date) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  // Redondeado: con cambio de horario un día dura 23 o 25 horas.
  const days = Math.round((startOf(now) - startOf(date)) / 86_400_000);
  if (days <= 0) {
    return 'Hoy';
  }
  if (days === 1) {
    return 'Ayer';
  }
  return days < 7 ? 'Esta semana' : 'Antes';
}

/**
 * La línea bajo «Bruno quiere seguirte»: su usuario, si no es lo que ya dice el nombre, y qué
 * pasa si aceptas. «@bruno · Si aceptas, ve tus listas públicas.»
 */
export function followRequestDetail(person: User): string {
  const consequence = 'Si aceptas, ve tus listas públicas.';
  return person.display_name === person.handle ? consequence : `${person.handle} · ${consequence}`;
}

/** «1 integrante», «5 integrantes». */
export function memberCount(count: number): string {
  return count === 1 ? '1 integrante' : `${count} integrantes`;
}

/** «Hasta $20.000»: el presupuesto de un amigo secreto. */
export function budgetLabel(budget: number): string {
  return `Hasta ${formatPrice(budget, 'CLP')}`;
}

/** La línea bajo «Ana te invita al amigo secreto «Navidad»»: de qué grupo, cuánto y cuándo. */
export function secretSantaDetail(santa: SecretSanta): string {
  return [
    `En «${santa.group.name}»`,
    santa.budget !== null ? budgetLabel(santa.budget) : null,
    santa.exchange_date ? formatShortEventDate(santa.exchange_date) : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

/** La línea bajo «Ana te invitó a «Familia»»: cuántos son y qué pasa si aceptas. */
export function groupInvitationDetail(group: GroupSummary): string {
  return `${memberCount(group.members_count)} · Si te unes, ven tus listas públicas y tú las de ellos.`;
}
