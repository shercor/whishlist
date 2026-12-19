import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonSpinner,
  IonToggle,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, chevronForward, heartOutline, logOutOutline } from 'ionicons/icons';
import { MeService } from '../../core/api/me.service';
import { User } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { Avatar } from '../../shared/avatar';
import { Notify } from '../../shared/notify';
import { injectSignOut } from '../../shared/sign-out';
import { TASTES_PARTS, tastesFilled } from '../../shared/tastes';

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
].map((name, i) => ({ name, value: String(i + 1).padStart(2, '0') }));

/** Febrero con 29: el cumpleaños no tiene año, y quien nació un 29 lo puede decir. */
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Con qué me encuentran los demás, y cuánto de mí ven. */
@Component({
  selector: 'app-my-profile',
  imports: [RouterLink, Avatar, IonButton, IonContent, IonIcon, IonSpinner, IonToggle],
  templateUrl: './my-profile.page.html',
})
export class MyProfilePage implements ViewWillEnter {
  private readonly api = inject(MeService);
  protected readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);
  /** También está en el menú de la cuenta (la foto, arriba a la derecha); aquí es donde se busca. */
  protected readonly logout = injectSignOut();

  /** El formulario parte de lo guardado y se reinicia si el perfil cambia por fuera. */
  protected readonly name = linkedSignal(() => this.auth.user()?.name ?? '');
  protected readonly username = linkedSignal(() => this.auth.user()?.username ?? '');
  protected readonly showName = linkedSignal(() => this.auth.user()?.show_name ?? false);
  protected readonly isPublic = linkedSignal(() => !(this.auth.user()?.is_private ?? true));
  /** El cumpleaños guardado es «mm-dd»: aquí, mes y día por separado («» si falta). */
  protected readonly birthdayMonth = linkedSignal(
    () => this.auth.user()?.birthday?.slice(0, 2) ?? '',
  );
  protected readonly birthdayDay = linkedSignal(() => this.auth.user()?.birthday?.slice(3) ?? '');

  protected readonly months = MONTHS;
  /** Los días que tiene el mes elegido (febrero, 29); sin mes, los 31. */
  protected readonly days = computed(() => {
    const total = this.birthdayMonth() ? DAYS_IN_MONTH[Number(this.birthdayMonth()) - 1] : 31;
    return Array.from({ length: total }, (_, i) => ({
      value: String(i + 1).padStart(2, '0'),
      label: String(i + 1),
    }));
  });
  /** Si eligió solo el día o solo el mes: así no se puede guardar. */
  protected readonly birthdayIncomplete = computed(
    () => !this.birthdayDay() !== !this.birthdayMonth(),
  );

  /** Cuántas partes de tus gustos llenaste (null mientras se lee, o si no se pudo). */
  protected readonly tastesFilled = signal<number | null>(null);
  protected readonly tastesParts = TASTES_PARTS;

  protected readonly saving = signal(false);
  protected readonly avatarBusy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSave = computed(
    () =>
      !this.saving() &&
      this.name().trim() !== '' &&
      this.username().trim() !== '' &&
      !this.birthdayIncomplete(),
  );

  constructor() {
    addIcons({ cameraOutline, chevronForward, heartOutline, logOutOutline });
  }

  ionViewWillEnter(): void {
    void this.auth.refresh();
    void this.loadTastes();
  }

  private async loadTastes(): Promise<void> {
    try {
      this.tastesFilled.set(tastesFilled(await this.api.tastes()));
    } catch {
      this.tastesFilled.set(null);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSave()) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      const user = await this.api.update({
        name: this.name().trim(),
        username: this.username().trim(),
        show_name: this.showName(),
        is_private: !this.isPublic(),
        birthday: this.birthdayMonth() ? `${this.birthdayMonth()}-${this.birthdayDay()}` : null,
      });
      this.auth.setUser(user);
      await this.notify.toast('Perfil guardado.');
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo guardar. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async pickAvatar(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    await this.changeAvatar(() => this.api.setAvatar(file), 'Foto cambiada.');
  }

  protected async removeAvatar(): Promise<void> {
    const confirmed = await this.notify.confirm(
      '¿Quitar tu foto?',
      'Vuelven a verse tus iniciales.',
      'Quitar',
    );
    if (confirmed) {
      await this.changeAvatar(() => this.api.removeAvatar(), 'Foto quitada.');
    }
  }

  /** Al cambiar a un mes más corto, un día que no tiene (el 31 en abril) se suelta. */
  protected pickMonth(month: string): void {
    this.birthdayMonth.set(month);
    if (!this.days().some((day) => day.value === this.birthdayDay())) {
      this.birthdayDay.set('');
    }
  }

  protected clearBirthday(): void {
    this.birthdayMonth.set('');
    this.birthdayDay.set('');
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private async changeAvatar(action: () => Promise<User>, done: string): Promise<void> {
    this.avatarBusy.set(true);
    try {
      this.auth.setUser(await action());
      await this.notify.toast(done);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo cambiar la foto.'));
    } finally {
      this.avatarBusy.set(false);
    }
  }
}
