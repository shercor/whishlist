import { Component, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonIcon, NavController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, playOutline } from 'ionicons/icons';
import { PageTransitionService } from '../../core/transitions/page-transition.service';
import { SECTIONS } from '../../shared/navigation';

/** Si el menú de administrador está abierto. Lo abre la tuerca de la barra superior (settings-menu.ts). */
@Injectable({ providedIn: 'root' })
export class AdminPanel {
  readonly open = signal(false);
}

/**
 * Menú de administrador, abajo a la izquierda: por ahora, elegir la animación al cambiar de
 * pantalla. Solo existe mientras se desarrolla (app.ts lo muestra con isDevMode()), y se abre desde
 * la tuerca de configuración: antes era un botón flotante que tapaba la pantalla.
 */
@Component({
  selector: 'app-admin-menu',
  imports: [IonButton, IonIcon],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    @if (open()) {
      <section
        id="admin-menu"
        aria-labelledby="admin-menu-title"
        animate.enter="enter-up"
        class="card mb-2 flex max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden"
      >
        <header class="border-b border-neutral-100 px-4 pt-3 pb-2 dark:border-white/5">
          <div class="flex items-start justify-between gap-2">
            <h2 id="admin-menu-title" class="section-title mb-1">Administrador</h2>
            <ion-button
              fill="clear"
              color="medium"
              class="-mt-2 -mr-3 shrink-0"
              aria-label="Cerrar el menú de administrador"
              (click)="open.set(false)"
            >
              <ion-icon slot="icon-only" name="close-outline" />
            </ion-button>
          </div>
          <p class="m-0 text-sm font-medium">Animación al cambiar de pantalla</p>
          <p class="hint m-0 mt-0.5">
            Se usa al entrar a algo, como una lista, y al volver. Entre las secciones de la barra
            inferior siempre se desliza. Al cerrar la pestaña vuelve el fundido.
          </p>
        </header>

        <div role="radiogroup" aria-label="Animación" class="flex-1 overflow-y-auto px-2 py-2">
          @for (option of transitions.options; track option.id) {
            <label
              class="tappable-row flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2"
              [class]="
                option.id === transitions.current().id ? 'bg-amber-50 dark:bg-amber-500/15' : ''
              "
            >
              <input
                type="radio"
                name="page-transition"
                class="mt-0.5 size-4 shrink-0 accent-[var(--ion-color-primary)]"
                [checked]="option.id === transitions.current().id"
                (change)="transitions.choose(option.id)"
              />
              <span class="min-w-0">
                <span class="block text-sm font-medium">{{ option.name }}</span>
                <span class="block text-xs text-neutral-500 dark:text-neutral-400">
                  {{ option.description }}
                </span>
              </span>
            </label>
          }
        </div>

        <footer class="border-t border-neutral-100 px-4 py-3 dark:border-white/5">
          <ion-button expand="block" class="pressable m-0" (click)="tryIt()">
            <ion-icon slot="start" name="play-outline" aria-hidden="true" />
            Probar
          </ion-button>
        </footer>
      </section>
    }
  `,
})
export class AdminMenu {
  protected readonly transitions = inject(PageTransitionService);
  private readonly nav = inject(NavController);
  private readonly router = inject(Router);

  protected readonly open = inject(AdminPanel).open;

  constructor() {
    addIcons({ closeOutline, playOutline });
  }

  /**
   * Va a la sección siguiente con la animación elegida. En el teléfono cierra el menú, que tapa casi
   * toda la pantalla. Con animated, porque navigateRoot no anima si no se le pide.
   */
  protected tryIt(): void {
    const index = SECTIONS.findIndex((section) => this.router.url.startsWith(section.url));
    const next = SECTIONS[(index + 1) % SECTIONS.length];
    if (!matchMedia('(min-width: 48rem)').matches) {
      this.open.set(false);
    }
    void this.nav.navigateRoot(next.url, { animated: true });
  }
}
