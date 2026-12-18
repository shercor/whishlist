import { Component, inject, isDevMode, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { IonIcon, IonItem, IonLabel, IonList, IonPopover } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { filter } from 'rxjs';
import {
  constructOutline,
  logOutOutline,
  moonOutline,
  settingsOutline,
  sunnyOutline,
} from 'ionicons/icons';
import { AuthService } from '../core/auth/auth.service';
import { ThemeService } from '../core/theme/theme.service';
import { AdminPanel } from '../features/admin/admin-menu';
import { injectSignOut } from './sign-out';

/**
 * La tuerca de la esquina superior derecha, con lo que es de la app y no de tu perfil: el modo
 * claro u oscuro, el menú de administrador (solo mientras se desarrolla) y cerrar sesión, al final
 * y en rojo. Tu perfil se abre desde tu foto, al centro de la barra inferior (en escritorio, al pie
 * del menú lateral): así la navegación y la configuración no se mezclan.
 *
 * Va en la barra superior (top-bar.ts), que es una sola para toda la app. Sin sesión no muestra nada.
 */
@Component({
  selector: 'app-settings-menu',
  imports: [IonIcon, IonItem, IonLabel, IonList, IonPopover],
  template: `
    @if (auth.user()) {
      <button
        type="button"
        class="settings-trigger pressable"
        aria-label="Configuración"
        aria-haspopup="menu"
        [attr.aria-expanded]="open()"
        (click)="show($event)"
      >
        <ion-icon name="settings-outline" aria-hidden="true" />
      </button>

      <ion-popover
        class="user-menu"
        side="bottom"
        alignment="end"
        [isOpen]="open()"
        [event]="event()"
        (didPresent)="settle($event)"
        (didDismiss)="open.set(false)"
      >
        <ng-template>
          <p class="section-title m-0 px-4 pt-4 pb-2">Configuración</p>
          <ion-list lines="none" role="menu">
            <!-- No cierra el menú: así se ve el cambio y se puede volver atrás. -->
            <ion-item button role="menuitem" [detail]="false" (click)="theme.toggle()">
              <ion-icon
                slot="start"
                [name]="theme.isDark() ? 'sunny-outline' : 'moon-outline'"
                aria-hidden="true"
              />
              <ion-label>{{ theme.isDark() ? 'Modo claro' : 'Modo oscuro' }}</ion-label>
            </ion-item>
            @if (devMode) {
              <ion-item button role="menuitem" [detail]="false" (click)="openAdmin()">
                <ion-icon slot="start" name="construct-outline" aria-hidden="true" />
                <ion-label>Administrador</ion-label>
              </ion-item>
            }
            <ion-item
              button
              role="menuitem"
              class="user-menu-sign-out"
              [detail]="false"
              (click)="signOutNow()"
            >
              <ion-icon slot="start" name="log-out-outline" aria-hidden="true" />
              <ion-label>Cerrar sesión</ion-label>
            </ion-item>
          </ion-list>
        </ng-template>
      </ion-popover>
    }
  `,
})
export class SettingsMenu {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly admin = inject(AdminPanel);
  private readonly signOut = injectSignOut();
  /** El menú de administrador no llega a producción. */
  protected readonly devMode = isDevMode();

  protected readonly open = signal(false);
  /** El toque que abrió el menú: el popover se ubica junto a él. */
  protected readonly event = signal<Event | undefined>(undefined);

  constructor() {
    addIcons({ constructOutline, logOutOutline, moonOutline, settingsOutline, sunnyOutline });
    // El menú sigue vivo al cambiar de pantalla: con el atrás del teléfono, quedaría abierto.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.open.set(false));
  }

  protected show(event: Event): void {
    this.event.set(event);
    this.open.set(true);
  }

  /**
   * Ionic deja «llena» su animación de entrada: al terminar, la opacidad del envoltorio sigue
   * animada (en 1). Mientras esa animación exista, Chrome corta lo que alcanza a ver el
   * desenfoque, y el vidrio del menú quedaba transparente pero nítido: se leía la pantalla de
   * atrás a través del texto. Al abrirse, se fija el estado final y se suelta la animación; la de
   * salida Ionic la arma de nuevo al cerrar.
   */
  protected settle(event: Event): void {
    const root = (event.target as HTMLElement).shadowRoot;
    root?.querySelectorAll('*').forEach((element) =>
      element.getAnimations?.().forEach((animation) => {
        animation.commitStyles();
        animation.cancel();
      }),
    );
  }

  protected openAdmin(): void {
    this.open.set(false);
    this.admin.open.set(true);
  }

  protected async signOutNow(): Promise<void> {
    this.open.set(false);
    await this.signOut();
  }
}
