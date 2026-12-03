import { Component, input, model } from '@angular/core';
import { IonIcon } from '@ionic/angular';

export interface SegmentedOption<T extends string> {
  id: T;
  title: string;
  /** De ionicons; lo registra con addIcons la pantalla que lo pide. */
  icon?: string;
  /** Cuánto hay por ver ahí: un globito ámbar, si no es cero. */
  count?: number;
}

/**
 * Las pestañas dentro de una pantalla: Amigos, Notificaciones y Agregar regalo usan estas mismas.
 * Solo avisan cuál se eligió (`[(selected)]`); la pantalla cambia lo que muestra.
 *
 * Nunca llevan a otra dirección: cambiar de pestaña tiene que ser inmediato, y navegar crea la
 * pantalla de nuevo y vuelve a cargarla. Para abrir una desde afuera (un aviso), la pantalla la
 * recibe en ?ver=.
 */
@Component({
  selector: 'app-segmented',
  imports: [IonIcon],
  template: `
    <div class="segmented" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.id) {
        <button
          type="button"
          class="segmented-item pressable"
          [attr.aria-pressed]="option.id === selected()"
          (click)="selected.set(option.id)"
        >
          @if (option.icon; as icon) {
            <ion-icon [name]="icon" aria-hidden="true" />
          }
          {{ option.title }}
          @if (option.count; as count) {
            <span class="segmented-count" [attr.aria-label]="count + ' por ver'">{{ count }}</span>
          }
        </button>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class Segmented<T extends string> {
  readonly options = input.required<SegmentedOption<T>[]>();
  readonly selected = model.required<T>();
  /** Qué se elige, para lectores de pantalla. */
  readonly label = input.required<string>();
}
