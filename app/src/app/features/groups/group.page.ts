import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonContent,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  NavController,
  RefresherCustomEvent,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  exitOutline,
  giftOutline,
  peopleOutline,
  personAddOutline,
  personRemoveOutline,
  settingsOutline,
} from 'ionicons/icons';
import { Group, GroupMember, Page, SecretSanta, Wishlist } from '../../core/api/models';
import { GroupsService } from '../../core/api/groups.service';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { WishlistsService } from '../../core/api/wishlists.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { memberCount } from '../../shared/format';
import { MY_GROUPS_PATH } from '../../shared/navigation';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { WishlistCard } from '../../shared/wishlist-card';
import { SecretSantasPanel } from '../secret-santa/secret-santas-panel';

type Tab = 'listas' | 'integrantes' | 'amigo-secreto';

/**
 * Un grupo, en tres pestañas: las listas públicas de los demás, que es a lo que se entra, quiénes
 * son y sus amigos secretos. Quien administra además invita, saca gente, organiza amigos secretos
 * y llega a la configuración.
 */
@Component({
  selector: 'app-group',
  imports: [
    RouterLink,
    PersonRow,
    SecretSantasPanel,
    Segmented,
    WishlistCard,
    IonButton,
    IonContent,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
  ],
  templateUrl: './group.page.html',
})
export class GroupPage implements ViewWillEnter {
  private readonly api = inject(GroupsService);
  private readonly wishlistsApi = inject(WishlistsService);
  private readonly santasApi = inject(SecretSantasService);
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly notify = inject(Notify);

  /** El :id de la ruta. */
  readonly id = input.required<string>();
  /** ?ver=amigo-secreto abre esa pestaña (al volver de un amigo secreto); si no, Listas. */
  readonly ver = input<string>();

  protected readonly group = signal<Group | null>(null);
  protected readonly wishlists = signal<Wishlist[]>([]);
  protected readonly santas = signal<SecretSanta[]>([]);
  private readonly wishlistsTotal = signal(0);
  private readonly page = signal(0);
  private readonly lastPage = signal(1);
  protected readonly hasMore = computed(() => this.page() < this.lastPage());

  protected readonly members = computed(() => this.withStatus('aceptado'));
  /** Solo llegan a quien administra. */
  protected readonly invited = computed(() => this.withStatus('pendiente'));
  protected readonly alone = computed(() => this.members().length === 1);
  /** Quien administra solo a otros no puede salir sin nombrar a alguien antes. */
  protected readonly mustNameAdmin = computed(
    () =>
      !!this.group()?.is_admin &&
      !this.alone() &&
      this.members().filter((member) => member.is_admin).length === 1,
  );

  protected readonly tab = linkedSignal<Tab>(() =>
    this.ver() === 'amigo-secreto' ? 'amigo-secreto' : 'listas',
  );
  protected readonly tabs = computed<SegmentedOption<Tab>[]>(() => [
    { id: 'listas', title: `Listas · ${this.wishlistsTotal()}` },
    { id: 'integrantes', title: `Integrantes · ${this.members().length}` },
    {
      id: 'amigo-secreto',
      title: 'Amigo secreto',
      // Los que esperan que diga si participo.
      count: this.santas().filter((s) => s.status === 'abierto' && s.me?.status === 'pendiente')
        .length,
    },
  ]);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly memberCount = memberCount;
  protected readonly skeletonRows = ['55%', '70%'];

  constructor() {
    addIcons({
      exitOutline,
      giftOutline,
      peopleOutline,
      personAddOutline,
      personRemoveOutline,
      settingsOutline,
    });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  protected async loadMore(event: InfiniteScrollCustomEvent): Promise<void> {
    try {
      this.setPage(await this.wishlistsApi.ofGroup(Number(this.id()), this.page() + 1));
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar las listas.'));
    } finally {
      await event.target.complete();
    }
  }

  protected isMe(member: GroupMember): boolean {
    return member.user.username === this.auth.user()?.username;
  }

  /** En una lista larga, la entrada escalonada no la hace tardar. */
  protected staggerIndex(index: number): number {
    return Math.min(index, 10);
  }

  protected async remove({ user }: GroupMember): Promise<void> {
    const confirmed = await this.notify.confirm(
      `¿Sacar a ${user.handle} del grupo?`,
      'Deja de ver las listas del grupo, y el grupo las suyas. El enlace para unirse cambia, para que no vuelva con él.',
      'Sacar',
    );
    if (confirmed) {
      await this.run(() => this.api.removeMember(Number(this.id()), user.username));
    }
  }

  protected cancelInvitation({ user }: GroupMember): Promise<void> {
    return this.run(() => this.api.removeMember(Number(this.id()), user.username));
  }

  protected async leave(): Promise<void> {
    const name = this.group()?.name;
    const confirmed = await this.notify.confirm(
      `¿Salir de «${name}»?`,
      this.alone()
        ? 'Eres la única persona: el grupo se elimina.'
        : 'Dejas de ver sus listas y ellos las tuyas. Si reservaste algo que ya no puedas ver, se suelta.',
      'Salir',
    );
    if (!confirmed) {
      return;
    }
    this.busy.set(true);
    try {
      await this.api.leave(Number(this.id()));
      await this.notify.toast(`Saliste de «${name}».`);
      await this.nav.navigateBack(MY_GROUPS_PATH);
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }

  private withStatus(status: GroupMember['status']): GroupMember[] {
    return this.group()?.members?.filter((member) => member.status === status) ?? [];
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      await this.load();
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    this.error.set(null);
    const id = Number(this.id());
    try {
      const [group, wishlists, santas] = await Promise.all([
        this.api.show(id),
        this.wishlistsApi.ofGroup(id),
        this.santasApi.ofGroup(id),
      ]);
      this.group.set(group);
      this.santas.set(santas);
      this.setPage(wishlists);
    } catch (error) {
      const gone = error instanceof HttpErrorResponse && [403, 404].includes(error.status);
      if (gone) {
        this.group.set(null);
      }
      this.error.set(
        gone
          ? 'Este grupo ya no existe, o no eres parte de él.'
          : errorMessage(error, 'No se pudo cargar el grupo.'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  private setPage({ data, meta }: Page<Wishlist>): void {
    this.wishlists.update((list) => (meta.current_page === 1 ? data : [...list, ...data]));
    this.wishlistsTotal.set(meta.total);
    this.page.set(meta.current_page);
    this.lastPage.set(meta.last_page);
  }
}
