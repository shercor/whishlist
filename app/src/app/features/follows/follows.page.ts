import {
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  RefresherCustomEvent,
  ViewDidEnter,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  compassOutline,
  peopleOutline,
  personRemoveOutline,
  searchOutline,
  shareSocialOutline,
} from 'ionicons/icons';
import {
  Follow,
  FollowLists,
  FollowStatus,
  GroupInvitation,
  GroupLists,
  SecretSanta,
  User,
} from '../../core/api/models';
import { FollowsService } from '../../core/api/follows.service';
import { GroupsService } from '../../core/api/groups.service';
import { SecretSantasService } from '../../core/api/secret-santas.service';
import { PeopleService } from '../../core/api/people.service';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/http/api-error';
import { AddButton } from '../../shared/add-button';
import { followRequestDetail } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';
import { RequestItem } from '../../shared/request-item';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { ShareLink } from '../../shared/share-link';
import { GroupsPanel } from '../groups/groups-panel';
import { PeopleSearch } from '../people/people-search';

type Tab = 'sigues' | 'te-siguen' | 'grupos';

/**
 * Amigos (antes Gente), en tres pestañas: a quién sigo, quién me sigue y mis grupos. Solo un seguidor
 * puede recibir una lista privada mía; un grupo abre las públicas de todos sus integrantes. Buscar a alguien era una sección aparte (Personas); es un botón de esta
 * pantalla, para que las secciones quepan en la barra inferior del teléfono.
 */
@Component({
  selector: 'app-follows',
  imports: [
    RouterLink,
    AddButton,
    GroupsPanel,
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
export class FollowsPage implements ViewWillEnter, ViewDidEnter {
  private readonly follows = inject(FollowsService);
  private readonly groups = inject(GroupsService);
  private readonly santasApi = inject(SecretSantasService);
  private readonly people = inject(PeopleService);
  private readonly shareLink = inject(ShareLink);
  protected readonly auth = inject(AuthService);
  private readonly notify = inject(Notify);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly lists = signal<FollowLists | null>(null);
  protected readonly groupLists = signal<GroupLists>({ groups: [], invitations: [] });
  /** Para el chip «Amigo secreto» de cada grupo. Si no cargan, los grupos salen sin chip. */
  protected readonly santas = signal<SecretSanta[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  /**
   * ?ver=te-siguen abre esa pestaña (el aviso de un seguidor nuevo), ?ver=grupos, la de grupos, y
   * ?ver=buscar, la búsqueda (el vacío de Descubrir); si no, «Sigues a».
   */
  readonly ver = input<string>();
  /** Buscando a alguien: la búsqueda toma el lugar de tus amigos. */
  protected readonly searching = linkedSignal(() => this.ver() === 'buscar');
  private readonly search = viewChild(PeopleSearch);
  protected readonly tab = linkedSignal<Tab>(() => {
    const ver = this.ver();
    return ver === 'te-siguen' || ver === 'grupos' ? ver : 'sigues';
  });
  protected readonly tabs = computed<SegmentedOption<Tab>[]>(() => [
    { id: 'sigues', title: `Sigues a · ${this.lists()?.following.length ?? 0}` },
    { id: 'te-siguen', title: `Te siguen · ${this.lists()?.followers.length ?? 0}` },
    {
      id: 'grupos',
      title: `Grupos · ${this.groupLists().groups.length}`,
      count: this.groupLists().invitations.length,
    },
  ]);

  /** «Buscar amigos», abajo o junto al título. Sin seguir a nadie, está en el medio de la pantalla. */
  protected readonly canSearch = computed(() => {
    const lists = this.lists();
    return (
      !this.searching() &&
      !!lists &&
      (this.tab() === 'te-siguen' || (this.tab() === 'sigues' && lists.following.length > 0))
    );
  });

  /** En Grupos, lo que se agrega es un grupo. Sin ninguno, está en el medio de la pantalla. */
  protected readonly canCreateGroup = computed(
    () => !this.searching() && this.tab() === 'grupos' && this.groupLists().groups.length > 0,
  );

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
      addOutline,
      compassOutline,
      peopleOutline,
      personRemoveOutline,
      searchOutline,
      shareSocialOutline,
    });
  }

  /**
   * El campo se enfoca en el mismo toque, con la búsqueda ya dibujada: el iPhone solo abre el teclado
   * si el foco llega dentro del toque, no un momento después.
   */
  protected openSearch(): void {
    this.searching.set(true);
    this.changes.detectChanges();
    this.search()?.focus();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  /** Con ?ver=buscar se llega escribiendo. Al volver de un perfil, la búsqueda queda como estaba. */
  ionViewDidEnter(): void {
    this.search()?.focus();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    await event.target.complete();
  }

  /** El enlace a mi perfil, para pasárselo a alguien. */
  protected async shareProfile(): Promise<void> {
    const user = this.auth.user();
    if (user) {
      await this.shareLink.share(
        `${user.display_name} en wishlist`,
        new URL(`/u/${user.username}`, location.origin).href,
        'Enlace a tu perfil copiado.',
      );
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

  protected join({ group }: GroupInvitation): Promise<void> {
    return this.run(async () => {
      await this.groups.accept(group.id);
      await this.notify.toast(`Ya eres parte de «${group.name}».`);
    });
  }

  protected declineGroup({ group }: GroupInvitation): Promise<void> {
    return this.run(() => this.groups.leave(group.id));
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
      const [lists, groups, santas] = await Promise.all([
        this.follows.lists(),
        this.groups.lists(),
        this.santasApi.mine().catch(() => []),
      ]);
      this.lists.set(lists);
      this.groupLists.set(groups);
      this.santas.set(santas);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron cargar tus amigos.'));
    } finally {
      this.loading.set(false);
    }
  }
}
