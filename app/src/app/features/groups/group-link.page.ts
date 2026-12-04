import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonSpinner, ViewWillEnter } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { linkOutline, peopleOutline } from 'ionicons/icons';
import { GroupLinkPreview } from '../../core/api/models';
import { GroupsService } from '../../core/api/groups.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { memberCount } from '../../shared/format';
import { Notify } from '../../shared/notify';

/**
 * El enlace para unirse a un grupo (`/g/:token`). Dice de qué grupo es y qué pasa al entrar, y une
 * recién con «Unirme»: abrir un enlace no debería mostrarle tus listas a nadie. Sin sesión, el guard
 * manda antes a entrar o crear la cuenta, y después vuelve acá.
 */
@Component({
  selector: 'app-group-link',
  imports: [RouterLink, IonButton, IonContent, IonIcon, IonSpinner],
  template: `
    <ion-content>
      <main class="mx-auto w-full max-w-xl px-4 py-5 md:px-6 md:py-8">
        @if (error(); as message) {
          <div
            role="alert"
            class="card enter-up flex flex-col items-center gap-2 px-6 py-10 text-center"
          >
            <div
              aria-hidden="true"
              class="icon-float flex size-12 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <ion-icon name="link-outline" />
            </div>
            <h1 class="mt-2 mb-0 text-lg font-semibold">Este enlace no abre ningún grupo</h1>
            <p class="m-0 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
              {{ message }}
            </p>
            <ion-button
              class="pressable mt-3"
              routerLink="/amigos"
              [queryParams]="{ ver: 'grupos' }"
              >Ver mis grupos</ion-button
            >
          </div>
        } @else if (group(); as group) {
          <section
            class="card profile-hero enter-up flex flex-col items-center px-5 pt-8 pb-6 text-center"
            aria-labelledby="grupo-nombre"
          >
            <span
              aria-hidden="true"
              class="flex size-20 items-center justify-center rounded-3xl bg-amber-50 text-5xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <ion-icon name="people-outline" />
            </span>
            <p class="mt-4 mb-0 text-sm text-neutral-500 dark:text-neutral-400">
              Te invitaron al grupo
            </p>
            <h1
              id="grupo-nombre"
              class="mt-0 mb-0 max-w-full text-2xl font-semibold tracking-tight break-words md:text-3xl"
            >
              {{ group.name }}
            </h1>
            <p class="mt-1 mb-0 text-sm text-neutral-500 dark:text-neutral-400">
              {{ memberCount(group.members_count) }}
            </p>
            <p class="mt-4 mb-0 max-w-sm text-sm">
              Al unirte, ellos ven tus listas públicas y tú las de ellos. Tus listas privadas siguen
              siendo solo de quien tú elijas.
            </p>
            <ion-button
              class="pressable mt-5 w-full max-w-xs"
              [disabled]="joining()"
              (click)="join(group)"
            >
              @if (joining()) {
                <ion-spinner name="crescent" aria-label="Entrando" />
              } @else {
                Unirme
              }
            </ion-button>
            <ion-button fill="clear" color="medium" class="mt-1" routerLink="/regalos"
              >Ahora no</ion-button
            >
          </section>
        } @else {
          <div
            role="status"
            class="flex flex-col items-center gap-3 py-16 text-sm text-neutral-500 dark:text-neutral-400"
          >
            <ion-spinner name="crescent" aria-hidden="true" />
            Abriendo la invitación…
          </div>
        }
      </main>
    </ion-content>
  `,
})
export class GroupLinkPage implements ViewWillEnter {
  private readonly api = inject(GroupsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);

  readonly token = input.required<string>();

  protected readonly group = signal<GroupLinkPreview | null>(null);
  protected readonly joining = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly memberCount = memberCount;

  constructor() {
    addIcons({ linkOutline, peopleOutline });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  protected async join(group: GroupLinkPreview): Promise<void> {
    this.joining.set(true);
    try {
      await this.api.join(this.token());
      // Si además tenía una invitación sin responder, deja de contar.
      void this.auth.refresh();
      await this.notify.toast(`Ya eres parte de «${group.name}».`);
      await this.open(group);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.joining.set(false);
    }
  }

  private async load(): Promise<void> {
    this.error.set(null);
    try {
      const group = await this.api.preview(this.token());
      if (group.is_member) {
        await this.open(group);
        return;
      }
      this.group.set(group);
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 404
          ? 'Puede que esté mal copiado, o que lo hayan cambiado. Pídelo de nuevo a quien te invitó.'
          : errorMessage(error, 'No se pudo abrir. Intenta de nuevo.'),
      );
    }
  }

  /** replaceUrl: «Volver» desde el grupo no debe pasar de nuevo por el enlace. */
  private async open(group: GroupLinkPreview): Promise<void> {
    await this.router.navigate(['/grupos', group.id], { replaceUrl: true });
  }
}
