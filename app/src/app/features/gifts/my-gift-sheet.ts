import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  checkmarkCircleOutline,
  closeOutline,
  imageOutline,
  openOutline,
  trashOutline,
} from 'ionicons/icons';
import { CatalogService } from '../../core/api/catalog.service';
import { Gift, GiftPriority, Product, Wishlist } from '../../core/api/models';
import { GiftsService } from '../../core/api/gifts.service';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { formatPrice } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { PRIORITIES, priorityOf } from '../../shared/priority';
import { ListPicker, confirmLeavingAll, confirmWithoutList } from './list-picker';

/**
 * Un regalo mío: su foto, grande, su ficha, en qué listas está, cómo lo llamo, las notas y la prioridad, marcarlo como
 * recibido, sacarlo de una lista o eliminarlo. Se abre desde Mis deseos y desde una lista mía. Nada
 * aquí habla de reservas: es lo que protege la sorpresa.
 */
@Component({
  selector: 'app-my-gift-sheet',
  imports: [ListPicker, IonButton, IonIcon, IonSpinner],
  templateUrl: './my-gift-sheet.html',
})
export class MyGiftSheet {
  private readonly api = inject(GiftsService);
  private readonly notify = inject(Notify);
  private readonly catalog = inject(CatalogService);
  private readonly lists = inject(WishlistsService);

  readonly gift = input.required<Gift>();
  /** La lista desde la que se abrió, para poder sacarlo de ella. Sin valor en Mis deseos. */
  readonly wishlist = input<Wishlist | null>(null);
  readonly changed = output<Gift>();
  /** Se eliminó: ya no está en ninguna parte. */
  readonly removed = output<number>();
  readonly closed = output<void>();

  protected readonly wishlistIds = linkedSignal(() =>
    (this.gift().wishlists ?? []).map((list) => list.id),
  );
  protected readonly allLists = linkedSignal(() => this.gift().in_all_wishlists ?? false);
  /** Vacío si usa el nombre del producto. */
  protected readonly alias = linkedSignal(() => {
    const gift = this.gift();
    return gift.name !== gift.product?.name ? gift.name : '';
  });
  protected readonly notes = linkedSignal(() => this.gift().notes ?? '');
  protected readonly priority = linkedSignal<GiftPriority>(() => this.gift().priority);

  protected readonly busy = signal(false);
  /** Aparte de busy: subir una foto no debería bloquear el formulario de al lado. */
  protected readonly photoBusy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly priorities = PRIORITIES;
  protected readonly chosenPriority = computed(() => priorityOf(this.priority()));
  protected readonly formatPrice = formatPrice;

  constructor() {
    addIcons({
      cameraOutline,
      checkmarkCircleOutline,
      closeOutline,
      imageOutline,
      openOutline,
      trashOutline,
    });
  }

  /**
   * Avisa si queda sin lista, pero solo si antes estaba en alguna: a uno que ya era solo mío no se
   * le pregunta cada vez que le cambio las notas.
   */
  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const before = this.gift();
    const hadLists = before.in_all_wishlists || (before.wishlists?.length ?? 0) > 0;
    if (hadLists && !(await confirmWithoutList(this.notify, this.allLists(), this.wishlistIds()))) {
      return;
    }
    await this.run(async () => {
      const gift = await this.api.update(this.gift().id, {
        alias: this.alias().trim() || null,
        notes: this.notes().trim() || null,
        priority: this.priority(),
        in_all_wishlists: this.allLists(),
        ...(this.allLists() ? {} : { wishlist_ids: this.wishlistIds() }),
      });
      this.changed.emit(gift);
      await this.notify.toast('Regalo guardado.');
    });
  }

  protected async toggleReceived(): Promise<void> {
    await this.run(async () => {
      const gift = await this.api.setReceived(this.gift().id, !this.gift().received);
      this.changed.emit(gift);
    });
  }

  /**
   * Sin preguntar: se deshace volviendo a agregarlo. Salvo si está en todas mis listas, porque eso
   * no vuelve solo: las listas que cree después ya no lo van a traer.
   */
  protected async takeOut(wishlist: Wishlist): Promise<void> {
    if (this.gift().in_all_wishlists && !(await confirmLeavingAll(this.notify))) {
      return;
    }
    await this.run(async () => {
      const gift = this.gift();
      await this.lists.removeGift(wishlist.id, gift.id);
      this.changed.emit({
        ...gift,
        in_all_wishlists: false,
        wishlists: gift.wishlists?.filter((list) => list.id !== wishlist.id) ?? [],
      });
      await this.notify.toast('Ya no está en la lista. Sigue en Mis deseos.');
    });
  }

  protected async remove(): Promise<void> {
    const count = this.gift().wishlists?.length ?? 0;
    const confirmed = await this.notify.confirm(
      `¿Eliminar «${this.gift().name}»?`,
      count > 1 ? `Se quita también de las ${count} listas donde está.` : '',
      'Eliminar',
    );
    if (!confirmed) {
      return;
    }

    await this.run(async () => {
      await this.api.remove(this.gift().id);
      this.removed.emit(this.gift().id);
      await this.notify.toast('Regalo eliminado.');
    });
  }

  protected async pickPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Vaciado: así elegir de nuevo el mismo archivo vuelve a disparar (change).
    input.value = '';
    const product = this.gift().product;
    if (!file || !product) {
      return;
    }
    await this.changePhoto(() => this.catalog.setImage(product.id, file), 'Foto cambiada.');
  }

  protected async removePhoto(): Promise<void> {
    const product = this.gift().product;
    if (!product) {
      return;
    }
    const confirmed = await this.notify.confirm('¿Quitar la foto?', '', 'Quitar');
    if (confirmed) {
      await this.changePhoto(() => this.catalog.removeImage(product.id), 'Foto quitada.');
    }
  }

  /** La ficha nueva viaja dentro del regalo: así la tarjeta de la lista también se actualiza. */
  private async changePhoto(action: () => Promise<Product>, done: string): Promise<void> {
    this.photoBusy.set(true);
    try {
      const product = await action();
      this.changed.emit({ ...this.gift(), product: { ...this.gift().product, ...product } });
      await this.notify.toast(done);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo cambiar la foto.'));
    } finally {
      this.photoBusy.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo guardar. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }
}
