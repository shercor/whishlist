import { Component, computed, inject } from '@angular/core';
import { IonButtons, IonHeader, IonIcon, IonToolbar, NavController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowBackOutline } from 'ionicons/icons';
import { AuthService } from '../core/auth/auth.service';
import { ThemeService } from '../core/theme/theme.service';
import { Avatar } from './avatar';
import { CurrentSection } from './current-section';
import { MY_GROUPS_PATH, MY_LISTS_PATH, PROFILE, injectCurrentPath } from './navigation';
import { SettingsMenu } from './settings-menu';

/**
 * La barra superior: el ícono del logo, la tuerca de configuración, en escritorio tu foto (que abre
 * Mi perfil) y, en las pantallas de más adentro, la flecha de volver. Es una sola para toda la app y la pone app.ts, como la barra
 * inferior: si cada pantalla trajera la suya, al cambiar se crearía de nuevo y la foto parpadearía.
 *
 * Las pantallas no llevan ion-header: su ion-content deja el espacio arriba (tailwind.css,
 * .with-top-bar) y pasa por detrás del vidrio al desplazarse.
 */
@Component({
  selector: 'app-top-bar',
  imports: [Avatar, IonButtons, IonHeader, IonIcon, IonToolbar, SettingsMenu],
  template: `
    <ion-header>
      <ion-toolbar>
        <div class="top-bar-start" [class.has-back]="backHref()">
          <!-- Siempre está, escondida: así aparece y se va con suavidad. -->
          <button
            type="button"
            class="top-bar-back pressable"
            aria-label="Volver"
            [disabled]="!backHref()"
            (click)="back()"
          >
            <ion-icon name="arrow-back-outline" aria-hidden="true" />
          </button>
          <!--
            Antes, el regalo de patron-regalos.svg (.title-gift). Ahora, el ícono del logo: el regalo
            con su cinta y los destellos, sin el nombre. Como en el logo, la cinta es blanca en
            el modo oscuro y negra en el claro. Decorativo: el nombre de la pantalla está en su h1.
          -->
          <img
            class="top-bar-icon"
            [src]="theme.isDark() ? 'icono-sobre-oscuro.png' : 'icono-sobre-claro.png'"
            alt=""
          />
        </div>
        <ion-buttons slot="end">
          <app-settings-menu />
          <!--
            Tú, en escritorio: tu foto en la esquina, donde se busca «lo mío» en la web, y abre Mi
            perfil directo, como al centro de la barra inferior del teléfono (ahí esta no se ve,
            tailwind.css). El aro se enciende y la foto brilla cuando estás en tu perfil. La
            configuración sigue siendo la tuerca: navegar y configurar no se mezclan.
          -->
          @if (auth.user(); as user) {
            <a
              class="top-bar-profile pressable"
              [href]="profile.url"
              aria-label="Mi perfil"
              title="Mi perfil"
              [attr.aria-current]="onProfile() ? (path() === profile.url ? 'page' : 'true') : null"
              (click)="goToProfile($event)"
            >
              <span class="top-bar-avatar"
                ><app-avatar [user]="user" class="size-8 text-xs"
              /></span>
            </a>
          }
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
  `,
})
export class TopBar {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly nav = inject(NavController);
  protected readonly path = injectCurrentPath();
  private readonly section = inject(CurrentSection).section;
  protected readonly profile = PROFILE;
  /** En Mi perfil o en una pantalla de más adentro de él (Mis gustos). */
  protected readonly onProfile = computed(() => this.section() === PROFILE);

  /** Adónde vuelve la flecha si no hay pantalla anterior (al recargar); sin valor, no hay flecha. */
  protected readonly backHref = computed(() => parentOf(this.path(), this.section()?.url));

  constructor() {
    addIcons({ arrowBackOutline });
  }

  /**
   * A Mi perfil, como raíz: es una sección más. Desde Mis gustos vuelve a él, como la flecha. El
   * enlace sigue siendo un <a> de verdad, para abrirlo en otra pestaña.
   */
  protected async goToProfile(event: MouseEvent): Promise<void> {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (!this.onProfile()) {
      await this.nav.navigateRoot(PROFILE.url);
    } else if (this.path() !== PROFILE.url) {
      await this.nav.navigateBack(PROFILE.url);
    }
  }

  /** A la pantalla anterior, tal como quedó; si no la hay, a la que está por encima. */
  protected async back(): Promise<void> {
    const href = this.backHref();
    if (href && !(await this.nav.pop())) {
      await this.nav.navigateBack(href);
    }
  }
}

/**
 * La pantalla que está por encima de una de más adentro: de editar una lista, un grupo o un amigo
 * secreto, eso mismo; de un amigo secreto, su grupo (o Regalar, si se llegó de ahí); de lo que vas a
 * regalar, Regalar; de Mis gustos, Mi perfil; de una lista, un perfil o un grupo, la sección encendida (de una lista mía, la
 * pestaña Listas; de un grupo, la pestaña Grupos). Las secciones, Mi perfil y las de error no
 * tienen.
 */
function parentOf(path: string, section = '/deseos'): string | undefined {
  const inner =
    /^(\/listas\/[^/]+)\/(editar|acceso|regalos\/nuevo)$/.exec(path) ??
    /^(\/grupos\/[^/]+)\/(editar|invitar)$/.exec(path) ??
    /^(\/grupos\/[^/]+\/amigo-secreto\/[^/]+)\/editar$/.exec(path);
  if (inner) {
    return inner[1];
  }
  const santa = /^(\/grupos\/[^/]+)\/amigo-secreto\/[^/]+$/.exec(path);
  if (santa) {
    return section === '/regalar' ? section : santa[1];
  }
  if (path === '/reservas') {
    return '/regalar';
  }
  if (path === '/perfil/gustos') {
    return '/perfil';
  }
  if (section === '/deseos' && /^\/listas\/[^/]+$/.test(path)) {
    return MY_LISTS_PATH;
  }
  if (section === '/amigos' && /^\/grupos\/[^/]+$/.test(path)) {
    return MY_GROUPS_PATH;
  }
  return /^\/(listas|regalar|u|grupos)\/[^/]+$/.test(path) || path === '/deseos/nuevo'
    ? section
    : undefined;
}
