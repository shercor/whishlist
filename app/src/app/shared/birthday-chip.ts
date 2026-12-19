import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { balloonOutline } from 'ionicons/icons';
import { eventCountdown, formatBirthday, nextBirthday } from './format';

/**
 * El cumpleaños de alguien en su perfil, en un chip como el de la fecha de una lista: «14 de marzo ·
 * Faltan 12 días», con un globo. En ámbar solo el último mes, cuando ya conviene pensar en el regalo;
 * antes, gris: un cumpleaños siempre «falta», y en ámbar todo el año no apuraría a nadie. El mismo
 * día dice «¡Hoy está de cumpleaños!» (o «¡Hoy es tu cumpleaños!» en el tuyo). Con `short`, solo
 * cuánto falta, para la franja de Próximos cumpleaños.
 */
@Component({
  selector: 'app-birthday-chip',
  imports: [IonIcon],
  template: `
    <ion-icon name="balloon-outline" aria-hidden="true" />
    <span class="sr-only">Cumpleaños:</span>
    @if (countdown().days === 0) {
      {{ short() ? '¡Hoy!' : mine() ? '¡Hoy es tu cumpleaños!' : '¡Hoy está de cumpleaños!' }}
    } @else if (short()) {
      {{ countdown().text }}
    } @else {
      {{ date() }} · {{ countdown().text }}
    }
  `,
  host: {
    class: 'event-chip',
    '[class.event-chip-upcoming]': 'soon()',
    '[title]': "'Cumpleaños: ' + date()",
  },
})
export class BirthdayChip {
  /** «mm-dd» */
  readonly birthday = input.required<string>();
  /** Si es el cumpleaños de quien mira. */
  readonly mine = input(false);
  /** Solo cuánto falta («Faltan 9 días», «¡Hoy!»), con la fecha en el title: para tarjetas chicas. */
  readonly short = input(false);

  protected readonly date = computed(() => formatBirthday(this.birthday()));
  private readonly next = computed(() => nextBirthday(this.birthday()));
  protected readonly countdown = computed(() => eventCountdown(this.next()));
  protected readonly soon = computed(() => this.countdown().days <= 30);

  constructor() {
    addIcons({ balloonOutline });
  }
}
