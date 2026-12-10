import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonContent,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bagHandleOutline,
  chevronForward,
  giftOutline,
  timeOutline,
} from 'ionicons/icons';
import { Gift, Reservation, SecretSanta, User, Wishlist } from '../../core/api/models';
import { ReservationsService } from '../../core/api/reservations.service';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { errorMessage } from '../../core/http/api-error';
import { Avatar } from '../../shared/avatar';
import { eventCountdown, formatDay, formatPrice, releaseCountdown } from '../../shared/format';
import { GiftCard } from '../../shared/gift-card';
import { EventChip } from '../../shared/event-chip';
import { GiftSheet } from '../wishlists/gift-sheet';

/** Lo que le llevo a una persona de una de sus listas. */
interface ReservationGroup {
  key: string;
  owner: User;
  wishlist: Wishlist | null;
  reservations: Reservation[];
}

/** Lo que tengo reservado. Nadie más ve esta pantalla, y menos los dueños de las listas. */
@Component({
  selector: 'app-reservations',
  imports: [
    EventChip,
    Avatar,
    RouterLink,
    GiftCard,
    GiftSheet,
    IonButton,
    IonContent,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
  ],
  templateUrl: './reservations.page.html',
})
export class ReservationsPage implements ViewWillEnter {
  private readonly api = inject(ReservationsService);
  private readonly santasApi = inject(SecretSantasService);

  /** Los amigos secretos ya sorteados en que me tocó alguien, mientras no pase la fecha. */
  protected readonly santas = signal<SecretSanta[]>([]);

  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly loading = signal(true);
  /** Cuántas reservas tengo en total, también las de páginas que aún no se cargan. */
  protected readonly total = signal(0);
  protected readonly error = signal<string | null>(null);

  private readonly page = signal(0);
  private readonly lastPage = signal(1);
  protected readonly hasMore = computed(() => this.page() < this.lastPage());

  /** La reserva del modal. Se conserva al cerrarlo, para que no se vacíe mientras se anima. */
  protected readonly opened = signal<Reservation | null>(null);
  protected readonly modalOpen = signal(false);
  protected readonly sheet =
    typeof matchMedia === 'function' && matchMedia('(max-width: 47.99rem)').matches;

  protected readonly skeletonRows = ['70%', '55%'];
  protected readonly formatDay = formatDay;
  protected readonly releaseCountdown = releaseCountdown;
  protected readonly eventCountdown = eventCountdown;

  /**
   * Las reservas juntas por lista: así se ve de un vistazo qué le llevas a cada persona. Las
   * listas quedan en el orden en que aparece su primera reserva, que es la que vence antes.
   */
  protected readonly groups = computed(() => {
    const groups = new Map<string, ReservationGroup>();
    for (const reservation of this.reservations()) {
      const { owner, wishlist } = reservation;
      // Sin lista que abrir (ya no alcanzo ninguna donde esté), van juntas las de esa persona.
      const key = `${owner.username}:${wishlist?.id ?? ''}`;
      const group = groups.get(key) ?? { key, owner, wishlist, reservations: [] };
      group.reservations.push(reservation);
      groups.set(key, group);
    }
    return [...groups.values()];
  });

  /** A cuántas personas les regalo, contando las reservas ya cargadas. */
  protected readonly people = computed(
    () => new Set(this.reservations().map((r) => r.owner.username)).size,
  );

  /**
   * La suma de los precios de referencia, si se puede dar entera: con todas las reservas cargadas
   * y una sola moneda. Si no, null y el resumen no la muestra.
   */
  protected readonly spend = computed(() => {
    if (this.hasMore()) {
      return null;
    }
    const products = this.reservations()
      .map((r) => r.gift.product)
      .filter((product) => product?.reference_price);
    const currencies = new Set(products.map((product) => product?.currency ?? 'CLP'));
    if (products.length === 0 || currencies.size > 1) {
      return null;
    }
    const sum = products.reduce((acc, product) => acc + Number(product?.reference_price), 0);
    return formatPrice(sum, [...currencies][0]);
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      bagHandleOutline,
      chevronForward,
      giftOutline,
      timeOutline,
    });
  }

  ionViewWillEnter(): void {
    void this.loadPage(1);
    void this.loadSantas();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await Promise.all([this.loadPage(1), this.loadSantas()]);
    await event.target.complete();
  }

  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    await this.loadPage(this.page() + 1);
    await event.target.complete();
  }

  protected open(reservation: Reservation): void {
    this.opened.set(reservation);
    this.modalOpen.set(true);
  }

  /** Soltada desde la hoja: deja de ser mía y sale de la lista. */
  protected onChanged(gift: Gift): void {
    const opened = this.opened();
    if (!opened) {
      return;
    }
    if (!gift.reserved_by_me) {
      this.modalOpen.set(false);
      this.reservations.update((list) => list.filter((current) => current.id !== opened.id));
      this.total.update((count) => Math.max(0, count - 1));
      return;
    }
    this.opened.set({ ...opened, gift });
  }

  protected isPast(iso: string): boolean {
    return new Date(iso).getTime() < Date.now();
  }

  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  /** Si falla, la pantalla sigue con las reservas: el amigo secreto también está en su grupo. */
  private async loadSantas(): Promise<void> {
    try {
      const santas = await this.santasApi.mine();
      this.santas.set(
        santas.filter(
          (santa) =>
            santa.me?.gives_to &&
            (!santa.exchange_date || eventCountdown(santa.exchange_date).upcoming),
        ),
      );
    } catch {
      this.santas.set([]);
    }
  }

  private async loadPage(page: number): Promise<void> {
    this.error.set(null);
    try {
      const result = await this.api.mine(page);
      this.reservations.update((list) => (page === 1 ? result.data : [...list, ...result.data]));
      this.page.set(result.meta.current_page);
      this.lastPage.set(result.meta.last_page);
      this.total.set(result.meta.total);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar tus reservas.'));
    } finally {
      this.loading.set(false);
    }
  }
}
