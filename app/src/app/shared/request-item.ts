import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular';
import { User } from '../core/api/models';
import { Avatar } from './avatar';

/**
 * Un pedido que espera tu respuesta (alguien quiere seguirte, o ver una lista tuya), entero y sin
 * cortar: quién pide qué, su mensaje como una burbuja y las dos respuestas debajo. Es el mismo en
 * Solicitudes y en Amigos. Lo que pide va como contenido: «quiere seguirte», «quiere ver «Navidad»».
 *
 *   (foto) Camila quiere ver «Cosas para la casa»
 *          @camila
 *          ╭──────────────────────────╮
 *          │ ¿Me dejas ver? Quiero... │
 *          ╰──────────────────────────╯
 *          [ Rechazar ]  [ Aprobar ]
 */
@Component({
  selector: 'app-request-item',
  imports: [RouterLink, Avatar, IonButton],
  template: `
    <div class="flex items-start gap-3">
      <!-- La foto lleva al mismo perfil que el nombre: fuera del teclado, para no repetirlo. -->
      <a class="shrink-0" tabindex="-1" aria-hidden="true" [routerLink]="['/u', user().username]">
        <app-avatar [user]="user()" class="size-11 text-sm" />
      </a>
      <div class="min-w-0 flex-1">
        <p class="m-0 leading-snug">
          <!-- &ngsp;: Angular borra el espacio entre el enlace y lo proyectado. -->
          <a class="owner-link font-semibold" [routerLink]="['/u', user().username]">{{
            user().display_name
          }}</a
          >&ngsp;<ng-content />
        </p>
        @if (detail(); as text) {
          <p class="m-0 text-sm text-neutral-500 dark:text-neutral-400">{{ text }}</p>
        }
        @if (message(); as text) {
          <!-- Su mensaje, como una burbuja: lo escribió esa persona, no la app. -->
          <p
            class="mt-2 mb-0 w-fit max-w-full rounded-2xl rounded-ss-sm bg-neutral-100 px-3 py-2 text-sm break-words text-neutral-700 dark:bg-white/7 dark:text-neutral-300"
          >
            {{ text }}
          </p>
        }
      </div>
    </div>
    <!-- Alineadas con el texto; en el teléfono, cada una a media fila. -->
    <div class="flex gap-2 ps-14 md:justify-end">
      <ion-button
        fill="outline"
        class="pressable m-0 flex-1 md:flex-none"
        [disabled]="busy()"
        (click)="reject.emit()"
      >
        {{ rejectLabel() }}
      </ion-button>
      <ion-button
        class="pressable m-0 flex-1 md:flex-none"
        [disabled]="busy()"
        (click)="accept.emit()"
      >
        {{ acceptLabel() }}
      </ion-button>
    </div>
  `,
  host: {
    role: 'listitem',
    class:
      'flex flex-col gap-3 border-b border-neutral-100 px-4 py-4 last:border-b-0 md:px-5 dark:border-white/5',
  },
})
export class RequestItem {
  /** Quien pide. */
  readonly user = input.required<User>();
  /** La línea gris bajo lo que pide: su usuario, o qué pasa si aceptas. */
  readonly detail = input<string | null>(null);
  /** Lo que escribió al pedir, si escribió algo. */
  readonly message = input<string | null>(null);
  readonly acceptLabel = input('Aceptar');
  readonly rejectLabel = input('Rechazar');
  readonly busy = input(false);

  readonly accept = output<void>();
  readonly reject = output<void>();
}
