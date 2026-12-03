import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonModal,
  IonSkeletonText,
  IonSpinner,
  IonToggle,
  NavController,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { createOutline, heart, imageOutline, searchOutline } from 'ionicons/icons';
import { CatalogService } from '../../core/api/catalog.service';
import { GiftsService } from '../../core/api/gifts.service';
import { Category, Gift, GiftPriority, Page, Product } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { PRIORITIES, priorityOf } from '../../shared/priority';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { ListPicker } from './list-picker';
import { OwnGifts } from './own-gifts';
import { ProductSheet } from './product-sheet';

type Mode = 'propios' | 'catalogo' | 'manual';

/**
 * Agregar un regalo: elegido del catálogo o escrito a mano, y en qué listas va. Si se entra desde una
 * lista, esa viene marcada y además se puede sumar uno que ya tengo, si hay alguno que no esté en ella.
 */
@Component({
  selector: 'app-gift-form',
  imports: [
    ListPicker,
    OwnGifts,
    ProductSheet,
    Segmented,
    IonButton,
    IonContent,
    IonIcon,
    IonModal,
    IonSkeletonText,
    IonSpinner,
    IonToggle,
  ],
  templateUrl: './gift-form.page.html',
})
export class GiftFormPage implements ViewWillEnter {
  private readonly catalog = inject(CatalogService);
  private readonly gifts = inject(GiftsService);
  private readonly wishlists = inject(WishlistsService);
  private readonly nav = inject(NavController);
  private readonly notify = inject(Notify);

  /** El :id de la lista desde la que se entró, de la ruta. Sin él, se entró desde Mis regalos. */
  readonly id = input<string>();
  protected readonly wishlistId = computed(() => (this.id() ? Number(this.id()) : null));
  protected readonly wishlistName = signal('');
  /** En qué listas va: la de origen, marcada. Vale para el catálogo y para lo escrito a mano. */
  protected readonly wishlistIds = linkedSignal(() => {
    const id = this.wishlistId();
    return id === null ? [] : [id];
  });

  /** Los míos que no están en la lista. Hasta saber si hay, no se muestran las pestañas. */
  protected readonly own = signal<{ wishlistId: number; page: Page<Gift> } | null>(null);
  protected readonly ready = signal(false);
  protected readonly mode = signal<Mode>('catalogo');
  protected readonly modes = computed<SegmentedOption<Mode>[]>(() =>
    this.own()
      ? // Con tres no caben los íconos en el teléfono.
        [
          { id: 'propios', title: 'Mis regalos' },
          { id: 'catalogo', title: 'Catálogo' },
          { id: 'manual', title: 'Escribirlo' },
        ]
      : [
          { id: 'catalogo', title: 'Del catálogo', icon: 'search-outline' },
          { id: 'manual', title: 'Escribirlo yo', icon: 'create-outline' },
        ],
  );

  // --- Catálogo ---------------------------------------------------------------
  protected readonly query = signal('');
  protected readonly results = signal<Product[]>([]);
  protected readonly searching = signal(true);
  protected readonly searchError = signal<string | null>(null);
  protected readonly selected = signal<Product | null>(null);
  protected readonly modalOpen = signal(false);
  /** En el teléfono el modal es una hoja que sube desde abajo. 48rem = md de Tailwind. */
  protected readonly sheet =
    typeof matchMedia === 'function' && matchMedia('(max-width: 47.99rem)').matches;
  private searchTimer?: ReturnType<typeof setTimeout>;
  /** Cada búsqueda lleva un número: si llega tarde la respuesta de una anterior, se descarta. */
  private request = 0;

  // --- Escrito a mano ---------------------------------------------------------
  protected readonly categories = signal<Category[]>([]);
  protected readonly name = signal('');
  protected readonly categoryId = signal<number | null>(null);
  protected readonly description = signal('');
  protected readonly url = signal('');
  protected readonly price = signal('');
  protected readonly image = signal<File | null>(null);
  /** La foto elegida, para verla antes de guardar. Se libera al cambiarla o al salir. */
  protected readonly imagePreview = signal<string | null>(null);
  protected readonly shareWithCatalog = signal(false);
  protected readonly notes = signal('');
  protected readonly priority = signal<GiftPriority>('media');
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly canSave = computed(
    () => this.name().trim() !== '' && this.categoryId() !== null && !this.saving(),
  );

