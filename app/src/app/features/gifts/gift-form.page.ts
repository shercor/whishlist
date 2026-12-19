import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonModal,
  IonSkeletonText,
  NavController,
  ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { createOutline, giftOutline, heart, searchOutline } from 'ionicons/icons';
import { CatalogService } from '../../core/api/catalog.service';
import { GiftsService } from '../../core/api/gifts.service';
import { findLink } from '../../core/api/link-preview.service';
import { Category, Gift, Page, Product } from '../../core/api/models';
import { WishlistsService } from '../../core/api/wishlists.service';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { Segmented, SegmentedOption } from '../../shared/segmented';
import { OwnGifts } from './own-gifts';
import { ProductSheet } from './product-sheet';
import { WriteGiftSheet } from './write-gift-sheet';

type Mode = 'propios' | 'catalogo';

/**
 * Agregar un regalo: elegido del catálogo o escrito a mano, y en qué listas va. Si se entra desde una
 * lista, esa viene marcada y además se puede sumar uno que ya tengo, si hay alguno que no esté en ella
 * (la pestaña Mis deseos, junto a la del catálogo).
 *
 * Escribirlo a mano no es una pestaña: es una hoja que se abre encima (write-gift-sheet.ts), como la
 * ficha de un producto, con el botón «Escribirlo yo» (abajo a la derecha en el teléfono, junto al
 * título en escritorio). Pegar un link en el buscador la abre ya completándose.
 */
@Component({
  selector: 'app-gift-form',
  imports: [
    OwnGifts,
    ProductSheet,
    Segmented,
    WriteGiftSheet,
    IonButton,
    IonContent,
    IonIcon,
    IonModal,
    IonSkeletonText,
  ],
  templateUrl: './gift-form.page.html',
})
export class GiftFormPage implements ViewWillEnter {
  private readonly catalog = inject(CatalogService);
  private readonly gifts = inject(GiftsService);
  private readonly wishlists = inject(WishlistsService);
  private readonly nav = inject(NavController);
  private readonly notify = inject(Notify);

  /** El :id de la lista desde la que se entró, de la ruta. Sin él, se entró desde Mis deseos. */
  readonly id = input<string>();
  protected readonly wishlistId = computed(() => (this.id() ? Number(this.id()) : null));
  protected readonly wishlistName = signal('');
  /** En qué listas va: la de origen, marcada. Vale para el catálogo y para lo escrito a mano. */
  protected readonly wishlistIds = linkedSignal(() => {
    const id = this.wishlistId();
    return id === null ? [] : [id];
  });
  /**
   * Desde Mis deseos, en todas mis listas; desde una lista, solo en ella: si no, agregar a «Navidad»
   * lo pondría también en las demás sin pedirlo.
   */
  protected readonly allLists = linkedSignal(() => this.wishlistId() === null);

  /** Los míos que no están en la lista. Solo si hay, hay pestañas: Mis deseos y el catálogo. */
  protected readonly own = signal<{ wishlistId: number; page: Page<Gift> } | null>(null);
  protected readonly ready = signal(false);
  protected readonly mode = signal<Mode>('catalogo');
  protected readonly modes: SegmentedOption<Mode>[] = [
    { id: 'propios', title: 'Mis deseos', icon: 'gift-outline' },
    { id: 'catalogo', title: 'Del catálogo', icon: 'search-outline' },
  ];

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
  protected readonly writing = signal(false);
  /** El link pegado en el buscador, para que la hoja lo lea al abrirse. */
  protected readonly writerLink = signal<string | null>(null);
  private readonly writer = viewChild(WriteGiftSheet);
  private readonly writerModal = viewChild<IonModal>('writerModal');
  /** Cerrar la hoja con algo escrito pregunta antes (también al deslizarla hacia abajo). */
  protected readonly canCloseWriter = (): Promise<boolean> =>
    this.writer()?.canLeave() ?? Promise.resolve(true);

  protected readonly skeletonRows = ['55%', '40%', '62%', '48%'];

  constructor() {
    addIcons({ createOutline, giftOutline, heart, searchOutline });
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

  protected openWriter(link: string | null = null): void {
    this.writerLink.set(link);
    this.writing.set(true);
  }

  /** Un link pegado en el buscador no se busca en el catálogo: se escribe a partir de él. */
  protected pastedInSearch(event: ClipboardEvent): void {
    const link = findLink(event.clipboardData?.getData('text') ?? '');
    if (link) {
      event.preventDefault();
      this.openWriter(link);
    }
  }

  /** Cerrar pasa por canCloseWriter, que pregunta si hay algo escrito. */
  protected async closeWriter(): Promise<void> {
    await this.writerModal()?.dismiss();
  }

  protected async onWritten(): Promise<void> {
    await this.writerModal()?.dismiss();
    await this.done();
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

  /** A la lista desde la que se entró, o a Mis deseos. */
  protected async back(): Promise<void> {
    const id = this.id();
    await this.nav.navigateBack(id ? ['/listas', id] : '/deseos');
  }
}
