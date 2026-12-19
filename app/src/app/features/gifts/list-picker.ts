import { Component, computed, inject, input, model, signal } from '@angular/core';
import { IonIcon, IonSkeletonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { lockClosedOutline } from 'ionicons/icons';
import { Wishlist } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { Notify } from '../../shared/notify';

/**
 * En qué listas va un regalo: «Todas mis listas», que incluye las que cree después, o una casilla
 * por cada lista mía. Lo usan Agregar regalo (del catálogo y escrito a mano) y la hoja de un regalo
 * mío. Con muchas listas, las casillas se desplazan en su propia caja (.list-picker-options) en vez
 * de empujar hacia abajo lo que viene después.
 *
 * Con «Todas mis listas» marcada, las de cada lista se ven marcadas y bloqueadas, con un candado:
 * así se lee que está en todas y que para elegir hay que desmarcarla primero. Marcar todas las
 * listas una por una vuelve a marcarla.
 */
@Component({
  selector: 'app-list-picker',
  imports: [IonIcon, IonSkeletonText],
  template: `
    <fieldset class="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend [class]="withTitle() ? 'mb-1.5 p-0 text-sm font-medium' : 'sr-only'">
        En qué listas va
        @if (count(); as count) {
          <span class="font-normal text-neutral-500 dark:text-neutral-400">· {{ count }}</span>
        }
      </legend>
      <label class="control pressable self-start">
        <input type="checkbox" class="shrink-0" [checked]="all()" (change)="toggleAll()" />
        Todas mis listas
      </label>
      <div class="list-picker-body mt-0.5 flex flex-col gap-1.5">
        @if (wishlists(); as lists) {
          @if (lists.length > 0) {
            <div class="list-picker-options flex flex-wrap gap-2">
              @for (list of lists; track list.id) {
                <label
                  class="control max-w-full"
                  [class.pressable]="!all()"
                  [title]="
                    all() ? list.name + ': desmarca «Todas mis listas» para elegir' : list.name
                  "
                >
                  <input
                    type="checkbox"
                    class="shrink-0"
                    [checked]="all() || selected().includes(list.id)"
                    [disabled]="all()"
                    (change)="toggle(list.id)"
                  />
                  <span class="truncate">{{ list.name }}</span>
                  @if (all()) {
                    <ion-icon name="lock-closed-outline" class="shrink-0" aria-hidden="true" />
                  }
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
      </div>
    </fieldset>
  `,
  host: { class: 'block', '[class.list-picker-fill]': 'fill()' },
})
export class ListPicker {
  /** Los id de las listas elegidas. Con `all`, no cuentan. */
  readonly selected = model.required<number[]>();
  /** «Todas mis listas»: las de ahora y las que cree después. */
  readonly all = model.required<boolean>();
  /** Sin él, la pantalla ya puso el título arriba y aquí queda solo para lectores de pantalla. */
  readonly withTitle = input(true);
  /**
   * Con la hoja ancha, la caja de las listas crece hasta el alto que deja la pantalla, en vez de su
   * alto fijo (la hoja de un regalo mío, bajo la foto). Ver .list-picker-fill en tailwind.css.
   */
  readonly fill = input(false);

  protected readonly wishlists = signal<Wishlist[] | null>(null);
  private readonly failed = signal(false);

  /**
   * Cuántas van marcadas, junto al título, solo con muchas listas: ahí algunas quedan fuera de la vista
   * en la caja con scroll.
   */
  protected readonly count = computed(() => {
    const total = this.wishlists()?.length ?? 0;
    if (total <= 6) {
      return null;
    }
    return this.all() ? `todas (${total})` : `${this.selected().length} de ${total}`;
  });

  protected readonly hint = computed(() => {
    if (this.failed()) {
      return 'No se pudieron cargar tus listas. Puedes elegirlas después.';
    }
    const none = this.wishlists()?.length === 0;
    if (this.all()) {
      return none
        ? 'Todavía no tienes listas. Aparecerá en las que crees.'
        : 'También en las que crees después. Desmarca «Todas mis listas» para elegir una por una.';
    }
    if (none) {
      return 'Todavía no tienes listas. Queda guardado solo para ti.';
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
    addIcons({ lockClosedOutline });
    inject(WishlistsService)
      .all()
      // Las marcadas al abrir, primero: con muchas listas, se ven sin buscarlas en la caja con scroll.
      // Después no se reordenan, para que nada salte bajo el dedo.
      .then((lists) => {
        const chosen = new Set(this.selected());
        this.wishlists.set(
          [...lists].sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id))),
        );
      })
      .catch(() => {
        this.failed.set(true);
        this.wishlists.set([]);
      });
  }

  /**
   * «Todas mis listas» y tener marcadas todas las listas una por una no se distinguen a la vista (solo
   * cambian las listas que cree después), así que nunca quedan las dos cosas a la vez: al desmarcarla
   * las listas quedan sin marcar, para elegirlas, y al marcar la última se vuelve a marcar sola.
   */
  protected toggleAll(): void {
    if (this.all()) {
      this.selected.set([]);
    }
    this.all.update((all) => !all);
  }

  protected toggle(id: number): void {
    this.selected.update((ids) =>
      ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id],
    );
    const lists = this.wishlists() ?? [];
    if (lists.length > 0 && lists.every((list) => this.selected().includes(list.id))) {
      this.all.set(true);
    }
  }
}

/**
 * Antes de sacar de una lista un regalo que está en todas: deja de estarlo, y las listas que se creen
 * después ya no lo traen. Resuelve true si se saca igual.
 */
export function confirmLeavingAll(notify: Notify): Promise<boolean> {
  return notify.ask(
    '¿Sacarlo de esta lista?',
    'Este regalo ya no va a estar en todas tus listas si lo sacas de aquí.',
    'Sacar',
    'Cancelar',
  );
}

/**
 * Antes de guardar un regalo que no queda en ninguna lista: nadie más lo va a ver. Resuelve true si
 * se guarda igual, y false si la persona prefiere elegir listas.
 */
export async function confirmWithoutList(
  notify: Notify,
  all: boolean,
  ids: number[],
): Promise<boolean> {
  if (all || ids.length > 0) {
    return true;
  }
  return notify.ask(
    'No está en ninguna lista',
    'Así nadie más lo va a ver. Puedes ponerlo en una lista después.',
    'Guardar solo para mí',
    'Elegir listas',
  );
}
