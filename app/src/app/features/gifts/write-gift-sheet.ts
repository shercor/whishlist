import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { IonButton, IonIcon, IonSkeletonText, IonSpinner, IonToggle } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  cameraOutline,
  checkmarkCircleOutline,
  closeOutline,
  imageOutline,
  informationCircleOutline,
  sparklesOutline,
  trashOutline,
} from 'ionicons/icons';
import { GiftsService } from '../../core/api/gifts.service';
import { LinkPreviewService, findLink } from '../../core/api/link-preview.service';
import { Category, GiftPriority, LinkPreview } from '../../core/api/models';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { PRIORITIES, priorityOf } from '../../shared/priority';
import { ListPicker, confirmWithoutList } from './list-picker';

/**
 * Cómo terminó la lectura del link: completó algo, no pudo leer la página, o falló. `photoHint`: no
 * llegó foto, así que se dice cómo ponerla a mano (mientras siga faltando).
 */
interface LinkStatus {
  kind: 'ok' | 'partial' | 'error';
  text: string;
  photoHint?: boolean;
}

/** El link de una foto (termina en .jpg, .webp...), no el de la página de un producto. */
const PHOTO_URL = /^https?:\/\/\S+\.(?:jpe?g|png|webp|avif|gif)(?:[?#]\S*)?$/i;

/**
 * La foto que trae lo pegado o lo soltado: el archivo de una imagen («Copiar imagen» en la tienda, o
 * una foto arrastrada desde el computador) o, si no, su dirección: la de la etiqueta <img> que trae
 * una foto arrastrada desde otra pestaña, o un link que es de una foto. Con `onlyFiles`, solo el
 * archivo: al pegar en el nombre o la descripción, un texto con una foto dentro es texto.
 */
export function photoIn(data: DataTransfer | null, onlyFiles = false): File | string | null {
  if (!data) {
    return null;
  }
  const files = [
    ...Array.from(data.files ?? []),
    ...Array.from(data.items ?? [])
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile()),
  ];
  const file = files.find((candidate) => candidate?.type.startsWith('image/'));
  if (file) {
    return file;
  }
  if (onlyFiles) {
    return null;
  }
  const source = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(data.getData('text/html'));
  if (source) {
    return source[1].replaceAll('&amp;', '&');
  }
  const text = (data.getData('text/uri-list') || data.getData('text/plain'))
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#'));
  return text && PHOTO_URL.test(text) ? text : null;
}

/**
 * Escribirlo yo: un regalo que no está en el catálogo, en una hoja sobre Agregar un regalo (como la
 * ficha de un producto del catálogo), y no en una pestaña: así no se pierde de vista dónde se
 * estaba. Pegar el link de la tienda completa el nombre, la foto y el precio.
 *
 * La pantalla guarda en qué listas va (`wishlistIds`, `allLists`), que son las mismas para el
 * catálogo y para esto, y pregunta `canLeave()` antes de cerrarla: lo escrito no se pierde de un
 * toque.
 */
@Component({
  selector: 'app-write-gift-sheet',
  imports: [ListPicker, IonButton, IonIcon, IonSkeletonText, IonSpinner, IonToggle],
  templateUrl: './write-gift-sheet.html',
  // La hoja existe solo mientras está abierta: una foto pegada en cualquier parte de ella es la del regalo.
  host: { '(document:paste)': 'pastedPhoto($event)' },
})
export class WriteGiftSheet implements OnInit {
  private readonly gifts = inject(GiftsService);
  private readonly linkPreview = inject(LinkPreviewService);
  private readonly notify = inject(Notify);

  readonly categories = input.required<Category[]>();
  /** Un link pegado en el buscador de la pantalla: se lee al abrir. */
  readonly link = input<string | null>(null);
  readonly wishlistIds = model.required<number[]>();
  readonly allLists = model.required<boolean>();
  readonly added = output<void>();
  readonly closed = output<void>();

  protected readonly name = signal('');
  protected readonly categoryId = signal<number | null>(null);
  protected readonly description = signal('');
  protected readonly url = signal('');
  protected readonly price = signal('');
  protected readonly image = signal<File | null>(null);
  /** La foto elegida, para verla antes de guardar. Se libera al cambiarla o al cerrar. */
  protected readonly imagePreview = signal<string | null>(null);
  /** La foto de la tienda, enlazada. Una subida le gana. */
  protected readonly storeImage = signal<string | null>(null);
  /** Lo que se ve en el campo de la foto: la subida o, si no hay, la de la tienda. */
  protected readonly shownImage = computed(() => this.imagePreview() ?? this.storeImage());
  protected readonly shareWithCatalog = signal(false);
  protected readonly notes = signal('');
  protected readonly priority = signal<GiftPriority>('media');
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  /** Ya se guardó: cerrar no pregunta nada. */
  private saved = false;

  /** Se está arrastrando algo sobre la hoja: el recuadro de la foto se enciende. */
  protected readonly dropping = signal(false);

  protected readonly reading = signal(false);
  protected readonly linkStatus = signal<LinkStatus | null>(null);
  /** Esmeralda si se completó algo (ya está hecho), rojo si falló y gris lo demás. */
  protected readonly statusTone = computed(() => {
    const kind = this.reading() ? null : this.linkStatus()?.kind;
    return kind === 'ok'
      ? 'text-emerald-700 dark:text-emerald-300'
      : kind === 'error'
        ? 'text-red-600 dark:text-red-400'
        : 'hint';
  });
  /** Lo último que se completó solo: eso se puede volver a pisar; lo que escribió la persona, no. */
  private filled = { name: '', price: '' };
  /** Si se pega otro link antes de que llegue la respuesta del anterior, esa se descarta. */
  private linkRequest = 0;

  protected readonly canSave = computed(
    () => this.name().trim() !== '' && this.categoryId() !== null && !this.saving(),
  );
  /** Si hay algo que se perdería al cerrar. */
  private readonly dirty = computed(
    () =>
      [this.name(), this.url(), this.description(), this.notes(), this.price()].some(
        (value) => value.trim() !== '',
      ) ||
      this.image() !== null ||
      this.storeImage() !== null,
  );

  protected readonly priorities = PRIORITIES;
  protected readonly chosenPriority = computed(() => priorityOf(this.priority()));

  constructor() {
    addIcons({
      alertCircleOutline,
      cameraOutline,
      checkmarkCircleOutline,
      closeOutline,
      imageOutline,
      informationCircleOutline,
      sparklesOutline,
      trashOutline,
    });
    inject(DestroyRef).onDestroy(() => this.setImage(null));
  }

  ngOnInit(): void {
    const link = this.link();
    if (link) {
      this.url.set(link);
      void this.complete();
    }
  }

  /** Antes de cerrar: si hay algo escrito, pregunta si se descarta. */
  async canLeave(): Promise<boolean> {
    if (this.saved || !this.dirty()) {
      return true;
    }
    return this.notify.confirm(
      '¿Descartar este regalo?',
      'Se pierde lo que escribiste.',
      'Descartar',
    );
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

  private setImage(file: File | null): void {
    const previous = this.imagePreview();
    if (previous) {
      URL.revokeObjectURL(previous);
    }
    this.image.set(file);
    this.imagePreview.set(file ? URL.createObjectURL(file) : null);
  }

  /** Quitar la foto quita también la de la tienda: si no, volvería a aparecer. */
  protected removeImage(): void {
    this.setImage(null);
    this.storeImage.set(null);
  }

  /**
   * Una foto pegada en la hoja (Ctrl+V, o pegar en el teléfono): la de la tienda copiada con «Copiar
   * imagen», o el link de una foto. Sirve con las tiendas que no dejan leer su página, como adidas o
   * MercadoLibre: la foto se ve en tu navegador aunque no se pueda leer desde el servidor. En el
   * nombre o la descripción, solo una imagen de verdad: el texto se pega como texto.
   */
  protected pastedPhoto(event: ClipboardEvent): void {
    if (event.defaultPrevented) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const typing = !!target?.closest?.('input, textarea, select') && target?.id !== 'gift-url';
    const photo = photoIn(event.clipboardData, typing);
    if (photo) {
      event.preventDefault();
      this.usePhoto(photo);
    }
  }

  /**
   * Arrastrar una foto a la hoja, desde otra pestaña o desde el computador. Soltar otra cosa fuera
   * de un campo no hace nada: sin esto, el navegador abriría lo soltado y se perdería lo escrito.
   */
  protected dragOver(event: DragEvent): void {
    event.preventDefault();
    this.dropping.set(true);
  }

  protected dragLeave(event: DragEvent): void {
    const into = event.relatedTarget as Node | null;
    if (!into || !(event.currentTarget as HTMLElement).contains(into)) {
      this.dropping.set(false);
    }
  }

  protected dropped(event: DragEvent): void {
    this.dropping.set(false);
    const photo = photoIn(event.dataTransfer);
    const target = event.target as HTMLElement | null;
    if (photo || !target?.closest?.('input, textarea')) {
      event.preventDefault();
    }
    if (photo) {
      this.usePhoto(photo);
    }
  }

  /** Una foto puesta a mano: un archivo se sube al guardar; un link se guarda como el de la tienda. */
  private usePhoto(photo: File | string): void {
    if (typeof photo === 'string') {
      this.setImage(null);
      this.storeImage.set(photo);
    } else {
      this.setImage(photo);
    }
  }

  /** Al pegar un link se completa solo, sin tener que tocar nada más. */
  protected pasted(event: ClipboardEvent): void {
    // Una foto, o el link de una foto: lo toma pastedPhoto, no se lee como la página de un producto.
    if (photoIn(event.clipboardData)) {
      return;
    }
    const link = findLink(event.clipboardData?.getData('text') ?? '');
    if (!link) {
      return;
    }
    // Se pega solo el link, aunque venga con texto alrededor («Mira esto: https://...»).
    event.preventDefault();
    this.url.set(link);
    void this.complete();
  }

  /** Lee el link y completa lo que esté vacío o lo que se haya completado solo antes. */
  protected async complete(): Promise<void> {
    const link = findLink(this.url());
    if (!link) {
      this.linkStatus.set({ kind: 'error', text: 'Pega un link que empiece con https://' });
      return;
    }

    const request = ++this.linkRequest;
    this.reading.set(true);
    this.linkStatus.set(null);
    try {
      const preview = await this.linkPreview.read(link);
      if (request === this.linkRequest) {
        this.apply(preview);
      }
    } catch (error) {
      if (request === this.linkRequest) {
        this.linkStatus.set({
          kind: 'error',
          text: errorMessage(error, 'No se pudo leer el link.'),
        });
      }
    } finally {
      if (request === this.linkRequest) {
        this.reading.set(false);
      }
    }
  }

  private apply(preview: LinkPreview): void {
    this.url.set(preview.url);
    const done: string[] = [];

    if (preview.name && [this.filled.name, ''].includes(this.name().trim())) {
      this.name.set(preview.name);
      this.filled.name = preview.name;
      done.push('el nombre');
    }
    if (preview.image_url) {
      this.storeImage.set(preview.image_url);
      done.push('la foto');
    }
    // Solo en pesos: un precio en dólares en el campo se leería como pesos.
    const price =
      preview.price !== null && (preview.currency ?? 'CLP') === 'CLP'
        ? String(Math.round(preview.price))
        : '';
    if (price && [this.filled.price, ''].includes(this.price())) {
      this.price.set(price);
      this.filled.price = price;
      done.push('el precio');
    }

    const photoHint = !preview.image_url;
    if (!preview.page_read) {
      this.linkStatus.set({
        kind: 'partial',
        text: done.length
          ? `La tienda no deja leer su página. Conseguimos ${listed(done)}.`
          : 'La tienda no deja leer su página.',
        photoHint,
      });
    } else if (done.length) {
      this.linkStatus.set({ kind: 'ok', text: `Completamos ${listed(done)}.`, photoHint });
    } else {
      this.linkStatus.set({
        kind: 'partial',
        text: 'No encontramos los datos del producto en esa página.',
        photoHint,
      });
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (
      !this.canSave() ||
      !(await confirmWithoutList(this.notify, this.allLists(), this.wishlistIds()))
    ) {
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);
    try {
      await this.gifts.create({
        in_all_wishlists: this.allLists(),
        wishlist_ids: this.allLists() ? [] : this.wishlistIds(),
        name: this.name().trim(),
        category_id: this.categoryId() ?? undefined,
        description: this.description().trim() || null,
        url: this.url().trim() || null,
        reference_price: this.price() ? Number(this.price()) : null,
        image: this.image(),
        image_url: this.image() ? null : this.storeImage(),
        share_with_catalog: this.shareWithCatalog(),
        notes: this.notes().trim() || null,
        priority: this.priority(),
      });
      this.saved = true;
      this.added.emit();
    } catch (error) {
      this.saveError.set(errorMessage(error, 'No se pudo agregar el regalo. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}

/** «el nombre, la foto y el precio». */
function listed(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0];
}
