import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IonButton, IonIcon, IonSkeletonText, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, closeOutline, searchOutline, timeOutline } from 'ionicons/icons';
import { FollowStatus, User } from '../../core/api/models';
import { PeopleService } from '../../core/api/people.service';
import { errorMessage } from '../../core/http/api-error';
import { Notify } from '../../shared/notify';
import { PersonRow } from '../../shared/person-row';

/** Con menos letras la API no devuelve a nadie: el directorio no se puede recorrer entero. */
const MIN_LETTERS = 3;

/**
 * Buscar a alguien por su usuario (los nombres no se buscan). Toma el lugar de la pantalla de Amigos
 * cuando se toca «Buscar amigos», y la ✕ (`closed`) devuelve a ella. Es parte de la pantalla y no una
 * hoja encima: así, al abrir el perfil de un resultado y volver, la búsqueda sigue ahí.
 * Lleva su título a la vista: sin él, el campo se leía como un filtro de tu lista y no como la forma
 * de encontrar a alguien nuevo.
 *
 * Cada resultado se puede seguir ahí mismo, sin abrir su perfil: es a lo que se viene a buscar.
 * Si ya lo sigues o se lo pediste (`statuses`, que sale de tus amigos), en vez del botón va el
 * chip. Al seguir a alguien avisa con `followed`, para que la pantalla vuelva a cargar tus amigos.
 */
@Component({
  selector: 'app-people-search',
  imports: [PersonRow, IonButton, IonIcon, IonSkeletonText, IonSpinner],
  host: { '(keydown.escape)': 'escape()' },
  template: `
    <div class="mb-4 flex items-center justify-between gap-4">
      <h1 id="people-search-title" class="m-0 text-2xl font-semibold tracking-tight md:text-3xl">
        Buscar amigos
      </h1>
      <ion-button
        fill="clear"
        color="medium"
        class="pressable -my-1 me-0 shrink-0"
        aria-label="Cerrar la búsqueda"
        (click)="closed.emit()"
      >
        <ion-icon slot="icon-only" name="close-outline" aria-hidden="true" />
      </ion-button>
    </div>

    <!-- El margen va en un contenedor: .control lo pone en 0 y le gana a mb-4. -->
    <div class="mb-4">
      <input
        #field
        type="search"
        aria-labelledby="people-search-title"
        class="control w-full"
        placeholder="Su usuario, como @ana_perez"
        autocapitalize="none"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="search"
        [value]="query()"
        (input)="typed(valueOf($event))"
      />
      @if (tooShort()) {
        <p class="hint mt-1.5 mb-0">Escribe al menos tres letras de su usuario.</p>
      }
    </div>

    @if (error(); as message) {
      <div
        role="alert"
        animate.enter="enter-down"
        class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
      >
        {{ message }}
      </div>
    }

    @if (!tooShort()) {
      <h2 class="section-title">Resultados</h2>
      @if (searching() && results().length === 0) {
        <div role="status" aria-label="Buscando" class="card mb-6 overflow-hidden">
          @for (width of skeletonRows; track $index) {
            <div
              aria-hidden="true"
              class="flex items-center gap-3 border-b border-neutral-100 px-4 py-3.5 last:border-b-0 md:px-5 dark:border-white/5"
            >
              <ion-skeleton-text animated class="skeleton-round m-0 size-10 shrink-0 md:size-9" />
              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <ion-skeleton-text animated class="m-0 h-4" [style.width]="width" />
                <ion-skeleton-text animated class="m-0 h-3 w-1/4" />
              </div>
            </div>
          }
        </div>
      } @else if (results().length > 0) {
        <!-- La misma fila de persona que el resto de Amigos: tocarla abre su perfil. -->
        <div
          role="list"
          aria-label="Personas encontradas"
          class="card mb-6 overflow-hidden transition-opacity"
          [class.opacity-60]="searching()"
          [attr.aria-busy]="searching()"
        >
          @for (person of results(); track person.username) {
            <app-person-row
              animate.enter="enter-up"
              [user]="person"
              [title]="person.handle"
              [subtitle]="person.display_name !== person.handle ? person.display_name : null"
            >
              @switch (known()[person.username]) {
                @case ('aceptado') {
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <ion-icon name="checkmark-circle-outline" aria-hidden="true" />
                    Lo sigues
                  </span>
                }
                @case ('pendiente') {
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    <ion-icon name="time-outline" aria-hidden="true" />
                    Solicitud enviada
                  </span>
                }
                @default {
                  <!-- Con contorno: en una lista de resultados, una fila de botones ámbar no deja leer. -->
                  <ion-button
                    fill="outline"
                    class="pressable m-0"
                    [disabled]="followingName() !== null"
                    [attr.aria-label]="'Seguir a ' + person.handle"
                    (click)="follow(person)"
                  >
                    @if (followingName() === person.username) {
                      <ion-spinner name="crescent" aria-label="Enviando" />
                    } @else {
                      Seguir
                    }
                  </ion-button>
                }
              }
            </app-person-row>
          }
        </div>
      } @else if (searched() && !error()) {
        <div class="card enter-up mb-6 flex flex-col items-center gap-2 px-6 py-10 text-center">
          <div
            class="icon-float flex size-12 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
          >
            <ion-icon name="search-outline" aria-hidden="true" />
          </div>
          <h2 class="mt-2 mb-0 text-lg font-semibold">Nadie usa «{{ searched() }}»</h2>
          <p class="m-0 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
            Revisa cómo se escribe: se busca por el usuario, no por el nombre.
          </p>
        </div>
      }
    }
  `,
})
export class PeopleSearch {
  private readonly api = inject(PeopleService);

