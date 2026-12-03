import { Component, computed, inject, input, model, signal } from '@angular/core';
import { IonSkeletonText } from '@ionic/angular';
import { Wishlist } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';

/**
 * En qué listas va un regalo: una casilla por cada lista mía. Lo usan Agregar regalo (del catálogo y
 * escrito a mano) y la hoja de un regalo mío.
 */
@Component({
  selector: 'app-list-picker',
  imports: [IonSkeletonText],
  template: `
    <fieldset class="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend [class]="withTitle() ? 'mb-1.5 p-0 text-sm font-medium' : 'sr-only'">
        En qué listas va
      </legend>
      @if (wishlists(); as lists) {
        @if (lists.length > 0) {
          <div class="flex flex-wrap gap-2">
            @for (list of lists; track list.id) {
              <label class="control pressable max-w-full" [title]="list.name">
                <input
                  type="checkbox"
                  class="shrink-0"
                  [checked]="selected().includes(list.id)"
                  (change)="toggle(list.id)"
                />
                <span class="truncate">{{ list.name }}</span>
              </label>
            }
          </div>
        }
      } @else {
        <div role="status" aria-label="Cargando tus listas" class="flex gap-2">
          <ion-skeleton-text animated class="m-0 h-10 w-36 rounded-lg" />
          <ion-skeleton-text animated class="m-0 h-10 w-24 rounded-lg" />
        </div>
      }
      <p class="hint m-0">{{ hint() }}</p>
    </fieldset>
  `,
  host: { class: 'block' },
})
export class ListPicker {
  /** Los id de las listas elegidas. */
  readonly selected = model.required<number[]>();
  /** Sin él, la pantalla ya puso el título arriba y aquí queda solo para lectores de pantalla. */
  readonly withTitle = input(true);

  protected readonly wishlists = signal<Wishlist[] | null>(null);
  private readonly failed = signal(false);

  protected readonly hint = computed(() => {
    if (this.failed()) {
      return 'No se pudieron cargar tus listas. Puedes elegirlas después.';
    }
    if (this.wishlists()?.length === 0) {
      return 'Todavía no tienes listas. Queda guardado solo para ti hasta que crees una.';
    }
    const count = this.selected().length;
    if (count === 0) {
      return 'Sin lista, solo tú lo ves.';
    }
    return count === 1
      ? 'Lo ve quien pueda abrir esa lista.'
      : 'Es el mismo regalo en todas: basta que te lo regalen una vez.';
  });

  constructor() {
    inject(WishlistsService)
      .all()
      .then((lists) => this.wishlists.set(lists))
      .catch(() => {
        this.failed.set(true);
        this.wishlists.set([]);
      });
  }

  protected toggle(id: number): void {
    this.selected.update((ids) =>
      ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id],
    );
  }
}
