import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSpinner,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark, closeOutline } from 'ionicons/icons';
import { GiftsService } from '../../core/api/gifts.service';
import { Gift, Page } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { giftLists } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { confirmLeavingAll } from './list-picker';

/**
 * La pestaña Mis deseos de Agregar regalo, cuando se entra desde una lista: los que ya tengo y no
 * están en ella. Cada uno se suma con su botón, sin salir, para poder sumar varios.
 *
 * También van los que están en todas mis listas, ya marcados «En la lista»: al crear una lista se
 * llega aquí, y así se ve qué trae y se puede sacar lo que no va. Lo que está en la lista se saca con
 * la ✕ de su fila.
 */
@Component({
  selector: 'app-own-gifts',
  imports: [IonButton, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner],
  template: `
    <div role="list" aria-label="Mis deseos para esta lista" class="card overflow-hidden">
      @for (gift of gifts(); track gift.id) {
        <div
          role="listitem"
          class="enter-up flex items-center gap-3 border-b border-neutral-100 px-4 py-3 last:border-b-0 md:gap-4 md:px-5 dark:border-white/5"
          [style.--i]="staggerIndex($index)"
        >
          @if (gift.product?.image; as image) {
            <div
              class="photo-frame size-12 shrink-0 rounded-lg ring-1 ring-black/5 dark:ring-white/10"
            >
              <img [src]="image" alt="" loading="lazy" aria-hidden="true" />
              <img [src]="image" alt="" loading="lazy" />
            </div>
          } @else {
            <span
              aria-hidden="true"
              class="flex size-12 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-500/15"
            >
              <span class="gift-mark size-6 opacity-80"></span>
            </span>
          }
          <div class="min-w-0 flex-1">
            <p class="m-0 truncate font-medium" [title]="gift.name">{{ gift.name }}</p>
            <p class="m-0 truncate text-sm text-neutral-500 dark:text-neutral-400">
              {{ giftLists(gift) }}
            </p>
          </div>
          @if (inList(gift)) {
            <span
              animate.enter="enter-pop"
              class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <ion-icon name="checkmark" aria-hidden="true" />
              En la lista
            </span>
            <ion-button
              fill="clear"
              color="medium"
              class="m-0 shrink-0"
              [disabled]="adding() !== null"
              [attr.aria-label]="'Sacar de la lista: ' + gift.name"
              (click)="takeOut(gift)"
            >
              @if (adding() === gift.id) {
                <ion-spinner name="crescent" aria-label="Sacando" />
              } @else {
                <ion-icon slot="icon-only" name="close-outline" aria-hidden="true" />
              }
            </ion-button>
          } @else {
            <ion-button
              fill="outline"
              class="pressable m-0 shrink-0"
              [disabled]="adding() !== null"
              [attr.aria-label]="'Agregar a la lista: ' + gift.name"
              (click)="add(gift)"
            >
              @if (adding() === gift.id) {
                <ion-spinner name="crescent" aria-label="Agregando" />
              } @else {
                Agregar
              }
            </ion-button>
          }
        </div>
      }
    </div>

    <ion-infinite-scroll [disabled]="!hasMore()" (ionInfinite)="loadMore($event)">
      <ion-infinite-scroll-content />
    </ion-infinite-scroll>

    @if (anyInList()) {
      <div animate.enter="enter-up" class="mt-4 flex justify-end">
        <ion-button class="pressable m-0 w-full md:w-auto" (click)="done.emit()">Listo</ion-button>
      </div>
    }
  `,
})
export class OwnGifts {
  private readonly api = inject(GiftsService);
  private readonly lists = inject(WishlistsService);
  private readonly notify = inject(Notify);

  readonly wishlistId = input.required<number>();
  /** La primera página ya la pidió la pantalla, para saber si esta pestaña tenía algo que mostrar. */
  readonly first = input.required<Page<Gift>>();
  readonly done = output<void>();

  protected readonly gifts = linkedSignal(() => this.first().data);
  private readonly total = linkedSignal(() => this.first().meta.total);
  /** Los que se sumaron aquí: siguen a la vista, pero la API ya no los cuenta entre los que faltan. */
  protected readonly added = signal<ReadonlySet<number>>(new Set());
  /** El que se está sumando o sacando. */
  protected readonly adding = signal<number | null>(null);
  /**
   * Los que la API todavía devuelve: los que no se sumaron aquí y los que están en todas mis listas,
   * que vienen aunque ya estén en esta.
   */
  private readonly pending = computed(
    () => this.gifts().filter((gift) => gift.in_all_wishlists || !this.added().has(gift.id)).length,
  );
  protected readonly anyInList = computed(() => this.gifts().some((gift) => this.inList(gift)));
  protected readonly hasMore = computed(() => this.pending() < this.total());

  protected readonly giftLists = giftLists;

  constructor() {
    addIcons({ checkmark, closeOutline });
  }

  protected inList(gift: Gift): boolean {
    return gift.in_all_wishlists === true || this.added().has(gift.id);
  }

  protected async add(gift: Gift): Promise<void> {
    this.adding.set(gift.id);
    try {
      await this.lists.addGift(this.wishlistId(), gift.id);
      this.added.update((ids) => new Set(ids).add(gift.id));
      this.total.update((total) => total - 1);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo agregar. Intenta de nuevo.'));
    } finally {
      this.adding.set(null);
    }
  }

  /**
   * Si estaba en todas mis listas, deja de estarlo: se pregunta antes. La fila queda a la vista, con
   * su «Agregar» por si fue sin querer.
   */
  protected async takeOut(gift: Gift): Promise<void> {
    const wasInAll = gift.in_all_wishlists === true;
    if (wasInAll && !(await confirmLeavingAll(this.notify))) {
      return;
    }
    this.adding.set(gift.id);
    try {
      await this.lists.removeGift(this.wishlistId(), gift.id);
      const id = this.wishlistId();
      this.gifts.update((list) =>
        list.map((one) =>
          one.id === gift.id
            ? {
                ...one,
                in_all_wishlists: false,
                wishlists: one.wishlists?.filter((wishlist) => wishlist.id !== id),
              }
            : one,
        ),
      );
      this.added.update((ids) => {
        const next = new Set(ids);
        next.delete(gift.id);
        return next;
      });
      // Uno sumado aquí vuelve a ser de los que faltan; uno que estaba en todas ya se contaba.
      if (!wasInAll) {
        this.total.update((total) => total + 1);
      }
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo sacar. Intenta de nuevo.'));
    } finally {
      this.adding.set(null);
    }
  }

  /**
   * Los que siguen. La página se calcula con los que faltan por sumar y no con cuántas se pidieron:
   * cada regalo sumado corre a los demás un lugar, y pedir la siguiente se saltaría algunos.
   */
  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    const page = Math.floor(this.pending() / this.first().meta.per_page) + 1;
    try {
      const result = await this.api.mine(page, this.wishlistId());
      const known = new Set(this.gifts().map((gift) => gift.id));
      this.gifts.update((list) => [...list, ...result.data.filter((gift) => !known.has(gift.id))]);
      this.total.set(result.meta.total);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudieron cargar más regalos.'));
    }
    await event.target.complete();
  }

  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }
}
