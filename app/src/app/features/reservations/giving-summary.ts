import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonSkeletonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, chevronForward, giftOutline, timeOutline } from 'ionicons/icons';
import { Reservation, SecretSanta } from '../../core/api/models';
import { ReservationsService } from '../../core/api/reservations.service';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { Avatar } from '../../shared/avatar';
import { eventCountdown, formatPrice, releaseCountdown } from '../../shared/format';

/** Cuántas fotos de a quién le regalas se ven en el resumen antes de «y N más». */
const FACES = 3;

/** A cuántas personas les regalo, contando las reservas que hay. */
export function peopleIn(reservations: Reservation[]): number {
  return new Set(reservations.map((reservation) => reservation.owner.username)).size;
}

/**
 * La suma de los precios de referencia, si se puede dar entera: con todas las reservas cargadas
 * (`complete`) y una sola moneda. Si no, null y el resumen no la muestra: mejor nada que un número
 * equivocado.
 */
export function spendOf(reservations: Reservation[], complete: boolean): string | null {
  if (!complete) {
    return null;
  }
  const products = reservations
    .map((reservation) => reservation.gift.product)
    .filter((product) => product?.reference_price);
  const currencies = new Set(products.map((product) => product?.currency ?? 'CLP'));
  if (products.length === 0 || currencies.size > 1) {
    return null;
  }
  const sum = products.reduce((acc, product) => acc + Number(product?.reference_price), 0);
  return formatPrice(sum, [...currencies][0]);
}

/** Los amigos secretos en que ya sabes a quién le regalas y que todavía no pasan. */
export function givingSantas(santas: SecretSanta[]): SecretSanta[] {
  return santas.filter(
    (santa) =>
      santa.me?.gives_to && (!santa.exchange_date || eventCountdown(santa.exchange_date).upcoming),
  );
}

/**
 * Lo que vas a regalar, resumido, arriba de Regalar: el amigo secreto (si ya sabes a quién le
 * regalas) y una tarjeta con cuántos regalos, a cuántas personas, cuánto suma y cuándo se suelta
 * la primera reserva. Toda la tarjeta abre el detalle (/reservas). Es lo que ya prometiste, con
 * plazo, así que va antes que buscar a quién más regalarle, pero chico: el detalle está a un toque.
 * Sin nada reservado ni amigo secreto no muestra nada.
 *
 *   LO QUE VAS A REGALAR
 *   ┌──────────┬──────────┬──────────────┐
 *   │    1     │    1     │   $329.990   │
 *   │  regalo  │ persona  │ total aprox. │
 *   ├──────────┴──────────┴──────────────┤
 *   │ (A) Para Ana           Ver todo  › │
 *   │ ⏱ La primera se suelta en 14 días  │
 *   └────────────────────────────────────┘
 */
