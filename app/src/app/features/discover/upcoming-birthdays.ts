import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UpcomingBirthday } from '../../core/api/models';
import { PeopleService } from '../../core/api/people.service';
import { Avatar } from '../../shared/avatar';
import { BirthdayChip } from '../../shared/birthday-chip';
import { eventCountdown, formatBirthday } from '../../shared/format';

/**
 * Próximos cumpleaños, en Regalar: los de quienes sigues y de tus grupos, de aquí a dos meses, el
 * más cercano primero. Es a quién regalarle con fecha, así que va antes de las listas, pero en una
 * franja que se desliza de lado para no empujarlas: cada persona es una tarjeta chica con su foto,
 * su nombre, el día y cuánto falta. Toda la tarjeta abre su perfil (sus listas y sus gustos). La de
 * quien está de cumpleaños hoy lleva el borde ámbar. Sin cumpleaños cerca no muestra nada.
 *
 *   PRÓXIMOS CUMPLEAÑOS
 *   ┌────────┐ ┌────────┐ ┌────────┐ ┌──
 *   │  (B)   │ │  (C)   │ │  (D)   │ │
 *   │ Bruno  │ │ Camila │ │ Diego  │ │
 *   │ 28 dic │ │ 2 ene  │ │ 9 feb  │ │
 *   │(9 días)│ │(14 d.) │ │(52 d.) │ │
 *   └────────┘ └────────┘ └────────┘ └──
 */
@Component({
  selector: 'app-upcoming-birthdays',
  imports: [RouterLink, Avatar, BirthdayChip],
  template: `
    @if (birthdays().length > 0) {
      <section class="enter-up mb-9" aria-labelledby="birthdays-title">
        <h2 id="birthdays-title" class="mt-0 mb-3 text-xl font-semibold">Próximos cumpleaños</h2>
        <ul class="birthday-strip">
          @for (item of birthdays(); track item.user.username) {
            <li>
              <a
                class="card gift-card birthday-card pressable"
                [class.is-highlighted]="isToday(item)"
                [routerLink]="['/u', item.user.username]"
              >
                <!-- La foto acompaña al nombre que sigue: no se lee dos veces. -->
                <app-avatar [user]="item.user" class="size-14 text-lg" aria-hidden="true" />
                <span class="mt-1 w-full truncate text-sm font-semibold">
                  {{ item.user.display_name }}
                </span>
                <span class="text-xs text-neutral-500 dark:text-neutral-400">
                  {{ formatBirthday(item.birthday) }}
                </span>
                <app-birthday-chip class="mt-1" [birthday]="item.birthday" [short]="true" />
              </a>
            </li>
          }
        </ul>
      </section>
    }
  `,
  host: { class: 'block' },
})
export class UpcomingBirthdays {
  private readonly api = inject(PeopleService);

  protected readonly birthdays = signal<UpcomingBirthday[]>([]);
  protected readonly formatBirthday = formatBirthday;

  /** La pide la pantalla al entrar y al deslizar para recargar. Si falla, no se muestra. */
  async load(): Promise<void> {
    try {
      this.birthdays.set(await this.api.birthdays());
    } catch {
      this.birthdays.set([]);
    }
  }

  protected isToday(item: UpcomingBirthday): boolean {
    return eventCountdown(item.date).days === 0;
  }
}
