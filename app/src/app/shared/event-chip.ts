import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline } from 'ionicons/icons';
import { eventCountdown, formatEventDate } from './format';

/**
 * La fecha del evento de una lista, en un chip con cuánto falta («Faltan 12 días»). En ámbar si
 * todavía no pasa, porque es lo que apura a quien regala; en gris si ya pasó. La fecha completa
 * queda en el title, o a la vista con `withDate` (el detalle de la lista, donde cabe).
 * Es el mismo chip en Mis deseos, Descubrir, un perfil, Lo que vas a regalar y el detalle.
 */
@Component({
  selector: 'app-event-chip',
  imports: [IonIcon],
  template: `
    <ion-icon name="calendar-outline" aria-hidden="true" />
    @if (withDate()) {
      {{ fullDate() }} ·
    }
    {{ countdown().text }}
  `,
  host: {
    class: 'event-chip',
    '[class.event-chip-upcoming]': 'countdown().upcoming',
    '[attr.title]': 'withDate() ? null : fullDate()',
  },
})
export class EventChip {
  /** aaaa-mm-dd */
  readonly date = input.required<string>();
  readonly withDate = input(false);

  protected readonly countdown = computed(() => eventCountdown(this.date()));
  protected readonly fullDate = computed(() => formatEventDate(this.date()));

  constructor() {
    addIcons({ calendarOutline });
  }
}
