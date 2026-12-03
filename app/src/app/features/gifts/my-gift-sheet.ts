import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, closeOutline, imageOutline, openOutline } from 'ionicons/icons';
import { CatalogService } from '../../core/api/catalog.service';
import { GiftPriority, Product, Gift } from '../../core/api/models';
import { GiftsService } from '../../core/api/gifts.service';
import { errorMessage } from '../../core/http/api-error';
import { formatPrice } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { PRIORITIES, priorityOf } from '../../shared/priority';

/**
 * Un regalo de mi propia lista: su ficha, editar cómo lo llamo, las notas y la prioridad,
 * marcarlo como recibido o quitarlo. Nada aquí habla de reservas: es lo que protege la sorpresa.
 */
@Component({
  selector: 'app-my-gift-sheet',
  imports: [IonButton, IonIcon, IonSpinner],
  templateUrl: './my-gift-sheet.html',
})
export class MyGiftSheet {
  private readonly api = inject(GiftsService);
  private readonly notify = inject(Notify);
  private readonly catalog = inject(CatalogService);

  readonly gift = input.required<Gift>();
  readonly changed = output<Gift>();
  readonly removed = output<number>();
  readonly closed = output<void>();

  /** Vacío si usa el nombre del producto, igual que en la web. */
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
    addIcons({ checkmarkCircleOutline, closeOutline, imageOutline, openOutline });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await this.run(async () => {
      const gift = await this.api.update(this.gift().id, {
        alias: this.alias().trim() || null,
        notes: this.notes().trim() || null,
        priority: this.priority(),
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

  protected async remove(): Promise<void> {
    const confirmed = await this.notify.confirm(
      `¿Quitar «${this.gift().name}» de la lista?`,
      '',
      'Quitar',
    );
    if (!confirmed) {
      return;
    }

    await this.run(async () => {
      await this.api.remove(this.gift().id);
      this.removed.emit(this.gift().id);
      await this.notify.toast('Regalo quitado de la lista.');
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
