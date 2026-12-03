import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline } from 'ionicons/icons';

/**
 * El «+» de la pantalla en el teléfono: abajo a la derecha, donde llega el pulgar. Desde md no se
 * ve: ahí la misma acción es un botón con texto junto al título, que la pantalla pone aparte con
 * `max-md:hidden`.
 *
 * Va dentro de ion-content con slot="fixed", para quedar quieto al desplazar y moverse con su
 * pantalla al cambiar a otra. El lugar y el espacio que deja al final están en tailwind.css
 * (.floating-slot).
 */
@Component({
  selector: 'app-add-button',
  imports: [RouterLink, IonIcon],
  template: `
    <a class="floating-button pressable" [routerLink]="link()" [attr.aria-label]="label()">
      <ion-icon name="add-outline" aria-hidden="true" />
    </a>
  `,
  host: { class: 'floating-slot' },
})
export class AddButton {
  /** Qué agrega, para quien usa lector de pantalla: el botón solo muestra el «+». */
  readonly label = input.required<string>();
  readonly link = input.required<string | (string | number)[]>();

  constructor() {
    addIcons({ addOutline });
  }
}
