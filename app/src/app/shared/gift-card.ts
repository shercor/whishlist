import { Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { star } from 'ionicons/icons';
import { Gift } from '../core/api/models';
import { formatPrice } from './format';
import { priorityOf } from './priority';

/**
 * Un regalo como tarjeta: Mis deseos, una lista y Lo que vas a regalar lo muestran igual. Va dentro de una
 * grilla con role="list" (`.gift-grid`); la tarjeta entera se toca, y qué abre lo decide la pantalla.
 *
 *   ┌───────────┐
 *   │ ★ Alta    │
 *   │   [foto]  │
 *   ├───────────┤
 *   │ Juegos    │
 *   │ Dixit     │
 *   │ Con notas │
 *   │ $24.990 … │  ← lo que la pantalla ponga adentro: el estado, en qué listas está...
 *   │ [ botón ] │  ← y lo que lleve el atributo `action`
 *   └───────────┘
 */
@Component({
  selector: 'app-gift-card',
  imports: [IonIcon],
  template: `
    @let one = gift();
    <div class="gift-card-media">
      @if (one.product?.image; as image) {
        <!-- La foto completa, y lo que sobra a los lados, con ella misma borrosa (.photo-frame). -->
        <div class="photo-frame">
          <img [src]="image" alt="" loading="lazy" aria-hidden="true" />
          <img [src]="image" alt="" loading="lazy" />
        </div>
      } @else {
        <!-- Sin foto, el regalo de la marca. -->
        <div
          aria-hidden="true"
          class="flex size-full items-center justify-center bg-amber-50 dark:bg-amber-500/10"
        >
          <span class="gift-mark size-14 opacity-80"></span>
        </div>
      }
      <span
        class="gift-card-priority"
        [class.gift-card-priority-high]="one.priority === 'alta'"
        [title]="priorityOf(one.priority).hint"
      >
        @if (one.priority === 'alta') {
          <ion-icon name="star" aria-hidden="true" />
        }
        {{ priorityOf(one.priority).title }}
      </span>
    </div>

    <div class="flex flex-1 flex-col gap-1 p-3">
      @if (withDetails() && one.product?.category?.name; as category) {
        <p class="m-0 truncate text-xs text-neutral-500 dark:text-neutral-400">{{ category }}</p>
      }
      <h3 class="m-0 line-clamp-2 text-base leading-snug font-medium" [title]="one.name">
        {{ one.name }}
      </h3>
      @if (withDetails() && one.notes) {
        <p class="m-0 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
          {{ one.notes }}
        </p>
      }
      <!-- Abajo de todo: en una fila de tarjetas, los precios quedan a la misma altura. -->
      <div class="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 empty:pt-0">
        @if (one.product?.reference_price; as price) {
          <span class="text-lg leading-tight font-semibold tracking-tight">
            {{ formatPrice(price, one.product?.currency ?? null) }}
          </span>
        }
        <ng-content />
      </div>
      <ng-content select="[action]" />
    </div>
  `,
  host: {
    role: 'listitem',
    tabindex: '0',
    'aria-haspopup': 'dialog',
    class: 'card gift-card tappable-row flex flex-col overflow-hidden',
    '(keydown.enter)': 'openWithKeyboard($event)',
  },
})
export class GiftCard {
  readonly gift = input.required<Gift>();
  /** La categoría y las notas. Lo que vas a regalar no las muestra: ahí importa qué es y cuándo vence. */
  readonly withDetails = input(true);

  protected readonly formatPrice = formatPrice;
  protected readonly priorityOf = priorityOf;

  constructor() {
    addIcons({ star });
  }

  /** Enter en la tarjeta es tocarla; en un botón de adentro, es ese botón. */
  protected openWithKeyboard(event: Event): void {
    if (event.target === event.currentTarget) {
      (event.currentTarget as HTMLElement).click();
    }
  }
}
