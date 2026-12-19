import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonSkeletonText, IonSpinner, ViewWillEnter } from '@ionic/angular';
import { CatalogService } from '../../core/api/catalog.service';
import { MeService } from '../../core/api/me.service';
import { Category, GiftPreference, Tastes, TopSize } from '../../core/api/models';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { MAX_COLORS, PREFERENCES, TASTE_COLORS, TOP_SIZES, emptyTastes } from '../../shared/tastes';

/**
 * Mis gustos, para que acierten con mi regalo: lo que me gusta (categorías, colores, cosas o
 * experiencias), lo que ayuda a acertar (lo que me encanta, lo que mejor no, alergias, tiendas) y
 * mis tallas. Todo opcional; se guarda entero con un solo botón.
 */
@Component({
  selector: 'app-tastes',
  imports: [IonButton, IonContent, IonSkeletonText, IonSpinner],
  templateUrl: './tastes.page.html',
})
export class TastesPage implements ViewWillEnter {
  private readonly me = inject(MeService);
  private readonly catalog = inject(CatalogService);
  private readonly notify = inject(Notify);

  protected readonly colorOptions = TASTE_COLORS;
  protected readonly maxColors = MAX_COLORS;
  protected readonly topSizes = TOP_SIZES;
  protected readonly preferences = PREFERENCES;

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Si no se pudieron leer: sin ellos no se muestra el formulario, que al guardar los borraría. */
  protected readonly loadError = signal<string | null>(null);
  protected readonly categories = signal<Category[]>([]);
  protected readonly tastes = signal<Tastes>(emptyTastes());

  protected readonly chosenCategories = computed(
    () => new Set(this.tastes().categories.map((category) => category.id)),
  );
  protected readonly colorsFull = computed(() => this.tastes().colors.length >= MAX_COLORS);

  ionViewWillEnter(): Promise<void> {
    return this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    this.error.set(null);
    try {
      const [tastes, categories] = await Promise.all([this.me.tastes(), this.catalog.categories()]);
      this.tastes.set(tastes);
      this.categories.set(categories);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudieron cargar tus gustos.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected toggleCategory(category: Category): void {
    this.tastes.update((tastes) => ({
      ...tastes,
      categories: this.chosenCategories().has(category.id)
        ? tastes.categories.filter((chosen) => chosen.id !== category.id)
        : [...tastes.categories, category],
    }));
  }

  protected toggleColor(slug: string): void {
    this.tastes.update((tastes) => ({
      ...tastes,
      colors: tastes.colors.includes(slug)
        ? tastes.colors.filter((color) => color !== slug)
        : [...tastes.colors, slug].slice(0, MAX_COLORS),
    }));
  }

  /** Tocar la talla elegida la suelta: no todos quieren decir su talla. */
  protected toggleTop(size: TopSize): void {
    this.tastes.update((tastes) => ({
      ...tastes,
      sizes: { ...tastes.sizes, top: tastes.sizes.top === size ? null : size },
    }));
  }

  protected setSize(which: 'bottom' | 'shoes' | 'ring', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.tastes.update((tastes) => ({ ...tastes, sizes: { ...tastes.sizes, [which]: value } }));
  }

  protected setPrefers(value: GiftPreference): void {
    this.tastes.update((tastes) => ({ ...tastes, prefers: value }));
  }

  protected setText(which: 'loves' | 'avoid' | 'diet' | 'stores', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.tastes.update((tastes) => ({ ...tastes, [which]: value }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const { categories, ...rest } = this.tastes();
    try {
      this.tastes.set(
        await this.me.saveTastes({
          ...rest,
          category_ids: categories.map((category) => category.id),
        }),
      );
      await this.notify.toast('Gustos guardados.');
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron guardar. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }
}