@Component({
  selector: 'app-giving-summary',
  imports: [RouterLink, Avatar, IonIcon, IonSkeletonText],
  template: `
    @if (loading()) {
      <ion-skeleton-text
        animated
        aria-hidden="true"
        class="m-0 mb-9 h-36 w-full rounded-2xl md:max-w-lg"
      />
    } @else if (total() > 0 || santas().length > 0) {
      <section class="enter-up mb-9" aria-labelledby="giving-title">
        <h2 id="giving-title" class="mt-0 mb-3 text-xl font-semibold">Lo que vas a regalar</h2>

        <!-- El amigo secreto, primero: también tiene fecha. No dice a quién: eso se descubre en él. -->
        @if (santas().length > 0) {
          <nav aria-label="Amigos secretos" class="card mb-3 overflow-hidden md:max-w-lg">
            @for (santa of santas(); track santa.id) {
              <a
                class="tappable-row flex items-center gap-3 border-b border-neutral-100 px-4 py-3 text-inherit no-underline last:border-b-0 md:px-5 dark:border-white/5"
                [routerLink]="['/grupos', santa.group.id, 'amigo-secreto', santa.id]"
              >
                <span
                  aria-hidden="true"
                  class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                >
                  <ion-icon name="gift-outline" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-medium">{{ santa.name }}</span>
                  <span class="block truncate text-sm text-neutral-500 dark:text-neutral-400">
                    Ya sabes a quién le regalas
                    @if (santa.exchange_date; as date) {
                      · {{ eventCountdown(date).text }}
                    }
                  </span>
                </span>
                <ion-icon
                  name="chevron-forward"
                  aria-hidden="true"
                  class="shrink-0 text-neutral-400"
                />
              </a>
            }
          </nav>
        }

        @if (total() > 0) {
          <a
            class="card giving-summary block text-inherit no-underline md:max-w-lg"
            routerLink="/reservas"
            aria-label="Ver todo lo que vas a regalar"
          >
            <dl
              class="m-0 grid divide-x divide-neutral-100 dark:divide-white/7"
              [class]="spend() ? 'grid-cols-3' : 'grid-cols-2'"
            >
              <div class="flex flex-col-reverse items-center gap-0.5 px-2 py-3.5">
                <dt class="text-xs text-neutral-500 dark:text-neutral-400">
                  {{ total() === 1 ? 'regalo' : 'regalos' }}
                </dt>
                <dd class="font-display m-0 text-2xl leading-none font-semibold tabular-nums">
                  {{ total() }}
                </dd>
              </div>
              <div class="flex flex-col-reverse items-center gap-0.5 px-2 py-3.5">
                <dt class="text-xs text-neutral-500 dark:text-neutral-400">
                  {{ people() === 1 ? 'persona' : 'personas' }}
                </dt>
                <dd class="font-display m-0 text-2xl leading-none font-semibold tabular-nums">
                  {{ people() }}{{ complete() ? '' : '+' }}
                </dd>
              </div>
              @if (spend(); as spend) {
                <div class="flex min-w-0 flex-col-reverse items-center gap-0.5 px-2 py-3.5">
                  <dt class="text-xs text-neutral-500 dark:text-neutral-400">total aprox.</dt>
                  <dd
                    class="font-display m-0 max-w-full truncate text-xl leading-none font-semibold tabular-nums"
                  >
                    {{ spend }}
                  </dd>
                </div>
              }
            </dl>

            <div
              class="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 dark:border-white/7"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="flex shrink-0 -space-x-2" aria-hidden="true">
                    @for (owner of faces(); track owner.username) {
                      <app-avatar
                        [user]="owner"
                        class="size-7 rounded-full text-[0.65rem] ring-2 ring-white dark:ring-neutral-900"
                      />
                    }
                  </span>
                  <span class="truncate text-sm font-medium">{{ forWhom() }}</span>
                </div>
                <!-- Cuándo se suelta la primera: en ámbar con 3 días o menos, para no perderla. -->
                @if (release(); as release) {
                  <p
                    class="m-0 mt-1.5 flex items-center gap-1 text-xs"
                    [class]="
                      release.soon
                        ? 'font-medium text-[var(--accent-text)]'
                        : 'text-neutral-500 dark:text-neutral-400'
                    "
                  >
                    <ion-icon
                      class="shrink-0"
                      [name]="release.soon ? 'alert-circle-outline' : 'time-outline'"
                      aria-hidden="true"
                    />
                    La primera {{ lowerFirst(release.text) }}
                  </p>
                }
              </div>
              <span
                class="list-link flex shrink-0 items-center gap-0.5 text-sm font-medium"
                aria-hidden="true"
              >
                Ver todo
                <ion-icon name="chevron-forward" />
              </span>
            </div>
          </a>
        }
      </section>
    }
  `,
})
export class GivingSummary {
  private readonly api = inject(ReservationsService);
  private readonly santasApi = inject(SecretSantasService);

  protected readonly loading = signal(true);
  protected readonly santas = signal<SecretSanta[]>([]);
  /** La primera página de mis reservas, ordenadas por la que se suelta antes. */
  private readonly reservations = signal<Reservation[]>([]);
  protected readonly total = signal(0);
  /** Si la primera página trae todas: si no, las personas llevan «+» y el total no se da. */
  protected readonly complete = signal(true);

  protected readonly people = computed(() => peopleIn(this.reservations()));
  protected readonly spend = computed(() => spendOf(this.reservations(), this.complete()));

  /** A quiénes, sin repetir, en el orden en que se suelta su primera reserva. */
  private readonly owners = computed(() => [
    ...new Map(this.reservations().map((r) => [r.owner.username, r.owner])).values(),
  ]);
  protected readonly faces = computed(() => this.owners().slice(0, FACES));
  /** «Para Ana», «Para Ana y Bruno», «Para Ana, Bruno y 2 más». */
  protected readonly forWhom = computed(() => {
    const names = this.owners().map((owner) => owner.display_name);
    const others = names.length - 2;
    if (names.length <= 2) {
      return `Para ${names.join(' y ')}`;
    }
    return `Para ${names.slice(0, 2).join(', ')} y ${others} más`;
  });
  /** La reserva que se suelta antes: la primera, porque vienen ordenadas así. */
  protected readonly release = computed(() => {
    const expires = this.reservations()[0]?.expires_at;
    return expires ? releaseCountdown(expires) : null;
  });

  protected readonly eventCountdown = eventCountdown;

  constructor() {
    addIcons({ alertCircleOutline, chevronForward, giftOutline, timeOutline });
  }

  /** La pide la pantalla al entrar y al deslizar para recargar. */
  async load(): Promise<void> {
    await Promise.all([this.loadReservations(), this.loadSantas()]);
    this.loading.set(false);
  }

  /** «Se suelta en 14 días» → «se suelta en 14 días», para ir después de «La primera». */
  protected lowerFirst(text: string): string {
    return text.charAt(0).toLowerCase() + text.slice(1);
  }

  /** Si falla, no se muestra el resumen: Regalar sigue con las listas, y el detalle tiene su error. */
  private async loadReservations(): Promise<void> {
    try {
      const result = await this.api.mine(1);
      this.reservations.set(result.data);
      this.total.set(result.meta.total);
      this.complete.set(result.meta.current_page >= result.meta.last_page);
    } catch {
      this.reservations.set([]);
      this.total.set(0);
    }
  }

  private async loadSantas(): Promise<void> {
    try {
      this.santas.set(givingSantas(await this.santasApi.mine()));
    } catch {
      this.santas.set([]);
    }
  }
}
