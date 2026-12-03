import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { globeOutline, lockClosedOutline } from 'ionicons/icons';
import { Wishlist } from '../core/api/models';
import { Avatar } from './avatar';
import { EventChip } from './event-chip';
import { giftCount } from './format';
import { visibilityOf } from './visibility';

/**
 * Una lista como tarjeta: Mis regalos (pestaña Listas), Descubrir y el perfil de alguien la muestran
 * igual. Va dentro de una grilla con role="list" (`.wishlist-grid`), y la tarjeta entera lleva a la
 * lista.
 *
 *   [🎁] Mi cumpleaños 2026            [foto] Deseos del año
 *        Cumplo el 20 de sept...              @yasna
 *   6 regalos [🔒 Privada] [📅 Faltan…]   3 regalos         [📅 Faltan…]
 *
 * Con `withOwner` (Descubrir) va la foto y el usuario de la dueña, que es lo primero que mira quien
 * regala; si no, el regalo de la marca. Con `withVisibility` (Mis regalos) siempre dice si es
 * privada o pública; sin él, solo marca las privadas, que en una lista ajena quiere decir que te
 * la dieron. Con `highlighted` (las de quienes sigues, en Descubrir) lleva el borde ámbar tenue.
 */
@Component({
  selector: 'app-wishlist-card',
  imports: [RouterLink, IonIcon, Avatar, EventChip],
  template: `
    @let list = wishlist();
    <a
      class="card gift-card pressable flex h-full flex-col gap-3 p-4 text-inherit no-underline"
      [class.is-highlighted]="highlighted()"
      [routerLink]="link()"
    >
      <div class="flex min-w-0 items-start gap-3">
        @if (withOwner() && list.owner; as owner) {
          <app-avatar [user]="owner" class="size-11 text-sm" />
        } @else {
          <span
            aria-hidden="true"
            class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15"
          >
            <span class="gift-mark size-6"></span>
          </span>
        }
        <div class="min-w-0 flex-1 self-center">
          <h3 class="m-0 line-clamp-2 text-base leading-snug font-semibold" [title]="list.name">
            {{ list.name }}
          </h3>
          @if (withOwner() && list.owner; as owner) {
            <p class="m-0 truncate text-sm text-neutral-500 dark:text-neutral-400">
              {{ owner.handle }}
            </p>
          }
        </div>
      </div>

      @if (list.description) {
        <p class="m-0 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
          {{ list.description }}
        </p>
      }

      <div class="mt-auto flex flex-wrap items-center gap-2 text-sm">
        <!-- Una lista vacía va en ámbar: le falta su siguiente paso, agregarle regalos. -->
        <span
          class="me-auto"
          [class]="
            count() === 0 ? 'text-[var(--accent-text)]' : 'text-neutral-500 dark:text-neutral-400'
          "
          >{{ giftCount(count()) }}</span
        >
        @if (withVisibility()) {
          @let visibility = visibilityOf(list.visibility);
          <span class="status-chip" [title]="visibility.description">
            <ion-icon [name]="visibility.icon" aria-hidden="true" />
            {{ visibility.title }}
          </span>
        } @else if (list.visibility === 'privada') {
          <!-- Una lista ajena privada: la ves porque te la dieron. -->
          <span class="status-chip" title="Es privada, pero te dieron acceso.">
            <ion-icon name="lock-closed-outline" aria-hidden="true" />
            Privada
          </span>
        }
        @if (list.event_date; as date) {
          <app-event-chip [date]="date" />
        }
      </div>
    </a>
  `,
  host: { role: 'listitem', class: 'block' },
})
export class WishlistCard {
  readonly wishlist = input.required<Wishlist>();
  /** Adónde lleva: /listas/:id para las tuyas, /regalar/:id para las ajenas. */
  readonly link = input.required<(string | number)[]>();
  readonly withOwner = input(false);
  readonly withVisibility = input(false);
  readonly highlighted = input(false);

  protected readonly count = computed(() => this.wishlist().gifts_count ?? 0);
  protected readonly giftCount = giftCount;
  protected readonly visibilityOf = visibilityOf;

  constructor() {
    addIcons({ globeOutline, lockClosedOutline });
  }
}
