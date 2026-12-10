import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, giftOutline } from 'ionicons/icons';
import { SecretSanta } from '../../core/api/models';
import { SecretSantaCard } from './secret-santa-card';
import { isCurrent } from './secret-santa-state';

/**
 * El amigo secreto en la pantalla del grupo, arriba de las pestañas: una tarjeta destacada por
 * cada uno en curso. Sin ninguno, quien administra ve una invitación a organizar uno, y nadie
 * más ve nada. Los que ya pasaron quedan como enlaces chicos debajo. La carga es de la pantalla
 * del grupo (group.page.ts).
 */
@Component({
  selector: 'app-secret-santas-section',
  imports: [RouterLink, SecretSantaCard, IonButton, IonIcon],
  template: `
    @if (current().length > 0) {
      <!-- En escritorio, si hay dos en curso, lado a lado. -->
      <div class="mb-3 grid gap-3" [class]="current().length > 1 ? 'md:grid-cols-2' : ''">
        @for (santa of current(); track santa.id) {
          <app-secret-santa-card [santa]="santa" [busy]="busy()" (join)="join.emit(santa)" />
        }
      </div>
    }

    @if (current().length === 0 && isAdmin()) {
      <div class="card mb-3 flex flex-wrap items-center gap-3 p-4 md:flex-nowrap md:p-5">
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
        >
          <ion-icon name="gift-outline" />
        </span>
        <div class="min-w-0 flex-1 basis-48">
          <p class="m-0 font-medium">Organiza un amigo secreto</p>
          <p class="m-0 text-sm text-neutral-500 dark:text-neutral-400">
            Se sortea quién le regala a quién, y cada uno sabe solo a quién le tocó.
          </p>
        </div>
        <ion-button
          fill="outline"
          class="pressable m-0 w-full shrink-0 md:w-auto"
          [routerLink]="newPath()"
        >
          Organizar
        </ion-button>
      </div>
    }

    @if (past().length > 0 || (current().length > 0 && isAdmin())) {
      <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-sm">
        @if (past().length > 0) {
          <span class="text-neutral-500 dark:text-neutral-400">Anteriores:</span>
          @for (santa of past(); track santa.id) {
            <a class="list-link" [routerLink]="['/grupos', groupId(), 'amigo-secreto', santa.id]"
              >«{{ santa.name }}»</a
            >
          }
        }
        @if (current().length > 0 && isAdmin()) {
          <a class="list-link ms-auto inline-flex items-center gap-1" [routerLink]="newPath()">
            <ion-icon name="add-outline" aria-hidden="true" />
            Organizar otro
          </a>
        }
      </div>
    }
  `,
  host: { class: 'block' },
})
export class SecretSantasSection {
  readonly santas = input.required<SecretSanta[]>();
  readonly groupId = input.required<number>();
  /** Quien administra el grupo los organiza. */
  readonly isAdmin = input(false);
  readonly busy = input(false);
  readonly join = output<SecretSanta>();

  protected readonly current = computed(() => this.santas().filter(isCurrent));
  protected readonly past = computed(() => this.santas().filter((santa) => !isCurrent(santa)));
  protected readonly newPath = computed(() => [
    '/grupos',
    this.groupId(),
    'amigo-secreto',
    'nuevo',
  ]);

  constructor() {
    addIcons({ addOutline, giftOutline });
  }
}
