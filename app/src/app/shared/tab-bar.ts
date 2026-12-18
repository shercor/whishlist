import { Component, computed, inject, linkedSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { AnimationBuilder, IonIcon, NavController } from '@ionic/angular';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { SECTION_SLIDE } from '../core/transitions/page-transitions';
import { CurrentSection } from './current-section';
import { Avatar } from './avatar';
import { PROFILE, Section, TAB_ORDER, injectCurrentPath, sectionCount } from './navigation';

/** Cuándo se desliza entre secciones: con la barra a la vista (tailwind.css) y sin pedir menos movimiento. */
const SLIDES = '(max-width: 47.99rem) and (prefers-reduced-motion: no-preference)';

/**
 * La barra inferior del teléfono, como la de Tenpo: las cuatro secciones a un toque del pulgar y,
 * al centro, tu foto, que abre Mi perfil (sobresale un poco, como el botón central de Tenpo). La
 * actual con la barrita encendida en su borde de arriba (la misma del menú lateral, girada) y
 * su ícono y texto en ámbar. La barrita es una sola para toda la barra y se desliza hasta la
 * sección elegida, en vez de apagarse en una y encenderse en la otra. En escritorio no se ve: ahí está el menú lateral (tailwind.css).
 *
 * La pone app.ts en todas las pantallas con sesión. En las de más adentro (una lista, editar) sigue
 * marcada la sección desde la que se llegó (current-section.ts), y tocarla vuelve a ella.
 */
@Component({
  selector: 'app-tab-bar',
  imports: [Avatar, IonIcon],
  template: `
    <nav class="tab-bar" aria-label="Secciones" [style.--tab-index]="bar().index">
      <span
        class="tab-bar-indicator"
        [class.is-hidden]="bar().hidden"
        [class.no-slide]="bar().jump"
        aria-hidden="true"
      ></span>
      @for (section of sections; track section.url) {
        @let current = section === active();
        @if (section === profile) {
          <!-- Tu foto, sin texto: se reconoce sola. El aro se enciende cuando estás en tu perfil. -->
          @if (auth.user(); as user) {
            <a
              class="tab-bar-item tab-bar-profile pressable"
              [href]="section.url"
              aria-label="Mi perfil"
              [attr.aria-current]="current ? (isAt(section) ? 'page' : 'true') : null"
              (click)="go($event, section)"
            >
              <span class="tab-bar-avatar"
                ><app-avatar [user]="user" class="size-11 text-sm"
              /></span>
            </a>
          }
        } @else {
          <a
            class="tab-bar-item pressable"
            [href]="section.url"
            [attr.aria-current]="current ? (isAt(section) ? 'page' : 'true') : null"
            (click)="go($event, section)"
          >
            <span class="tab-bar-icon">
              <ion-icon [name]="section.icon" aria-hidden="true" />
              @if (countOf(section); as count) {
                <span class="tab-bar-badge" [attr.aria-label]="count + ' por ver'">{{
                  count > 99 ? '99+' : count
                }}</span>
              }
            </span>
            <span class="tab-bar-label">{{ section.title }}</span>
          </a>
        }
      }
    </nav>
  `,
})
export class TabBar {
  protected readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly path = injectCurrentPath();
  private readonly currentSection = inject(CurrentSection);

  protected readonly sections = TAB_ORDER;
  protected readonly profile = PROFILE;
  protected readonly active = this.currentSection.section;
  /** La posición de la sección actual, para mover la barrita; -1 si no hay ninguna. */
  protected readonly activeIndex = computed(() => {
    const active = this.active();
    return active ? this.sections.indexOf(active) : -1;
  });
  /** En tu perfil la barrita se apaga: lo marca el aro de tu foto, que sobresale de la barra. */
  protected readonly onProfile = computed(() => this.active() === PROFILE);
  /**
   * La barrita: dónde está, si se ve y si aparece sin deslizarse.
   * - Sin sección, o en tu perfil, se apaga **donde estaba**: no viaja hasta tu foto, que tiene su
   *   propio brillo (sube desde abajo, tailwind.css). Antes se deslizaba hacia el centro y el brillo
   *   parecía llegar de un lado.
   * - Al volver a una sección desde ahí, aparece directo en ella (`jump`), sin cruzar la barra.
   * - Entre dos secciones, se desliza hasta la nueva.
   */
  protected readonly bar = linkedSignal<
    { index: number; hidden: boolean },
    { index: number; hidden: boolean; jump: boolean }
  >({
    source: () => ({
      index: this.activeIndex(),
      hidden: this.activeIndex() < 0 || this.onProfile(),
    }),
    computation: (now, previous) => {
      const last = previous?.value;
      if (now.hidden) {
        return { index: last?.index ?? 0, hidden: true, jump: false };
      }
      return { index: now.index, hidden: false, jump: !last || last.hidden };
    },
  });

  constructor() {
    // El atrás y el adelante del teléfono entre dos secciones también deslizan hacia su lado.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationStart),
        filter((event) => event.navigationTrigger === 'popstate'),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const animation = this.slideTo(this.currentSection.sectionAt(event.url, true));
        if (animation) {
          this.nav.setDirection('back', true, 'forward', animation);
        }
      });
  }

  protected countOf(section: Section): number {
    return sectionCount(section, this.auth.counts());
  }

  /** Si se está en la sección misma y no en una pantalla de más adentro. */
  protected isAt(section: Section): boolean {
    return section.url === this.path();
  }

  /**
   * Cambiar de sección no es avanzar: la nueva pasa a ser la raíz y entra deslizándose desde el lado
   * en que está en la barra. Tocar la sección actual desde una pantalla de más adentro vuelve a ella,
   * como la flecha de volver. El enlace sigue siendo un <a> de verdad, para que se pueda abrir en
   * otra pestaña o copiar.
   */
  protected async go(event: MouseEvent, section: Section): Promise<void> {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (section === this.active()) {
      if (!this.isAt(section)) {
        await this.nav.navigateBack(section.url);
      }
    } else {
      const animation = this.slideTo(section);
      await this.nav.navigateRoot(
        section.url,
        animation && { animated: true, animationDirection: 'forward', animation },
      );
    }
  }

  /**
   * El deslizamiento desde la sección actual hasta otra, según cuál está más a la derecha en la
   * barra. Ninguno si es la misma o falta alguna, si la barra no se ve (escritorio) o si la persona
   * pidió menos movimiento en su teléfono.
   */
  private slideTo(section: Section | undefined): AnimationBuilder | undefined {
    const from = this.activeIndex();
    const to = section ? this.sections.indexOf(section) : -1;
    if (from < 0 || to < 0 || from === to || !matchMedia(SLIDES).matches) {
      return undefined;
    }
    return to > from ? SECTION_SLIDE.right : SECTION_SLIDE.left;
  }
}
