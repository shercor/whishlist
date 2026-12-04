import { Component, computed, inject, input, signal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, shareSocialOutline, timeOutline } from 'ionicons/icons';
import { Group, GroupMemberStatus, User } from '../../core/api/models';
import { FollowsService } from '../../core/api/follows.service';
import { GroupsService } from '../../core/api/groups.service';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { PeopleFinder } from '../../shared/people-finder';
import { PersonRow } from '../../shared/person-row';
import { ShareLink } from '../../shared/share-link';

/**
 * Invitar a un grupo, de dos formas: con el enlace, que sirve también para quien no tiene cuenta, o
 * a alguien en particular, que decide si acepta. Sin buscar nada se ofrecen tus amigos.
 */
@Component({
  selector: 'app-group-invite',
  imports: [PersonRow, IonButton, IonContent, IonIcon, IonSkeletonText, IonSpinner],
  templateUrl: './group-invite.page.html',
})
export class GroupInvitePage implements ViewWillEnter {
  private readonly api = inject(GroupsService);
  private readonly follows = inject(FollowsService);
  private readonly notify = inject(Notify);
  private readonly shareLink = inject(ShareLink);
  protected readonly finder = new PeopleFinder();

  /** El :id de la ruta. */
  readonly id = input.required<string>();

  protected readonly group = signal<Group | null>(null);
  protected readonly link = computed(() => {
    const token = this.group()?.invite_token;
    return token ? new URL(`/g/${token}`, location.origin).href : '';
  });
  /** A quién sigo y quién me sigue, sin repetir y sin los que ya están en el grupo. */
  private readonly friends = signal<User[]>([]);
  /** Los de la búsqueda o, sin buscar, mis amigos. */
  protected readonly people = computed(() =>
    this.finder.tooShort() ? this.friends() : this.finder.results(),
  );

  /** En qué está cada persona con este grupo, por su usuario. */
  protected readonly statuses = signal<Record<string, GroupMemberStatus>>({});
  /** A quién se está invitando en este momento, para su ruedita y para no tocar dos a la vez. */
  protected readonly invitingName = signal<string | null>(null);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    addIcons({ checkmarkCircleOutline, shareSocialOutline, timeOutline });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  protected share(): Promise<void> {
    return this.shareLink.share(
      `Únete a «${this.group()?.name}» en wishlist`,
      this.link(),
      'Enlace copiado.',
    );
  }

  protected async renewLink(): Promise<void> {
    const confirmed = await this.notify.confirm(
      '¿Cambiar el enlace?',
      'El que ya compartiste deja de servir. Quien ya entró se queda.',
      'Cambiar',
    );
    if (!confirmed) {
      return;
    }
    this.busy.set(true);
    try {
      this.group.set(await this.api.renewLink(Number(this.id())));
      await this.notify.toast('Enlace cambiado. Comparte el nuevo.');
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async invite(person: User): Promise<void> {
    this.invitingName.set(person.username);
    try {
      await this.api.invite(Number(this.id()), person.username);
      this.statuses.update((statuses) => ({ ...statuses, [person.username]: 'pendiente' }));
      await this.notify.toast(`Invitaste a ${person.handle}. Entra cuando acepte.`);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.invitingName.set(null);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private async load(): Promise<void> {
    this.error.set(null);
    try {
      const [group, follows] = await Promise.all([
        this.api.show(Number(this.id())),
        this.follows.lists(),
      ]);
      if (!group.is_admin) {
        this.error.set('Solo puede invitar quien administra el grupo.');
        return;
      }
      const statuses = Object.fromEntries(
        (group.members ?? []).map((member) => [member.user.username, member.status]),
      );
      const friends = new Map(
        [
          ...follows.following.map((follow) => follow.followed),
          ...follows.followers.map((follow) => follow.follower),
        ].flatMap((user) => (user ? [[user.username, user]] : [])),
      );
      this.group.set(group);
      this.statuses.set(statuses);
      this.friends.set(
        [...friends.values()].filter((friend) => statuses[friend.username] !== 'aceptado'),
      );
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo cargar el grupo.'));
    } finally {
      this.loading.set(false);
    }
  }
}
