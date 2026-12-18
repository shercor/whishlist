import { SecretSanta } from '../../core/api/models';
import { eventCountdown, formatShortEventDate } from '../../shared/format';

/**
 * Sigue en curso: sin sortear, o sorteado y sin que pase el intercambio. Los demás quedan como
 * «Anteriores» en el grupo y salen de Lo que vas a regalar.
 */
export function isCurrent(santa: SecretSanta): boolean {
  return (
    santa.status === 'abierto' ||
    !santa.exchange_date ||
    eventCountdown(santa.exchange_date).upcoming
  );
}

/** «1 participa», «4 participan». */
export function participantCount(count: number): string {
  return count === 1 ? '1 participa' : `${count} participan`;
}

/** Hecho, el de ahora o lo que falta. */
export type StepState = 'hecho' | 'ahora' | 'falta';

export interface Step {
  title: string;
  /** Una línea chica debajo: cuántos faltan, o la fecha. */
  detail: string | null;
  state: StepState;
}

/**
 * Los tres pasos de un amigo secreto, para que se entienda en qué va sin leer: responden quién
 * participa, se sortea y se intercambian los regalos. El sorteo pasa a ser el de ahora cuando ya
 * respondieron todos y son al menos tres.
 */
export function stepsOf(santa: SecretSanta): Step[] {
  const date = santa.exchange_date;
  if (santa.status === 'sorteado') {
    const upcoming = !date || eventCountdown(date).upcoming;
    return [
      { title: 'Responden', detail: participantCount(santa.participants_count), state: 'hecho' },
      { title: 'Sorteo', detail: 'Hecho', state: 'hecho' },
      {
        title: 'Intercambio',
        detail: date ? eventCountdown(date).text : null,
        state: upcoming ? 'ahora' : 'hecho',
      },
    ];
  }
  const ready = santa.pending_count === 0 && santa.participants_count >= 3;
  return [
    {
      title: 'Responden',
      detail:
        santa.pending_count > 0
          ? `${santa.pending_count} sin responder`
          : participantCount(santa.participants_count),
      state: ready ? 'hecho' : 'ahora',
    },
    { title: 'Sorteo', detail: ready ? 'Ya se puede' : null, state: ready ? 'ahora' : 'falta' },
    { title: 'Intercambio', detail: date ? formatShortEventDate(date) : null, state: 'falta' },
  ];
}
