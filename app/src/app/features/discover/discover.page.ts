import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonContent,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { compassOutline, searchOutline } from 'ionicons/icons';
import { Page, Wishlist } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { WishlistCard } from '../../shared/wishlist-card';
import { GivingSummary } from '../reservations/giving-summary';
import { UpcomingBirthdays } from './upcoming-birthdays';

/** Cuántas listas de mi gente se ven antes de «Ver todas», para no mandar el resto muy abajo. */
const FOLLOWED_AT_FIRST = 6;

/**
 * Regalar (antes Descubrir): arriba lo que ya vas a regalar, resumido (giving-summary.ts), y debajo
 * las listas de otra gente para encontrar a quién más regalarle: primero las de mi gente (todas las
 * que puedo abrir de quienes sigo y las públicas de mis grupos) y después las públicas del resto.
 */
@Component({
  selector: 'app-discover',
  imports: [
    RouterLink,
    GivingSummary,
    UpcomingBirthdays,
    WishlistCard,
    IonButton,
    IonContent,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
  ],
  templateUrl: './discover.page.html',
})
export class DiscoverPage implements ViewWillEnter {
  private readonly api = inject(WishlistsService);
  /** Lo que vas a regalar, arriba: se recarga con la pantalla. */
  private readonly summary = viewChild.required(GivingSummary);
  private readonly birthdays = viewChild.required(UpcomingBirthdays);

  /** Las de quienes sigo y las de mis grupos. */
  protected readonly followed = signal<Wishlist[]>([]);
  protected readonly followedTotal = signal(0);
  private readonly followedPage = signal(0);
  protected readonly showAllFollowed = signal(false);
  protected readonly visibleFollowed = computed(() =>
    this.showAllFollowed() ? this.followed() : this.followed().slice(0, FOLLOWED_AT_FIRST),
  );
  protected readonly loadingFollowed = signal(false);

  /** Las del resto. */
  protected readonly wishlists = signal<Wishlist[]>([]);
  protected readonly empty = computed(
    () => this.followed().length === 0 && this.wishlists().length === 0,
  );
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  private readonly page = signal(0);
  private readonly lastPage = signal(1);
  protected readonly hasMore = computed(() => this.page() < this.lastPage());

  protected readonly skeletonRows = ['55%', '70%', '45%'];

  /** Lo escrito en el buscador. */
  protected readonly query = signal('');
  private searchTimer?: ReturnType<typeof setTimeout>;
  /** Cada pedido lleva un número: si llega uno viejo (se siguió escribiendo), se descarta. */
  private request = 0;

  constructor() {
    addIcons({ compassOutline, searchOutline });
  }

  ionViewWillEnter(): void {
    void this.loadPage(1);
    void this.summary().load();
    void this.birthdays().load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await Promise.all([this.loadPage(1), this.summary().load(), this.birthdays().load()]);
    await event.target.complete();
  }

  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    await this.loadPage(this.page() + 1);
    await event.target.complete();
  }

  /** Busca al dejar de escribir, no con cada letra. */
  protected typed(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadPage(1), 300);
  }

  /** «Ver todas» y, si son más de una página, «Ver más». */
  protected async showMoreFollowed(): Promise<void> {
    if (!this.showAllFollowed()) {
      this.showAllFollowed.set(true);
      return;
    }
    this.loadingFollowed.set(true);
    this.error.set(null);
    const request = this.request;
    try {
      const result = await this.api.discover('following', this.followedPage() + 1, this.query());
      if (request === this.request) {
        this.setFollowed(result);
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar las listas.'));
    } finally {
      this.loadingFollowed.set(false);
    }
  }

  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  private async loadPage(page: number): Promise<void> {
    this.error.set(null);
    const request = ++this.request;
    try {
      const [result, followed] = await Promise.all([
        this.api.discover('others', page, this.query()),
        page === 1 ? this.api.discover('following', 1, this.query()) : null,
      ]);
      if (request !== this.request) {
        return;
      }
      if (followed) {
        this.setFollowed(followed);
      }
      this.wishlists.update((list) => (page === 1 ? result.data : [...list, ...result.data]));
      this.page.set(result.meta.current_page);
      this.lastPage.set(result.meta.last_page);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar las listas.'));
    } finally {
      this.loading.set(false);
    }
  }

  private setFollowed({ data, meta }: Page<Wishlist>): void {
    this.followed.update((list) => (meta.current_page === 1 ? data : [...list, ...data]));
    this.followedPage.set(meta.current_page);
    this.followedTotal.set(meta.total);
  }
}
