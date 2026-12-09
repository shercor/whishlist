import { Component, computed, inject, input, signal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  NavController,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { trashOutline } from 'ionicons/icons';
import { SecretSanta, SecretSantaInput } from '../../core/api/models';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';

/**
 * Organizar un amigo secreto en un grupo, o configurarlo si la ruta trae su :santa: el nombre, el
 * presupuesto, la fecha del intercambio y eliminarlo. Solo quien administra el grupo.
 */
@Component({
  selector: 'app-secret-santa-form',
  imports: [IonButton, IonContent, IonIcon, IonSkeletonText, IonSpinner],
  templateUrl: './secret-santa-form.page.html',
})
export class SecretSantaFormPage implements ViewWillEnter {
  private readonly api = inject(SecretSantasService);
  private readonly nav = inject(NavController);
  private readonly notify = inject(Notify);

  /** El :id del grupo. */
  readonly id = input.required<string>();
  /** El :santa al configurarlo; sin él, se organiza uno nuevo. */
  readonly santa = input<string>();
  protected readonly editing = computed(() => this.santa() !== undefined);

  protected readonly current = signal<SecretSanta | null>(null);
  protected readonly name = signal(`Navidad ${new Date().getFullYear()}`);
  protected readonly budget = signal('');
  protected readonly date = signal('');

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSave = computed(() => this.name().trim() !== '' && !this.saving());

  constructor() {
    addIcons({ trashOutline });
  }

  async ionViewWillEnter(): Promise<void> {
    const santa = this.santa();
    if (santa === undefined) {
      return;
    }
    this.loading.set(true);
    try {
      const current = await this.api.show(Number(santa));
      if (current.is_admin) {
        this.current.set(current);
        this.name.set(current.name);
        this.budget.set(current.budget === null ? '' : String(current.budget));
        this.date.set(current.exchange_date ?? '');
      } else {
        this.error.set('Solo puede configurarlo quien administra el grupo.');
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo cargar el amigo secreto.'));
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
    const input: SecretSantaInput = {
      name: this.name().trim(),
      budget: this.budget().trim() === '' ? null : Number(this.budget()),
      exchange_date: this.date() || null,
    };
    try {
      const current = this.current();
      if (current) {
        this.current.set(await this.api.update(current.id, input));
        await this.notify.toast('Cambios guardados.');
        await this.nav.navigateBack(this.pathOf(current.id));
      } else {
        const created = await this.api.create(Number(this.id()), input);
        await this.notify.toast('Listo. Ahora cada uno dice si participa.');
        await this.nav.navigateForward(this.pathOf(created.id), { replaceUrl: true });
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo guardar. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const current = this.current();
    if (!current) {
      return;
    }
    const confirmed = await this.notify.confirm(
      `¿Eliminar «${current.name}»?`,
      current.status === 'sorteado'
        ? 'Se elimina para todos, y cada uno deja de ver a quién le regalaba y la lista que le eligieron.'
        : 'Se elimina para todos.',
      'Eliminar',
    );
    if (!confirmed) {
      return;
    }
    this.saving.set(true);
    try {
      await this.api.remove(current.id);
      await this.notify.toast('Amigo secreto eliminado.');
      await this.nav.navigateBack(['/grupos', this.id()], {
        queryParams: { ver: 'amigo-secreto' },
      });
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private pathOf(santaId: number): (string | number)[] {
    return ['/grupos', this.id(), 'amigo-secreto', santaId];
  }
}
