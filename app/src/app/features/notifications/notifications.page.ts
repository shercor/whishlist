import { Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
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
import { checkmarkDoneOutline, mailUnreadOutline, notificationsOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth/auth.service';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { NoticesPanel } from './notices-panel';
import { RequestsPanel } from './requests-panel';

type Tab = 'avisos' | 'solicitudes';

/**
 * Notificaciones, en dos pestañas: Avisos (lo que pasó) y Solicitudes (lo que espera tu respuesta).
 * Las dos se cargan al entrar y siguen ahí aunque se vea una sola: cambiar de pestaña solo esconde
 * una y muestra la otra, sin cargar nada.
 */
@Component({
  selector: 'app-notifications',
  imports: [
    NoticesPanel,
    RequestsPanel,
    Segmented,
    IonButton,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
  ],
  template: `
    <ion-content class="gift-background">
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <main class="mx-auto w-full max-w-3xl px-4 py-5 md:px-6 md:py-8">
        <!-- Con el alto del botón aunque no esté: si no, las pestañas saltan al cambiar. -->
        <div class="enter-up mb-4 flex min-h-10 items-center justify-between gap-4">
          <h1 class="m-0 text-2xl font-semibold tracking-tight md:text-3xl">Notificaciones</h1>
          <!-- Secundaria: en el teléfono, solo el ícono. -->
          @if (tab() === 'avisos' && notices.hasUnread()) {
            <ion-button
              fill="outline"
              class="pressable compact-mobile m-0 shrink-0"
              aria-label="Marcar todo leído"
              (click)="notices.readAll()"
            >
              <ion-icon slot="start" name="checkmark-done-outline" aria-hidden="true" />
              <span class="button-label">Marcar todo leído</span>
            </ion-button>
          }
        </div>

        <app-segmented
          class="enter-up mb-3"
          style="--i: 1"
          label="Notificaciones"
          [options]="tabs()"
          [(selected)]="tab"
        />

        <div [hidden]="tab() !== 'avisos'">
          <app-notices-panel #notices (showRequests)="tab.set('solicitudes')" />
        </div>
        <div [hidden]="tab() !== 'solicitudes'">
          <app-requests-panel />
        </div>
      </main>
    </ion-content>
  `,
})
export class NotificationsPage implements ViewWillEnter {
  private readonly auth = inject(AuthService);
  private readonly noticesPanel = viewChild.required(NoticesPanel);
  private readonly requestsPanel = viewChild.required(RequestsPanel);

  /** ?ver=solicitudes abre esa pestaña (la dirección vieja /solicitudes); si no, Avisos. */
  readonly ver = input<string>();
  protected readonly tab = linkedSignal<Tab>(() =>
    this.ver() === 'solicitudes' ? 'solicitudes' : 'avisos',
  );

  protected readonly tabs = computed<SegmentedOption<Tab>[]>(() => [
    {
      id: 'avisos',
      title: 'Avisos',
      icon: 'notifications-outline',
      count: this.auth.counts().unread_notifications,
    },
    {
      id: 'solicitudes',
      title: 'Solicitudes',
      icon: 'mail-unread-outline',
      count: this.auth.counts().pending_requests,
    },
  ]);

  constructor() {
    addIcons({ checkmarkDoneOutline, mailUnreadOutline, notificationsOutline });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  private async load(): Promise<void> {
    await Promise.all([this.noticesPanel().load(), this.requestsPanel().load()]);
  }
}
