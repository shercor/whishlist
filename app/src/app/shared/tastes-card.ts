import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  banOutline,
  colorPaletteOutline,
  giftOutline,
  heartOutline,
  nutritionOutline,
  pricetagsOutline,
  shirtOutline,
  storefrontOutline,
} from 'ionicons/icons';
import { Tastes } from '../core/api/models';
import { colorOf, preferenceLabel, sizesLine } from './tastes';

/**
 * Los gustos de alguien en su perfil, para acertar con el regalo: lo que le encanta y lo que mejor
 * no primero (es lo que más ayuda a decidir), y después categorías, colores, qué prefiere, tallas,
 * alergias y tiendas. Solo lo que llenó; dos columnas si hay espacio. Va dentro de la tarjeta del
 * perfil, a la derecha de la foto.
 *
 *   ♡ LE ENCANTA                ⊘ MEJOR NO LE REGALEN
 *   El café y las plantas       Perfumes
 *   🏷 CATEGORÍAS               🎨 COLORES
 *   (Libros) (Música)           ● Verde  ● Negro
 */
@Component({
  selector: 'app-tastes-card',
  imports: [IonIcon],
  template: `
    @let t = tastes();
    <dl class="m-0 grid gap-x-8 gap-y-4 @md:grid-cols-2">
      @if (t.loves) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="heart-outline" aria-hidden="true" />
            {{ mine() ? 'Te encanta' : 'Le encanta' }}
          </dt>
          <dd class="taste-value whitespace-pre-line">{{ t.loves }}</dd>
        </div>
      }
      @if (t.avoid) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="ban-outline" aria-hidden="true" />
            {{ mine() ? 'Mejor no te regalen' : 'Mejor no le regalen' }}
          </dt>
          <dd class="taste-value whitespace-pre-line">{{ t.avoid }}</dd>
        </div>
      }
      @if (t.categories.length > 0) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="pricetags-outline" aria-hidden="true" />
            Categorías favoritas
          </dt>
          <dd class="taste-value flex flex-wrap gap-1.5">
            @for (category of t.categories; track category.id) {
              <span class="status-chip">{{ category.name }}</span>
            }
          </dd>
        </div>
      }
      @if (colors().length > 0) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="color-palette-outline" aria-hidden="true" />
            Colores
          </dt>
          <dd class="taste-value flex flex-wrap gap-x-3 gap-y-1.5">
            @for (color of colors(); track color.slug) {
              <span class="inline-flex items-center gap-1.5">
                <span class="color-dot" aria-hidden="true" [style.background]="color.swatch"></span>
                {{ color.name }}
              </span>
            }
          </dd>
        </div>
      }
      @if (t.prefers) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="gift-outline" aria-hidden="true" />
            {{ mine() ? 'Prefieres' : 'Prefiere' }}
          </dt>
          <dd class="taste-value">{{ preference() }}</dd>
        </div>
      }
      @if (sizes()) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="shirt-outline" aria-hidden="true" />
            Tallas
          </dt>
          <dd class="taste-value">{{ sizes() }}</dd>
        </div>
      }
      @if (t.diet) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="nutrition-outline" aria-hidden="true" />
            Alergias o dieta
          </dt>
          <dd class="taste-value">{{ t.diet }}</dd>
        </div>
      }
      @if (t.stores) {
        <div class="min-w-0">
          <dt class="taste-term">
            <ion-icon name="storefront-outline" aria-hidden="true" />
            Tiendas favoritas
          </dt>
          <dd class="taste-value">{{ t.stores }}</dd>
        </div>
      }
    </dl>
  `,
  // Dos columnas según su propio ancho, no el de la pantalla: en el perfil va al lado de la foto.
  host: { class: '@container block' },
})
export class TastesCard {
  readonly tastes = input.required<Tastes>();
  /** Si son los gustos de quien mira: «Te encanta» en vez de «Le encanta». */
  readonly mine = input(false);

  protected readonly colors = computed(() =>
    this.tastes()
      .colors.map(colorOf)
      .filter((color) => !!color),
  );
  protected readonly sizes = computed(() => sizesLine(this.tastes().sizes));
  protected readonly preference = computed(() => {
    const value = preferenceLabel(this.tastes().prefers!);
    return this.mine() ? value.replace('le da igual', 'te da igual') : value;
  });

  constructor() {
    addIcons({
      banOutline,
      colorPaletteOutline,
      giftOutline,
      heartOutline,
      nutritionOutline,
      pricetagsOutline,
      shirtOutline,
      storefrontOutline,
    });
  }
}
