import { Component, computed, inject, linkedSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { AnimationBuilder, IonIcon, NavController } from '@ionic/angular';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { SECTION_SLIDE } from '../core/transitions/page-transitions';
import { CurrentSection } from './current-section';
import { SECTIONS, Section, injectCurrentPath, sectionCount } from './navigation';

/** Cuándo se desliza entre secciones: con la barra a la vista (tailwind.css) y sin pedir menos movimiento. */
const SLIDES = '(max-width: 47.99rem) and (prefers-reduced-motion: no-preference)';

/**
 * La barra inferior del teléfono, como la de Tenpo: las cinco secciones a un toque del pulgar, la
 * actual con la barrita encendida en su borde de arriba (la misma del menú lateral, girada) y
 * su ícono y texto en ámbar. La barrita es una sola para toda la barra y se desliza hasta la
 * sección elegida, en vez de apagarse en una y encenderse en la otra. En escritorio no se ve: ahí está el menú lateral (tailwind.css).
 *
 * La pone app.ts en todas las pantallas con sesión. En las de más adentro (una lista, editar) sigue
 * marcada la sección desde la que se llegó (current-section.ts), y tocarla vuelve a ella.
 */
@Component({
  selector: 'app-tab-bar',
  imports: [IonIcon],
  template: `
    <nav class="tab-bar" aria-label="Secciones" [style.--tab-index]="barIndex()">
      <span
        class="tab-bar-indicator"
        [class.is-hidden]="activeIndex() < 0"
        aria-hidden="true"
      ></span>
      @for (section of sections; track section.url) {
        @let current = section === active();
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
    </nav>
  `,
})
export class TabBar {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly path = injectCurrentPath();
  private readonly currentSection = inject(CurrentSection);

  protected readonly sections = SECTIONS;
  protected readonly active = this.currentSection.section;
  /** La posición de la sección actual, para mover la barrita; -1 si no hay ninguna. */
  protected readonly activeIndex = computed(() => {
    const active = this.active();
    return active ? this.sections.indexOf(active) : -1;
  });
  /**
   * Dónde está la barrita: la sección actual o, si no hay, la última que lo fue, para que se apague
   * en su lugar en vez de deslizarse a la primera mientras desaparece.
   */
  protected readonly barIndex = linkedSignal<number, number>({
    source: this.activeIndex,
    computation: (index, previous) => (index >= 0 ? index : (previous?.value ?? 0)),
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
    return section.paths.includes(this.path());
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
