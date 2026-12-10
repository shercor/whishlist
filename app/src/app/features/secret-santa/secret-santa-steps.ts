import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark } from 'ionicons/icons';
import { SecretSanta } from '../../core/api/models';
import { stepsOf } from './secret-santa-state';

/**
 * En qué va un amigo secreto, en tres pasos unidos por una línea. Lo hecho va con un visto
 * esmeralda (como «Recibido»), el paso de ahora en ámbar y lo que falta en gris. Los estilos son
 * .steps, en tailwind.css.
 *
 *    (✓)───────(2)───────(3)
 *  Responden  Sorteo  Intercambio
 *  4 participan Ya se puede  24 dic
 */
@Component({
  selector: 'app-secret-santa-steps',
  imports: [IonIcon],
  template: `
    <ol class="steps" aria-label="En qué va">
      @for (step of steps(); track step.title) {
        <li
          class="step"
          [attr.data-state]="step.state"
          [attr.aria-current]="step.state === 'ahora' ? 'step' : null"
        >
          <span class="step-dot" aria-hidden="true">
            @if (step.state === 'hecho') {
              <ion-icon name="checkmark" />
            } @else {
              {{ $index + 1 }}
            }
          </span>
          <span class="step-title">{{ step.title }}</span>
          @if (step.detail) {
            <span class="step-detail">{{ step.detail }}</span>
          }
          <span class="sr-only">{{ stateLabel[step.state] }}</span>
        </li>
      }
    </ol>
  `,
})
export class SecretSantaSteps {
  readonly santa = input.required<SecretSanta>();

  protected readonly steps = computed(() => stepsOf(this.santa()));
  protected readonly stateLabel = { hecho: 'Hecho', ahora: 'Es ahora', falta: 'Falta' };

  constructor() {
    addIcons({ checkmark });
  }
}
