import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, chevronForward, peopleOutline } from 'ionicons/icons';
import { GroupInvitation, GroupLists } from '../../core/api/models';
import { groupInvitationDetail, memberCount } from '../../shared/format';
import { RequestItem } from '../../shared/request-item';

/**
 * La pestaña Grupos de Amigos: las invitaciones que esperan respuesta y mis grupos. La carga y las
 * respuestas son de la pantalla (follows.page.ts).
 *
 *   (👥) Familia Rojas                  ›
 *        5 integrantes · Lo administras
 */
@Component({
  selector: 'app-groups-panel',
  imports: [RouterLink, RequestItem, IonButton, IonIcon],
  template: `
    @if (lists().invitations.length > 0) {
      <h2 class="section-title">Te invitaron · {{ lists().invitations.length }}</h2>
      <div role="list" aria-label="Te invitaron" class="card mb-6 overflow-hidden">
        @for (invitation of lists().invitations; track invitation.group.id) {
          @if (invitation.invited_by; as person) {
            <app-request-item
              [user]="person"
              [detail]="invitationDetail(invitation.group)"
              acceptLabel="Unirme"
              [busy]="busy()"
              (accept)="accept.emit(invitation)"
              (reject)="reject.emit(invitation)"
              >te invitó a
              <span class="font-semibold">«{{ invitation.group.name }}»</span></app-request-item
            >
          }
        }
      </div>
    }

    @if (lists().groups.length > 0) {
      <p class="hint mt-0 mb-3">Ven las listas públicas de todos, sin seguirse.</p>
      <nav aria-label="Mis grupos" class="card overflow-hidden">
        @for (group of lists().groups; track group.id) {
          <a
            animate.enter="enter-up"
            class="tappable-row flex items-center gap-3 border-b border-neutral-100 px-4 py-3 text-inherit no-underline last:border-b-0 md:px-5 dark:border-white/5"
            [style.--i]="$index < 10 ? $index : 10"
            [routerLink]="['/grupos', group.id]"
          >
            <span
              aria-hidden="true"
              class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <ion-icon name="people-outline" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ group.name }}</span>
              <span class="block truncate text-sm text-neutral-500 dark:text-neutral-400">
                {{ memberCount(group.members_count)
                }}{{ group.is_admin ? ' · Lo administras' : '' }}
              </span>
            </span>
            <ion-icon name="chevron-forward" aria-hidden="true" class="shrink-0 text-neutral-400" />
          </a>
        }
      </nav>
    } @else {
      <div class="card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <div
          class="icon-float flex size-12 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
        >
          <ion-icon name="people-outline" aria-hidden="true" />
        </div>
        <h2 class="mt-2 mb-0 text-lg font-semibold">Todavía no estás en ningún grupo</h2>
        <p class="m-0 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
          Junta a tu familia o a tus amigos: todos ven las listas públicas de todos, sin seguirse
          uno por uno.
        </p>
        <ion-button class="pressable mt-3" routerLink="/grupos/nuevo">
          <ion-icon slot="start" name="add-outline" aria-hidden="true" />
          Crear grupo
        </ion-button>
      </div>
    }
  `,
})
export class GroupsPanel {
  readonly lists = input.required<GroupLists>();
  readonly busy = input(false);

  readonly accept = output<GroupInvitation>();
  readonly reject = output<GroupInvitation>();

  protected readonly memberCount = memberCount;
  protected readonly invitationDetail = groupInvitationDetail;

  constructor() {
    addIcons({ addOutline, chevronForward, peopleOutline });
  }
}
