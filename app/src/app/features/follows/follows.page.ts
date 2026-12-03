import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  compassOutline,
  peopleOutline,
  personRemoveOutline,
  searchOutline,
  shareSocialOutline,
} from 'ionicons/icons';
import { Follow, FollowLists, FollowStatus, User } from '../../core/api/models';
import { FollowsService } from '../../core/api/follows.service';
import { PeopleService } from '../../core/api/people.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { followRequestDetail } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';
import { RequestItem } from '../../shared/request-item';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { PeopleSearch } from '../people/people-search';

type Tab = 'sigues' | 'te-siguen';

/**
 * Amigos (antes Gente): buscar a alguien, quién me sigue y a quién sigo. Solo un seguidor puede recibir una lista
 * privada mía. El buscador era una sección aparte (Personas); vive aquí para que las secciones
 * quepan en la barra inferior del teléfono. A quién sigo y quién me sigue van en dos pestañas.
 */
@Component({
  selector: 'app-follows',
  imports: [
    RouterLink,
    PeopleSearch,
    PersonRow,
    RequestItem,
    Segmented,
    IonButton,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
  ],
  templateUrl: './follows.page.html',
})
export class FollowsPage implements ViewWillEnter {
  private readonly follows = inject(FollowsService);
  private readonly people = inject(PeopleService);
  protected readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);

  protected readonly lists = signal<FollowLists | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Hay una búsqueda en curso: se esconden tus listas de amigos. */
  protected readonly searching = signal(false);
  private readonly search = viewChild.required(PeopleSearch);

  /** ?ver=te-siguen abre esa pestaña (el aviso de un seguidor nuevo); si no, «Sigues a». */
  readonly ver = input<string>();
  protected readonly tab = linkedSignal<Tab>(() =>
    this.ver() === 'te-siguen' ? 'te-siguen' : 'sigues',
  );
  protected readonly tabs = computed<SegmentedOption<Tab>[]>(() => [
    { id: 'sigues', title: `Sigues a · ${this.lists()?.following.length ?? 0}` },
    { id: 'te-siguen', title: `Te siguen · ${this.lists()?.followers.length ?? 0}` },
  ]);

  /** Cómo sigo a cada persona, para que el buscador muestre «Lo sigues» en vez de «Seguir». */
  protected readonly statuses = computed(() => {
    const statuses: Record<string, FollowStatus> = {};
    const lists = this.lists();
    for (const follow of lists?.following ?? []) {
      if (follow.followed) {
        statuses[follow.followed.username] = 'aceptado';
      }
    }
    for (const follow of lists?.my_pending ?? []) {
      if (follow.followed) {
        statuses[follow.followed.username] = 'pendiente';
      }
    }
    return statuses;
  });

  protected readonly followDetail = followRequestDetail;

  constructor() {
    addIcons({
      compassOutline,
      peopleOutline,
      personRemoveOutline,
      searchOutline,
      shareSocialOutline,
    });
  }

  /** El botón del vacío de «Sigues a»: lleva al buscador, listo para escribir. */
  protected findFriends(): void {
    this.search().focus();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  /**
   * El enlace a mi perfil, para pasárselo a alguien. En el teléfono abre el menú de compartir del
   * sistema (WhatsApp, correo...); donde no lo hay, como en el computador, lo copia.
   */
  protected async shareProfile(): Promise<void> {
    const user = this.auth.user();
    if (!user) {
      return;
    }
    const url = new URL(`/u/${user.username}`, location.origin).href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${user.display_name} en wishlist`, url });
        return;
      } catch (error) {
        // Cerrar el menú sin elegir nada no es un error; cualquier otra cosa, se copia.
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      await this.notify.toast('Enlace a tu perfil copiado.');
    } catch {
      await this.notify.toast('No se pudo copiar el enlace.');
    }
  }

  /** Limita el escalonado de la entrada, para que una lista larga no tarde en aparecer. */
  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  protected answer(follow: Follow, decision: 'aceptar' | 'rechazar'): Promise<void> {
    return this.run(() => this.follows.answer(follow.id, decision));
  }

  protected async remove(follower: User): Promise<void> {
    const confirmed = await this.notify.confirm(
      `¿Quitar a ${follower.handle}?`,
      'Perderá el acceso a tus listas privadas.',
      'Quitar',
    );
    if (confirmed) {
      await this.run(() => this.follows.removeFollower(follower.username));
    }
  }

  protected cancel(followed: User): Promise<void> {
    return this.run(() => this.people.unfollow(followed.username));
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

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      this.lists.set(await this.follows.lists());
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar tus amigos.'));
    } finally {
      this.loading.set(false);
    }
  }
}
