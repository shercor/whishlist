import { Component, computed, input, signal } from '@angular/core';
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
 * Una lista como tarjeta: Mis deseos (pestaña Listas), Descubrir y el perfil de alguien la muestran
 * igual. Va dentro de una grilla con role="list" (`.wishlist-grid`), y la tarjeta entera lleva a la
 * lista.
 *
 *   [▦▦] Mi cumpleaños 2026            [▦▦] Deseos del año
 *   [▦▦]                               [▦▦] (•) @yasna
 *   Cumplo el 20 de sept...            3 regalos         [📅 Faltan…]
 *   6 regalos [🔒 Privada] [📅 Faltan…]
 *
 * A la izquierda, su portada: un mosaico con hasta cuatro fotos de sus regalos (`cover`, la elige
 * la API: primero los que están solo en esa lista y después los últimos que entraron). Con una
 * foto, la foto sola; con dos, mitad y mitad; con tres, una grande y dos chicas. Sin fotos, el
 * regalo de la marca o, con `withOwner` (Descubrir), la foto de la dueña, que es lo primero que
 * mira quien regala; si hay portada, su foto va chica junto a su usuario. Con `withVisibility`
 * (Mis deseos) siempre dice si es privada o pública; sin él, solo marca las privadas, que en una
 * lista ajena quiere decir que te la dieron. Con `highlighted` (las de tu gente, en Descubrir)
 * lleva el borde ámbar tenue.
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
      <div class="flex min-w-0 items-center gap-3">
        @let photos = cover();
        @if (photos.length > 0) {
          <span
            aria-hidden="true"
            class="grid size-16 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-xl ring-1 ring-black/5 dark:ring-white/10"
          >
            @for (src of photos; track $index) {
              <!-- La foto completa (.photo-frame); la primera ocupa más si son menos de cuatro. -->
              <span
                class="photo-frame"
                [class.col-span-2]="photos.length === 1"
                [class.row-span-2]="
                  photos.length === 1 || photos.length === 2 || ($first && photos.length === 3)
                "
              >
                <img [src]="src" alt="" loading="lazy" />
                <img [src]="src" alt="" loading="lazy" (error)="failed(src)" />
              </span>
            }
          </span>
        } @else if (withOwner() && list.owner; as owner) {
          <app-avatar [user]="owner" class="size-16 text-base" />
        } @else {
          <span
            aria-hidden="true"
            class="flex size-16 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15"
          >
            <span class="gift-mark size-9"></span>
          </span>
        }
        <div class="min-w-0 flex-1">
          <h3 class="m-0 line-clamp-2 text-base leading-snug font-semibold" [title]="list.name">
            {{ list.name }}
          </h3>
          @if (withOwner() && list.owner; as owner) {
            <p
              class="m-0 mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400"
            >
              @if (photos.length > 0) {
                <app-avatar [user]="owner" class="size-5 text-[0.6rem]" />
              }
              <span class="truncate">{{ owner.handle }}</span>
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

  /** Fotos de la tienda que no cargaron (la tienda no deja mostrarlas en otro sitio): se quitan. */
  private readonly broken = signal<ReadonlySet<string>>(new Set());
  protected readonly cover = computed(() =>
    (this.wishlist().cover ?? []).filter((src) => !this.broken().has(src)),
  );

  protected failed(src: string): void {
    this.broken.update((broken) => new Set(broken).add(src));
  }
  protected readonly giftCount = giftCount;
  protected readonly visibilityOf = visibilityOf;

  constructor() {
    addIcons({ globeOutline, lockClosedOutline });
  }
}