  protected readonly priorities = PRIORITIES;
  protected readonly chosenPriority = computed(() => priorityOf(this.priority()));
  protected readonly skeletonRows = ['55%', '40%', '62%', '48%'];

  constructor() {
    addIcons({ createOutline, heart, imageOutline, searchOutline });
    inject(DestroyRef).onDestroy(() => this.setImage(null));
  }

  ionViewWillEnter(): void {
    void this.loadOwn();
    this.catalog
      .categories()
      .then((categories) => this.categories.set(categories))
      .catch(() => undefined);
    void this.search();
  }

  private async loadOwn(): Promise<void> {
    const id = this.wishlistId();
    if (id !== null) {
      this.wishlists
        .show(id)
        .then((wishlist) => this.wishlistName.set(wishlist.name))
        .catch(() => undefined);
      try {
        const page = await this.gifts.mine(1, id);
        if (page.data.length > 0) {
          this.own.set({ wishlistId: id, page });
          this.mode.set('propios');
        }
      } catch {
        // Sin esa pestaña igual se puede agregar uno nuevo.
      }
    }
    this.ready.set(true);
  }

  /** Busca al dejar de escribir, no con cada letra. */
  protected typed(value: string): void {
    this.query.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.search(), 300);
  }

  protected choose(product: Product): void {
    this.selected.set(product);
    this.modalOpen.set(true);
  }

  protected onProductChanged(product: Product): void {
    this.selected.set(product);
    this.results.update((list) => list.map((one) => (one.id === product.id ? product : one)));
  }

  protected async onAdded(): Promise<void> {
    this.modalOpen.set(false);
    await this.done();
  }

  protected pickCategory(event: Event): void {
    const value = this.valueOf(event);
    this.categoryId.set(value ? Number(value) : null);
  }

  protected pickImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.setImage(input.files?.[0] ?? null);
    // Vacío: si se quita y se vuelve a elegir la misma foto, igual avisa el cambio.
    input.value = '';
  }

  protected setImage(file: File | null): void {
    const previous = this.imagePreview();
    if (previous) {
      URL.revokeObjectURL(previous);
    }
    this.image.set(file);
    this.imagePreview.set(file ? URL.createObjectURL(file) : null);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSave()) {
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);
    try {
      await this.gifts.create({
        wishlist_ids: this.wishlistIds(),
        name: this.name().trim(),
        category_id: this.categoryId() ?? undefined,
        description: this.description().trim() || null,
        url: this.url().trim() || null,
        reference_price: this.price() ? Number(this.price()) : null,
        image: this.image(),
        share_with_catalog: this.shareWithCatalog(),
        notes: this.notes().trim() || null,
        priority: this.priority(),
      });
      await this.done();
    } catch (error) {
      this.saveError.set(errorMessage(error, 'No se pudo agregar el regalo. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private async search(): Promise<void> {
    const request = ++this.request;
    this.searching.set(true);
    this.searchError.set(null);
    try {
      const page = await this.catalog.search(this.query());
      if (request === this.request) {
        this.results.set(page.data);
      }
    } catch (error) {
      if (request === this.request) {
        this.searchError.set(errorMessage(error, 'No se pudo buscar en el catálogo.'));
      }
    } finally {
      if (request === this.request) {
        this.searching.set(false);
      }
    }
  }

  private async done(): Promise<void> {
    await this.notify.toast('Regalo agregado.');
    await this.back();
  }

  /** A la lista desde la que se entró, o a Mis regalos. */
  protected async back(): Promise<void> {
    const id = this.id();
    await this.nav.navigateBack(id ? ['/listas', id] : '/regalos');
  }
}
