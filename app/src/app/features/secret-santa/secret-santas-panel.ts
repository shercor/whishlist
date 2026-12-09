import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, chevronForward, giftOutline } from 'ionicons/icons';
import { SecretSanta } from '../../core/api/models';
import { formatShortEventDate } from '../../shared/format';

/**
 * La pestaña Amigo secreto de un grupo: los que hay, cada uno con lo que me toca hacer. La carga es
 * de la pantalla del grupo (group.page.ts).
 *
 *   (🎁) Navidad en familia                 ›
 *        Responde si participas · 24 dic
 *   (+)  Organizar otro                      ›
 */
@Component({
  selector: 'app-secret-santas-panel',
  imports: [RouterLink, IonButton, IonIcon],
  template: `
    @if (santas().length > 0) {
      <nav aria-label="Amigos secretos" class="card overflow-hidden">
        @for (santa of santas(); track santa.id) {
          <a
            animate.enter="enter-up"
            class="tappable-row flex items-center gap-3 border-b border-neutral-100 px-4 py-3 text-inherit no-underline last:border-b-0 md:px-5 dark:border-white/5"
            [style.--i]="$index < 10 ? $index : 10"
            [routerLink]="['/grupos', groupId(), 'amigo-secreto', santa.id]"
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
                <span [class.text-(--accent-text)]="mustAnswer(santa)">{{ statusOf(santa) }}</span>
                @if (santa.exchange_date; as date) {
                  · {{ shortDate(date) }}
                }
              </span>
            </span>
            <ion-icon name="chevron-forward" aria-hidden="true" class="shrink-0 text-neutral-400" />
          </a>
        }
        @if (isAdmin()) {
          <a
            class="tappable-row flex items-center gap-3 px-4 py-3 text-inherit no-underline md:px-5"
            [routerLink]="['/grupos', groupId(), 'amigo-secreto', 'nuevo']"
          >
            <span
              aria-hidden="true"
              class="flex size-10 shrink-0 items-center justify-center rounded-xl text-xl text-neutral-500 ring-1 ring-black/10 ring-inset dark:text-neutral-400 dark:ring-white/10"
            >
              <ion-icon name="add-outline" />
            </span>
            <span class="min-w-0 flex-1 font-medium">Organizar otro</span>
            <ion-icon name="chevron-forward" aria-hidden="true" class="shrink-0 text-neutral-400" />
          </a>
        }
      </nav>
    } @else {
      <div class="card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <div
          class="icon-float flex size-12 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
        >
          <ion-icon name="gift-outline" aria-hidden="true" />
        </div>
        <h2 class="mt-2 mb-0 text-lg font-semibold">Todavía no hay un amigo secreto</h2>
        <p class="m-0 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
          Se sortea quién le regala a quién, y cada uno sabe solo a quién le tocó.
          {{ isAdmin() ? '' : 'Lo organiza quien administra el grupo.' }}
        </p>
        @if (isAdmin()) {
          <ion-button
            class="pressable mt-3"
            [routerLink]="['/grupos', groupId(), 'amigo-secreto', 'nuevo']"
          >
            <ion-icon slot="start" name="add-outline" aria-hidden="true" />
            Organizar amigo secreto
          </ion-button>
        }
      </div>
    }
  `,
})
export class SecretSantasPanel {
  readonly santas = input.required<SecretSanta[]>();
  readonly groupId = input.required<number>();
  /** Quien administra el grupo los organiza. */
  readonly isAdmin = input(false);

  protected readonly shortDate = formatShortEventDate;

  constructor() {
    addIcons({ addOutline, chevronForward, giftOutline });
  }

  /** Lo que espera algo de mí va en ámbar, como «Sin lista» en un regalo. */
  protected mustAnswer(santa: SecretSanta): boolean {
    return santa.status === 'abierto' && santa.me?.status !== 'aceptado';
  }

  protected statusOf(santa: SecretSanta): string {
    if (santa.status === 'sorteado') {
      return santa.me?.gives_to ? 'Ya sabes a quién le regalas' : 'Sorteado · No participas';
    }
    if (santa.me?.status === 'aceptado') {
      return `Participas · ${santa.participants_count} en total`;
    }
    return 'Responde si participas';
  }
}
