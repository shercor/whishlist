import { Component, computed, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonSkeletonText,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, giftOutline, listOutline } from 'ionicons/icons';
import { GiftsService } from '../../core/api/gifts.service';
import { Gift } from '../../core/api/models';
import { errorMessage } from '../../core/http/api-error';
import { giftLists } from '../../shared/format';
import { GiftCard } from '../../shared/gift-card';
import { MyGiftSheet } from './my-gift-sheet';

/**
 * La pestaña Regalos de Mis regalos: todo lo que quiero, esté o no en alguna lista. Tocar uno abre su
 * hoja. La carga la pide la pantalla (my-gifts.page.ts).
 *
 * Nada aquí habla de reservas: es lo que impide que el dueño se entere.
 */
@Component({
  selector: 'app-gifts-panel',
  imports: [
    GiftCard,
    MyGiftSheet,
    RouterLink,
    IonButton,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonSkeletonText,
  ],
  templateUrl: './gifts-panel.html',
})
export class GiftsPanel {
  private readonly api = inject(GiftsService);

  /** Cambió en qué listas está un regalo, o se eliminó: la otra pestaña cuenta los de cada lista. */
  readonly listsChanged = output<void>();

  protected readonly gifts = signal<Gift[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** Cuántos tengo en total, también los que no se han cargado. null hasta saberlo. */
  readonly total = signal<number | null>(null);

  private readonly page = signal(0);
  private readonly lastPage = signal(1);
  protected readonly hasMore = computed(() => this.page() < this.lastPage());

  /** El regalo de la hoja. Se conserva al cerrarla, para que no se vacíe mientras se anima. */
  protected readonly opened = signal<Gift | null>(null);
  protected readonly modalOpen = signal(false);
  /** En el teléfono el modal es una hoja que sube desde abajo. 48rem = md de Tailwind. */
  protected readonly sheet =
    typeof matchMedia === 'function' && matchMedia('(max-width: 47.99rem)').matches;

  protected readonly skeletonRows = ['70%', '55%', '80%', '60%'];
  protected readonly giftLists = giftLists;

  constructor() {
    addIcons({ checkmarkCircleOutline, giftOutline, listOutline });
  }

  load(): Promise<void> {
    return this.loadPage(1);
  }

  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    await this.loadPage(this.page() + 1);
    await event.target.complete();
  }

  protected open(gift: Gift): void {
    this.opened.set(gift);
    this.modalOpen.set(true);
  }

  protected onChanged(gift: Gift): void {
    const before = this.gifts().find((one) => one.id === gift.id);
    this.gifts.update((list) => list.map((one) => (one.id === gift.id ? gift : one)));
    this.opened.set(gift);
    if (listIds(before) !== listIds(gift)) {
      this.listsChanged.emit();
    }
  }

  protected onRemoved(id: number): void {
    this.modalOpen.set(false);
    this.gifts.update((list) => list.filter((gift) => gift.id !== id));
    this.total.update((total) => (total === null ? null : total - 1));
    this.listsChanged.emit();
  }

  protected namesOf(gift: Gift): string {
    return (gift.wishlists ?? []).map((list) => list.name).join(', ');
  }

  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  private async loadPage(page: number): Promise<void> {
    this.error.set(null);
    try {
      const result = await this.api.mine(page);
      this.gifts.update((list) => (page === 1 ? result.data : [...list, ...result.data]));
      this.page.set(result.meta.current_page);
      this.lastPage.set(result.meta.last_page);
      this.total.set(result.meta.total);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar tus regalos.'));
    } finally {
      this.loading.set(false);
    }
  }
}

function listIds(gift: Gift | undefined): string {
  return (gift?.wishlists ?? [])
    .map((list) => list.id)
    .sort((a, b) => a - b)
    .join();
}
