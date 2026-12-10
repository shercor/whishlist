import { Component, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonSpinner,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  exitOutline,
  eyeOffOutline,
  giftOutline,
  settingsOutline,
  shuffleOutline,
} from 'ionicons/icons';
import { SecretSanta, Wishlist } from '../../core/api/models';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { WishlistsService } from '../../core/api/wishlists.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { Avatar } from '../../shared/avatar';
import { EventChip } from '../../shared/event-chip';
import { budgetLabel } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';
import { SecretSantaSteps } from './secret-santa-steps';

/**
 * Un amigo secreto. Antes del sorteo, cada uno dice si participa y quien administra el grupo lo
 * sortea. Después, cada uno ve a quién le regala, y nada más: a quién le toca a los demás no le
 * llega a nadie, tampoco a quien lo organizó.
 *
 * A quién te tocó empieza tapado, como un regalo cerrado: se abre al tocarlo, y «Ocultar» lo
 * vuelve a tapar. Se mira con gente alrededor (la junta familiar), y así nadie lo lee por encima
 * del hombro. Cada vez que se entra a la pantalla, empieza tapado.
 *
 *   Navidad en familia                      [⚙]
 *   En «Familia Rojas» · [Faltan 15 días] [Hasta $20.000]
 *    (✓)──────(✓)──────(3)
 *   ┌───────────────────────────────┐        ┌───────────────────────────────┐
 *   │      TU AMIGO SECRETO         │  toca  │         LE REGALAS A          │
 *   │            [🎁]               │  ───▶  │            (foto)             │
 *   │  Toca el regalo para abrirlo  │        │         Camila Soto           │
 *   └───────────────────────────────┘        │  [ Ver su lista «Navidad» ]   │
 *                                            └───────────────────────────────┘
 *   TU LISTA PARA TU AMIGO SECRETO
 *   PARTICIPAN · 4
 */
@Component({
  selector: 'app-secret-santa',
  imports: [
    Avatar,
    EventChip,
    PersonRow,
    RouterLink,
    SecretSantaSteps,
    IonButton,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    IonSpinner,
  ],
  templateUrl: './secret-santa.page.html',
})
export class SecretSantaPage implements ViewWillEnter {
  private readonly api = inject(SecretSantasService);
  private readonly wishlistsApi = inject(WishlistsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);

  /** El :id del grupo, para volver a él. */
  readonly id = input.required<string>();
  /** El :santa de la ruta. */
  readonly santa = input.required<string>();

  protected readonly data = signal<SecretSanta | null>(null);
  /** Mis listas, para elegir la que verá quien me regale. */
  protected readonly myLists = signal<Wishlist[]>([]);

  protected readonly drawn = computed(() => this.data()?.status === 'sorteado');
  protected readonly me = computed(() => this.data()?.me ?? null);
  protected readonly participates = computed(() => this.me()?.status === 'aceptado');
  protected readonly participants = computed(
    () => this.data()?.participants?.filter((p) => p.status === 'aceptado') ?? [],
  );
  protected readonly unanswered = computed(
    () => this.data()?.participants?.filter((p) => p.status === 'pendiente') ?? [],
  );
  protected readonly canDraw = computed(() => this.participants().length >= 3);

  /** Si a quién te tocó está a la vista. */
  protected readonly revealed = signal(false);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly budgetLabel = budgetLabel;

  constructor() {
    addIcons({
      checkmarkCircleOutline,
      exitOutline,
      eyeOffOutline,
      giftOutline,
      settingsOutline,
      shuffleOutline,
    });
  }

  ionViewWillEnter(): void {
    this.revealed.set(false);
    void this.load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  protected isMe(username: string): boolean {
    return username === this.auth.user()?.username;
  }

  protected join(): Promise<void> {
    return this.run(async () => {
      await this.api.join(this.santaId());
      await this.notify.toast('Participas. Te avisamos cuando se sortee.');
    });
  }

  protected async leave(): Promise<void> {
    const drawn = this.drawn();
    const answered = this.participates();
    if (answered) {
      const confirmed = await this.notify.confirm(
        drawn ? '¿Salir del amigo secreto?' : '¿Ya no participas?',
        drawn
          ? 'Quien te sacó pasa a regalarle a la persona que te tocó a ti. No se puede deshacer.'
          : 'Puedes volver a sumarte hasta que se sortee.',
        drawn ? 'Salir' : 'No participo',
      );
      if (!confirmed) {
        return;
      }
    }
    await this.run(() => this.api.leave(this.santaId()));
  }

  /** Se guarda al elegirla. */
  protected chooseList(event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value;
    return this.run(async () => {
      await this.api.chooseWishlist(this.santaId(), value === '' ? null : Number(value));
      await this.notify.toast(
        value === '' ? 'Verá tus listas públicas.' : 'Listo. Quien te saque verá esa lista.',
      );
    });
  }

  protected async draw(): Promise<void> {
    const left = this.unanswered().length;
    const out =
      left === 0
        ? ''
        : left === 1
          ? ' Quien no respondió queda fuera.'
          : ` Los ${left} que no respondieron quedan fuera.`;
    const confirmed = await this.notify.confirm(
      '¿Sortear ahora?',
      `Participan ${this.participants().length}.${out} Después ya no se puede sumar nadie.`,
      'Sortear',
    );
    if (confirmed) {
      await this.run(async () => {
        await this.api.draw(this.santaId());
        await this.notify.toast('Listo. Cada uno ya puede ver a quién le regala.');
      });
    }
  }

  private santaId(): number {
    return Number(this.santa());
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      await Promise.all([this.load(), this.auth.refresh()]);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    this.error.set(null);
    try {
      const [santa, lists] = await Promise.all([
        this.api.show(this.santaId()),
        this.wishlistsApi.all(),
      ]);
      this.data.set(santa);
      this.myLists.set(lists);
    } catch (error) {
      const gone = error instanceof HttpErrorResponse && [403, 404].includes(error.status);
      if (gone) {
        this.data.set(null);
      }
      this.error.set(
        gone
          ? 'Este amigo secreto ya no existe, o no eres parte de su grupo.'
          : errorMessage(error, 'No se pudo cargar el amigo secreto.'),
      );
    } finally {
      this.loading.set(false);
    }
  }
}
