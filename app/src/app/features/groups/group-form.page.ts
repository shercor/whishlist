import { Component, computed, inject, input, signal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  IonToggle,
  NavController,
  ToggleCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { trashOutline } from 'ionicons/icons';
import { Group, GroupMember } from '../../core/api/models';
import { GroupsService } from '../../core/api/groups.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { MY_GROUPS_PATH } from '../../shared/navigation';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';

/**
 * Crear un grupo, o configurarlo si la ruta trae su :id: el nombre, quiénes lo administran y
 * eliminarlo. Configurar es solo para quien administra.
 */
@Component({
  selector: 'app-group-form',
  imports: [PersonRow, IonButton, IonContent, IonIcon, IonSkeletonText, IonSpinner, IonToggle],
  templateUrl: './group-form.page.html',
})
export class GroupFormPage implements ViewWillEnter {
  private readonly api = inject(GroupsService);
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly notify = inject(Notify);

  /** El :id de la ruta al configurar; sin él, se crea un grupo nuevo. */
  readonly id = input<string>();
  protected readonly editing = computed(() => this.id() !== undefined);

  protected readonly group = signal<Group | null>(null);
  protected readonly name = signal('');
  protected readonly members = computed(
    () => this.group()?.members?.filter((member) => member.status === 'aceptado') ?? [],
  );

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSave = computed(
    () => this.name().trim() !== '' && this.name().trim() !== this.group()?.name && !this.saving(),
  );

  constructor() {
    addIcons({ trashOutline });
  }

  async ionViewWillEnter(): Promise<void> {
    const id = this.id();
    if (id === undefined) {
      return;
    }
    this.loading.set(true);
    try {
      const group = await this.api.show(Number(id));
      if (group.is_admin) {
        this.group.set(group);
        this.name.set(group.name);
      } else {
        this.error.set('Solo puede configurarlo quien administra el grupo.');
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo cargar el grupo.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSave()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const name = this.name().trim();
    try {
      const id = this.id();
      if (id === undefined) {
        const created = await this.api.create(name);
        await this.notify.toast('Grupo creado. Ahora invita a tu gente.');
        await this.nav.navigateForward(['/grupos', created.id], { replaceUrl: true });
      } else {
        this.group.set(await this.api.rename(Number(id), name));
        await this.notify.toast('Nombre guardado.');
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo guardar el grupo. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected isMe(member: GroupMember): boolean {
    return member.user.username === this.auth.user()?.username;
  }

  /** Se guarda al tocarlo. Si no se puede (o se arrepiente), el interruptor vuelve a como estaba. */
  protected async toggleAdmin(member: GroupMember, event: ToggleCustomEvent): Promise<void> {
    const id = Number(this.id());
    const isAdmin = event.detail.checked;
    const undo = () => (event.target.checked = member.is_admin);

    const leavingIt = !isAdmin && this.isMe(member);
    if (
      leavingIt &&
      !(await this.notify.confirm(
        '¿Dejar de administrar el grupo?',
        'Sigues siendo parte de él. Para volver a administrarlo, te tiene que nombrar otra persona.',
        'Dejar de administrar',
      ))
    ) {
      undo();
      return;
    }

    this.saving.set(true);
    try {
      await this.api.setAdmin(id, member.user.username, isAdmin);
      if (leavingIt) {
        await this.nav.navigateBack(['/grupos', id]);
        return;
      }
      this.group.set(await this.api.show(id));
      await this.notify.toast(
        isAdmin
          ? `${member.user.handle} ahora administra el grupo.`
          : `${member.user.handle} ya no administra el grupo.`,
      );
    } catch (error) {
      undo();
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const group = this.group();
    if (!group) {
      return;
    }
    const confirmed = await this.notify.confirm(
      `¿Eliminar «${group.name}»?`,
      'Se elimina para todos. Las listas no se borran, pero dejan de verse entre ustedes por este grupo.',
      'Eliminar',
    );
    if (!confirmed) {
      return;
    }
    this.saving.set(true);
    try {
      await this.api.remove(group.id);
      await this.notify.toast('Grupo eliminado.');
      await this.nav.navigateRoot(MY_GROUPS_PATH);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar el grupo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
