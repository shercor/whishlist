import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  chevronForward,
  giftOutline,
  shuffleOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { SecretSanta } from '../../core/api/models';
import { Avatar } from '../../shared/avatar';
import { EventChip } from '../../shared/event-chip';
import { budgetLabel } from '../../shared/format';
import { participantCount } from './secret-santa-state';

/** Lo que la tarjeta ofrece hacer ahora, si hay algo. */
type Action = 'participar' | 'sortear' | 'descubrir';

/**
 * Un amigo secreto en curso, arriba de la pantalla del grupo: es lo que más se espera del grupo
 * en esos días, así que no va escondido en una pestaña. Lleva el resplandor y el borde ámbar
 * tenue (.santa-card) y un solo botón con lo que toca hacer ahora. Toda la tarjeta abre el
 * detalle; el botón va por encima.
 *
 *   (🎁) AMIGO SECRETO                          ›
 *        Navidad en familia
 *        [Faltan 15 días] [Hasta $20.000]
 *   (A)(B)(C) +2   5 participan · 1 sin responder
 *   [        Descubre a quién le regalas        ]
 */
@Component({
  selector: 'app-secret-santa-card',
  imports: [RouterLink, Avatar, EventChip, IonButton, IonIcon],
  template: `
    <div class="flex items-start gap-3">
      <span
        aria-hidden="true"
        class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-2xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      >
        <ion-icon name="gift-outline" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="m-0 text-xs font-semibold tracking-wide text-(--accent-text) uppercase">
          Amigo secreto
        </p>
        <h2 class="font-display m-0 truncate text-xl leading-tight font-semibold">
          <a class="santa-card-link text-inherit no-underline" [routerLink]="path()">{{
            santa().name
          }}</a>
        </h2>
        @if (santa().exchange_date || santa().budget !== null) {
          <div class="mt-2 flex flex-wrap gap-1.5">
            @if (santa().exchange_date; as date) {
              <app-event-chip [date]="date" />
            }
            @if (santa().budget; as budget) {
              <span class="status-chip">{{ budgetLabel(budget) }}</span>
            }
          </div>
        }
      </div>
      <ion-icon name="chevron-forward" aria-hidden="true" class="mt-1 shrink-0 text-neutral-400" />
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      @if (faces().length > 0) {
        <div class="flex -space-x-2" aria-hidden="true">
          @for (person of faces(); track person.username) {
            <app-avatar
              [user]="person"
              class="size-8 rounded-full text-xs ring-2 ring-white dark:ring-neutral-900"
            />
          }
          @if (more() > 0) {
            <span
              class="flex size-8 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-neutral-600 ring-2 ring-white dark:bg-neutral-800 dark:text-neutral-300 dark:ring-neutral-900"
              >+{{ more() }}</span
            >
          }
        </div>
      }
      <p class="m-0 text-sm text-neutral-500 dark:text-neutral-400">{{ summary() }}</p>
    </div>

    @if (note(); as text) {
      <p class="mt-3 mb-0 flex items-start gap-1.5 text-sm text-neutral-600 dark:text-neutral-300">
        @if (santa().me?.status === 'aceptado') {
          <ion-icon
            name="checkmark-circle-outline"
            aria-hidden="true"
            class="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
          />
        }
        <span>{{ text }}</span>
      </p>
    }

    @switch (action()) {
      @case ('participar') {
        <ion-button
          class="pressable relative z-10 m-0 mt-4 w-full md:w-auto"
          [disabled]="busy()"
          (click)="join.emit()"
        >
          Participar
        </ion-button>
      }
      @case ('sortear') {
        <ion-button class="pressable relative z-10 m-0 mt-4 w-full md:w-auto" [routerLink]="path()">
          <ion-icon slot="start" name="shuffle-outline" aria-hidden="true" />
          Ir al sorteo
        </ion-button>
      }
      @case ('descubrir') {
        <ion-button class="pressable relative z-10 m-0 mt-4 w-full md:w-auto" [routerLink]="path()">
          <ion-icon slot="start" name="sparkles-outline" aria-hidden="true" />
          Descubre a quién le regalas
        </ion-button>
      }
    }
  `,
  host: { class: 'card santa-card relative block overflow-hidden p-4 md:p-5' },
})
export class SecretSantaCard {
  readonly santa = input.required<SecretSanta>();
  readonly busy = input(false);
  /** Tocó Participar: la pantalla lo guarda y vuelve a cargar. */
  readonly join = output<void>();

  protected readonly budgetLabel = budgetLabel;

  protected readonly path = computed(() => [
    '/grupos',
    this.santa().group.id,
    'amigo-secreto',
    this.santa().id,
  ]);

  /** Las fotos de quienes participan, hasta cinco; el resto se cuenta. */
  protected readonly faces = computed(() =>
    (this.santa().participants ?? [])
      .filter((participant) => participant.status === 'aceptado')
      .slice(0, 5)
      .map((participant) => participant.user),
  );
  protected readonly more = computed(() => this.santa().participants_count - this.faces().length);

  protected readonly summary = computed(() => {
    const santa = this.santa();
    const count = participantCount(santa.participants_count);
    if (santa.status === 'sorteado') {
      return `Sorteado · ${count}`;
    }
    return santa.pending_count > 0 ? `${count} · ${santa.pending_count} sin responder` : count;
  });

  protected readonly action = computed<Action | null>(() => {
    const santa = this.santa();
    if (santa.status === 'sorteado') {
      return santa.me?.gives_to ? 'descubrir' : null;
    }
    if (santa.me?.status !== 'aceptado') {
      return 'participar';
    }
    return santa.is_admin && santa.participants_count >= 3 ? 'sortear' : null;
  });

  /** Cuando no hay nada que hacer, una línea que dice en qué estás. */
  protected readonly note = computed(() => {
    const santa = this.santa();
    if (this.action()) {
      return null;
    }
    if (santa.status === 'abierto') {
      return santa.is_admin
        ? 'Participas. Para sortear hacen falta al menos tres.'
        : 'Participas. Te avisamos cuando se sortee.';
    }
    return santa.me ? 'La persona que te tocó ya no participa.' : 'Ya se sorteó. No participas.';
  });

  constructor() {
    addIcons({
      checkmarkCircleOutline,
      chevronForward,
      giftOutline,
      shuffleOutline,
      sparklesOutline,
    });
  }
}