  /** Volver a tus amigos. */
  readonly closed = output<void>();
  /** Cómo sigues a cada persona, por su usuario: a quien no está, no lo sigues ni se lo pediste. */
  readonly statuses = input<Record<string, FollowStatus>>({});
  /** Seguiste a alguien desde los resultados. */
  readonly followed = output<void>();
  /**
   * Lo que se ve en cada fila: `statuses` más lo que se acaba de seguir acá, para que el chip
   * aparezca en el acto y no después de que la pantalla vuelva a cargar tus amigos. Cuando llegan
   * de nuevo, se vuelve a partir de ellos.
   */
  protected readonly known = linkedSignal(() => this.statuses());

  private readonly notify = inject(Notify);
  /** A quién se está siguiendo en este momento, para su ruedita y para no tocar dos a la vez. */
  protected readonly followingName = signal<string | null>(null);

  protected readonly query = signal('');
  protected readonly results = signal<User[]>([]);
  protected readonly searching = signal(false);
  /** El término de los resultados que se ven: el «nadie» habla de lo que se buscó, no de lo que se escribe. */
  protected readonly searched = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly tooShort = computed(() => this.letters(this.query()) < MIN_LETTERS);
  protected readonly skeletonRows = ['35%', '50%', '28%'];

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private searchTimer?: ReturnType<typeof setTimeout>;
  /** Solo cuenta la respuesta de la última búsqueda: una lenta no pisa a una más nueva. */
  private request = 0;

  constructor() {
    addIcons({ checkmarkCircleOutline, closeOutline, searchOutline, timeOutline });
  }

  /** Deja el campo listo para escribir, si todavía no se busca nada. */
  focus(): void {
    if (!this.query()) {
      this.field().nativeElement.focus({ preventScroll: true });
    }
  }

  /** Escape borra lo escrito (lo hace el navegador) y, sin nada escrito, cierra. */
  protected escape(): void {
    if (!this.query()) {
      this.closed.emit();
    }
  }

  protected typed(value: string): void {
    this.query.set(value);
    clearTimeout(this.searchTimer);
    if (this.tooShort()) {
      this.request++;
      this.results.set([]);
      this.searched.set('');
      this.searching.set(false);
      this.error.set(null);
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => void this.search(), 300);
  }

  /** Seguir sin salir de la búsqueda. Si su perfil es privado, queda como solicitud. */
  protected async follow(person: User): Promise<void> {
    this.followingName.set(person.username);
    try {
      const status = await this.api.follow(person.username);
      this.known.update((known) => ({ ...known, [person.username]: status }));
      this.followed.emit();
      await this.notify.toast(
        status === 'pendiente'
          ? `Le pediste seguir a ${person.handle}. Te avisamos cuando responda.`
          : `Ahora sigues a ${person.handle}.`,
      );
    } catch (error) {
      await this.notify.toast(errorMessage(error, 'No se pudo. Intenta de nuevo.'));
    } finally {
      this.followingName.set(null);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private async search(): Promise<void> {
    const term = this.query().trim();
    const request = ++this.request;
    this.error.set(null);
    try {
      const people = await this.api.search(term);
      if (request === this.request) {
        this.results.set(people);
        this.searched.set(term);
      }
    } catch (error) {
      if (request === this.request) {
        this.error.set(errorMessage(error, 'No se pudo buscar. Intenta de nuevo.'));
      }
    } finally {
      if (request === this.request) {
        this.searching.set(false);
      }
    }
  }

  private letters(term: string): number {
    return term.trim().replace(/^@/, '').length;
  }
}
