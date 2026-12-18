import { Component, computed, effect, inject, isDevMode, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import {
  IonApp,
  IonContent,
  IonFooter,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenu,
  IonMenuToggle,
  IonRouterOutlet,
  IonSplitPane,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  giftOutline,
  notificationsOutline,
  peopleOutline,
  personCircleOutline,
} from 'ionicons/icons';
import { AuthService } from './core/auth/auth.service';
import { ThemeService } from './core/theme/theme.service';
import { PageTransitionService } from './core/transitions/page-transition.service';
import { AdminMenu } from './features/admin/admin-menu';
import { CurrentSection } from './shared/current-section';
import { Avatar } from './shared/avatar';
import { PROFILE, SECTIONS, Section, injectCurrentPath, sectionCount } from './shared/navigation';
import { TabBar } from './shared/tab-bar';
import { TopBar } from './shared/top-bar';

/**
 * Las secciones: desde md, en el menú fijo a la izquierda; en el teléfono, en la barra inferior
 * (tab-bar.ts), y el menú lateral se apaga. Sin sesión no hay ni uno ni otra, así el login ocupa
 * toda la pantalla.
 */
@Component({
  selector: 'app-root',
  imports: [
    RouterLink,
    AdminMenu,
    Avatar,
    TabBar,
    TopBar,
    IonApp,
    IonContent,
    IonFooter,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonMenu,
    IonMenuToggle,
    IonRouterOutlet,
    IonSplitPane,
  ],
  template: `
    <ion-app>
      <ion-split-pane contentId="main" when="md">
        <!-- Apagado en el teléfono: ahí está la barra inferior. -->
        <ion-menu contentId="main" class="app-menu" [disabled]="!auth.isAuthenticated() || !wide()">
          <ion-content>
            <div class="px-5 pt-6 pb-5">
              <!--
                Logo anterior: el regalo ámbar con el nombre escrito. Guardado por si se vuelve a él;
                para usarlo, descomentarlo y quitar el <img> de abajo.
                <p class="m-0 text-xl font-semibold tracking-tight">
                  <span class="title-gift" aria-hidden="true"></span>whishlist
                </p>
              -->
              <!--
                El logo en imagen (public/). Dos versiones: con el texto y la cinta del regalo en
                blanco para el modo oscuro, y en negro para el claro. En el color contrario no se
                ven contra el fondo. La caja y los destellos son iguales en las dos.
              -->
              <img
                class="app-logo"
                [src]="
                  theme.isDark()
                    ? 'logo-wishlist-sobre-oscuro.png'
                    : 'logo-wishlist-sobre-claro.png'
                "
                alt="wishlist"
              />
            </div>
            <ion-list lines="none">
              @for (section of sections; track section.url) {
                <ion-menu-toggle [autoHide]="false">
                  <!-- Marcada a mano y no con routerLinkActive: sigue marcada en las pantallas de más adentro. -->
                  <ion-item
                    [routerLink]="section.url"
                    routerDirection="root"
                    [detail]="false"
                    [class.selected]="section === activeSection()"
                    [attr.aria-current]="
                      section === activeSection()
                        ? section.url === path()
                          ? 'page'
                          : 'true'
                        : null
                    "
                  >
                    <ion-icon slot="start" [name]="section.icon" aria-hidden="true" />
                    <ion-label>{{ section.title }}</ion-label>
                    @if (countOf(section); as count) {
                      <span
                        slot="end"
                        class="min-w-5 rounded-full bg-[var(--ion-color-primary)] px-1.5 text-center text-xs leading-5 font-semibold text-[var(--ion-color-primary-contrast)]"
                        [attr.aria-label]="count + ' por ver'"
                        >{{ count }}</span
                      >
                    }
                  </ion-item>
                </ion-menu-toggle>
              }
            </ion-list>
          </ion-content>
          <!--
            Tú, al pie: en escritorio no hay barra inferior, y tu perfil es una sección más (en el
            teléfono, tu foto al centro de la barra). La configuración es la tuerca de arriba.
          -->
          @if (auth.user(); as user) {
            <ion-footer class="app-menu-footer">
              <ion-list lines="none">
                <ion-menu-toggle [autoHide]="false">
                  <ion-item
                    [routerLink]="profile.url"
                    routerDirection="root"
                    [detail]="false"
                    [class.selected]="activeSection() === profile"
                    [attr.aria-current]="activeSection() === profile ? 'page' : null"
                  >
                    <span slot="start" class="user-menu-avatar app-menu-avatar">
                      <app-avatar [user]="user" class="size-8 text-xs" />
                    </span>
                    <ion-label>
                      <span class="block truncate">{{ user.name || user.display_name }}</span>
                      <span
                        class="block truncate text-xs font-normal text-neutral-500 dark:text-neutral-400"
                      >
                        Mi perfil
                      </span>
                    </ion-label>
                  </ion-item>
                </ion-menu-toggle>
              </ion-list>
            </ion-footer>
          }
        </ion-menu>
        <!-- El fondo de la app va aquí, detrás de todas las pantallas: al cambiar de una a otra, queda quieto. -->
        <div id="main" class="ion-page app-background">
          @if (showBars()) {
            <app-top-bar />
          }
          <ion-router-outlet [animation]="transitions.builder()" />
        </div>
      </ion-split-pane>

      @if (showBars()) {
        <app-tab-bar />
      }

      @if (devMode && auth.isAuthenticated()) {
        <app-admin-menu
          class="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[999] flex flex-col items-start"
        />
      }
    </ion-app>
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  /** Se crea al arrancar: mantiene la clase del tema y sigue al sistema si no hay elección. */
  protected readonly theme = inject(ThemeService);
  /** La animación al cambiar de pantalla. Sin elegir, el fundido. */
  protected readonly transitions = inject(PageTransitionService);
  /** El menú de administrador no llega a producción. */
  protected readonly devMode = isDevMode();
  private readonly router = inject(Router);
  protected readonly sections = SECTIONS;
  protected readonly profile = PROFILE;
  protected readonly path = injectCurrentPath();
  protected readonly activeSection = inject(CurrentSection).section;

  /** Desde md (48rem) el menú queda fijo al lado; más angosto, es teléfono. */
  private readonly wideQuery =
    typeof matchMedia === 'function' ? matchMedia('(min-width: 48rem)') : undefined;
  protected readonly wide = signal(this.wideQuery?.matches ?? true);

  /**
   * Las dos barras, la superior y la inferior: con sesión, en todas las pantallas. Son una sola de
   * cada una para toda la app, así que no se crean de nuevo al cambiar de pantalla. La inferior en
   * escritorio igual se pide, pero el CSS la esconde: así no depende de que matchMedia avise el
   * cambio de ancho a tiempo.
   */
  protected readonly showBars = computed(() => this.auth.isAuthenticated());

  constructor() {
    addIcons({
      bagHandleOutline,
      giftOutline,
      notificationsOutline,
      peopleOutline,
      personCircleOutline,
    });

    this.wideQuery?.addEventListener('change', (event) => this.wide.set(event.matches));

    // Con las barras a la vista, el contenido de cada pantalla deja espacio arriba y abajo para no
    // quedar tapado (tailwind.css, .with-top-bar y .with-tab-bar).
    effect(() => {
      const { classList } = document.documentElement;
      classList.toggle('with-top-bar', this.showBars());
      classList.toggle('with-tab-bar', this.showBars());
    });

    // Al cambiar de pantalla, los contadores del menú se ponen al día.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.auth.refresh());
  }

  protected countOf(section: Section): number {
    return sectionCount(section, this.auth.counts());
  }
}
