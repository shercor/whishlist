import { Component, computed, inject } from '@angular/core';
import { IonButtons, IonHeader, IonIcon, IonToolbar, NavController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowBackOutline } from 'ionicons/icons';
import { ThemeService } from '../core/theme/theme.service';
import { CurrentSection } from './current-section';
import { MY_GROUPS_PATH, MY_LISTS_PATH, injectCurrentPath } from './navigation';
import { SettingsMenu } from './settings-menu';

/**
 * La barra superior: el ícono del logo, la tuerca de configuración y, en las pantallas
 * de más adentro, la flecha de volver. Es una sola para toda la app y la pone app.ts, como la barra
 * inferior: si cada pantalla trajera la suya, al cambiar se crearía de nuevo y la foto parpadearía.
 *
 * Las pantallas no llevan ion-header: su ion-content deja el espacio arriba (tailwind.css,
 * .with-top-bar) y pasa por detrás del vidrio al desplazarse.
 */
@Component({
  selector: 'app-top-bar',
  imports: [IonButtons, IonHeader, IonIcon, IonToolbar, SettingsMenu],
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
        <ion-buttons slot="end"><app-settings-menu /></ion-buttons>
      </ion-toolbar>
    </ion-header>
  `,
})
export class TopBar {
  protected readonly theme = inject(ThemeService);
  private readonly nav = inject(NavController);
  private readonly path = injectCurrentPath();
  private readonly section = inject(CurrentSection).section;

  /** Adónde vuelve la flecha si no hay pantalla anterior (al recargar); sin valor, no hay flecha. */
  protected readonly backHref = computed(() => parentOf(this.path(), this.section()?.url));

  constructor() {
    addIcons({ arrowBackOutline });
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
