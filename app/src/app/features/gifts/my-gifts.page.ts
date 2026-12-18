import { Component, computed, input, linkedSignal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline } from 'ionicons/icons';
import { AddButton } from '../../shared/add-button';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { WishlistsPanel } from '../wishlists/wishlists-panel';
import { GiftsPanel } from './gifts-panel';

type Tab = 'regalos' | 'listas';

/**
 * Mis deseos (antes Mis deseos), en dos pestañas: Deseos (todo lo que quiero) y Listas (cómo lo reparto para que otros
 * lo vean). Las dos se cargan al entrar y siguen ahí aunque se vea una sola, como en Notificaciones.
 */
@Component({
  selector: 'app-my-gifts',
  imports: [
    AddButton,
    GiftsPanel,
    WishlistsPanel,
    RouterLink,
    Segmented,
    IonButton,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
  ],
  template: `
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <main class="@container mx-auto w-full max-w-5xl px-4 py-5 md:px-6 md:py-8">
        <div class="enter-up mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 class="mt-0 mb-1 text-2xl font-semibold tracking-tight md:text-3xl">Mis deseos</h1>
            <p class="m-0 text-sm text-neutral-500 dark:text-neutral-400">
              Lo que pides. Quién te lo regala es sorpresa.
            </p>
          </div>
          <!-- En el teléfono es el «+» de abajo. Con la pestaña vacía, está en el medio de la pantalla. -->
          @if (action(); as action) {
            <ion-button class="pressable m-0 shrink-0 max-md:hidden" [routerLink]="action.url">
              <ion-icon slot="start" name="add-outline" aria-hidden="true" />
              {{ action.title }}
            </ion-button>
          }
        </div>

        <app-segmented
          class="enter-up mb-4"
          style="--i: 1"
          label="Mis deseos"
          [options]="tabs()"
          [(selected)]="tab"
        />

        <div [hidden]="tab() !== 'regalos'">
          <app-gifts-panel (listsChanged)="wishlists().load()" />
        </div>
        <div [hidden]="tab() !== 'listas'">
          <app-wishlists-panel />
        </div>
      </main>

      @if (action(); as action) {
        <app-add-button slot="fixed" [label]="action.title" [link]="action.url" />
      }
    </ion-content>
  `,
})
export class MyGiftsPage implements ViewWillEnter {
  private readonly gifts = viewChild.required(GiftsPanel);
  protected readonly wishlists = viewChild.required(WishlistsPanel);

  /** ?ver=listas abre esa pestaña (la dirección vieja /listas); si no, Regalos. */
  readonly ver = input<string>();
  protected readonly tab = linkedSignal<Tab>(() =>
    this.ver() === 'listas' ? 'listas' : 'regalos',
  );

  protected readonly tabs = computed<SegmentedOption<Tab>[]>(() => [
    { id: 'regalos', title: withCount('Deseos', this.gifts().total()) },
    { id: 'listas', title: withCount('Listas', this.wishlists().total()) },
  ]);

  protected readonly action = computed(() => {
    if (this.tab() === 'regalos') {
      return this.gifts().total() ? { title: 'Agregar regalo', url: '/deseos/nuevo' } : null;
    }
    return this.wishlists().total() ? { title: 'Nueva lista', url: '/listas/nueva' } : null;
  });

  constructor() {
    addIcons({ addOutline });
  }

  /** Al volver de agregar un regalo o de una lista, se ve el cambio. */
  ionViewWillEnter(): void {
    void this.load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  private async load(): Promise<void> {
    await Promise.all([this.gifts().load(), this.wishlists().load()]);
  }
}

/** «Deseos · 26»; sin el número mientras no se sabe. */
function withCount(title: string, total: number | null): string {
  return total === null ? title : `${title} · ${total}`;
}
