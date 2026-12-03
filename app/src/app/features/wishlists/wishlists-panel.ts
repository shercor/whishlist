import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSkeletonText,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { listOutline } from 'ionicons/icons';
import { Wishlist } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { WishlistCard } from '../../shared/wishlist-card';

/** La pestaña Listas de Mis regalos. La carga la pide la pantalla (my-gifts.page.ts). */
@Component({
  selector: 'app-wishlists-panel',
  imports: [
    WishlistCard,
    RouterLink,
    IonButton,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSkeletonText,
  ],
  templateUrl: './wishlists-panel.html',
})
export class WishlistsPanel {
  private readonly api = inject(WishlistsService);

  protected readonly wishlists = signal<Wishlist[]>([]);
  /** Primera carga: la vista aún no tiene nada que mostrar. */
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** Cuántas tengo en total, también las que no se han cargado. null hasta saberlo. */
  readonly total = signal<number | null>(null);

  private readonly page = signal(0);
  private readonly lastPage = signal(1);
  protected readonly hasMore = computed(() => this.page() < this.lastPage());

  /** Ancho del nombre en cada tarjeta del esqueleto: distintos, para que parezca una lista real. */
  protected readonly skeletonRows = ['55%', '70%', '45%'];

  constructor() {
    addIcons({ listOutline });
  }

  load(): Promise<void> {
    return this.loadPage(1);
  }

  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    await this.loadPage(this.page() + 1);
    await event.target.complete();
  }

  /** Limita el escalonado de la entrada, para que una lista larga no tarde en aparecer. */
  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  private async loadPage(page: number): Promise<void> {
    this.error.set(null);

    try {
      const result = await this.api.mine(page);
      this.wishlists.update((list) => (page === 1 ? result.data : [...list, ...result.data]));
      this.page.set(result.meta.current_page);
      this.lastPage.set(result.meta.last_page);
      this.total.set(result.meta.total);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar tus listas.'));
    } finally {
      this.loading.set(false);
    }
  }
}
