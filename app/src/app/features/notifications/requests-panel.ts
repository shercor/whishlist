import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon, IonSkeletonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronForward, mailOpenOutline, personRemoveOutline } from 'ionicons/icons';
import {
  AccessStatus,
  Follow,
  GroupInvitation,
  SecretSanta,
  WishlistAccess,
} from '../../core/api/models';
import { AccessService } from '../../core/api/access.service';
import { FollowsService } from '../../core/api/follows.service';
import { GroupsService } from '../../core/api/groups.service';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { ACCESS_STATUSES } from '../../shared/access-status';
import { Notify } from '../../shared/notify';
import {
  followRequestDetail,
  formatDay,
  groupInvitationDetail,
  secretSantaDetail,
} from '../../shared/format';
import { PersonRow } from '../../shared/person-row';
import { RequestItem } from '../../shared/request-item';

/**
 * La pestaña Solicitudes de Notificaciones: todo lo que espera mi respuesta, y qué pasó con lo que
 * pedí yo. La carga la pide la pantalla (notifications.page.ts).
 */
@Component({
  selector: 'app-requests-panel',
  imports: [RouterLink, PersonRow, RequestItem, IonButton, IonIcon, IonSkeletonText],
  templateUrl: './requests-panel.html',
})
export class RequestsPanel {
  private readonly access = inject(AccessService);
  private readonly follows = inject(FollowsService);
  private readonly groups = inject(GroupsService);
  private readonly santas = inject(SecretSantasService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);

  protected readonly followRequests = signal<Follow[]>([]);
  protected readonly groupInvitations = signal<GroupInvitation[]>([]);
  /** Los amigos secretos todavía sin sortear en que no he dicho si participo. */
  protected readonly santaInvitations = signal<SecretSanta[]>([]);
  protected readonly received = signal<WishlistAccess[]>([]);
  protected readonly sent = signal<WishlistAccess[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Los pedidos de acceso que esperan tu respuesta, y los que ya respondiste. */
  protected readonly pending = computed(() =>
    this.received().filter((request) => request.status === 'pendiente'),
  );
  protected readonly answered = computed(() =>
    this.received().filter((request) => request.status !== 'pendiente'),
  );
  /**
   * Lo que espera respuesta: quien quiere seguirte, te invitó a un grupo o a un amigo secreto, o te
   * pidió una lista.
   */
  protected readonly toAnswer = computed(
    () =>
      this.followRequests().length +
      this.groupInvitations().length +
      this.santaInvitations().length +
      this.pending().length,
  );
  protected readonly isEmpty = computed(
    () => this.toAnswer() === 0 && this.answered().length === 0 && this.sent().length === 0,
  );

  protected readonly statuses = ACCESS_STATUSES;
  protected readonly formatDay = formatDay;
  protected readonly followDetail = followRequestDetail;
  protected readonly invitationDetail = groupInvitationDetail;
  protected readonly santaDetail = secretSantaDetail;

  constructor() {
    addIcons({ chevronForward, mailOpenOutline, personRemoveOutline });
  }

  protected answerFollow(follow: Follow, decision: 'aceptar' | 'rechazar'): Promise<void> {
    return this.run(() => this.follows.answer(follow.id, decision));
  }

  protected joinGroup({ group }: GroupInvitation): Promise<void> {
    return this.run(async () => {
      await this.groups.accept(group.id);
      await this.notify.toast(`Ya eres parte de «${group.name}».`);
    });
  }

  protected declineGroup({ group }: GroupInvitation): Promise<void> {
    return this.run(() => this.groups.leave(group.id));
  }

  protected joinSanta(santa: SecretSanta): Promise<void> {
    return this.run(async () => {
      await this.santas.join(santa.id);
      await this.notify.toast(`Participas en «${santa.name}». Te avisamos cuando se sortee.`);
    });
  }

  protected declineSanta(santa: SecretSanta): Promise<void> {
    return this.run(() => this.santas.leave(santa.id));
  }

  protected async answerAccess(
    request: WishlistAccess,
    status: Exclude<AccessStatus, 'pendiente'>,
  ): Promise<void> {
    if (status === 'revocado') {
      const confirmed = await this.notify.confirm(
        `¿Quitarle el acceso a ${request.user?.handle}?`,
        'Deja de ver la lista en el acto.',
        'Quitar acceso',
      );
      if (!confirmed) {
        return;
      }
    }
    await this.run(() => this.access.answer(request.id, status));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      await Promise.all([this.load(), this.auth.refresh()]);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }

  async load(): Promise<void> {
    this.error.set(null);
    try {
      const [follows, groups, santas, access] = await Promise.all([
        this.follows.lists(),
        this.groups.lists(),
        this.santas.mine(),
        this.access.lists(),
      ]);
      this.groupInvitations.set(groups.invitations);
      this.santaInvitations.set(
        santas.filter((santa) => santa.status === 'abierto' && santa.me?.status === 'pendiente'),
      );
      this.followRequests.set(follows.pending_for_me);
      // Los que invitaste o entraron con el enlace no te pidieron nada: están en «Quién la ve».
      this.received.set(access.received.filter((request) => request.source === 'solicitud'));
      this.sent.set(access.sent);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar las solicitudes.'));
    } finally {
      this.loading.set(false);
    }
  }
}
