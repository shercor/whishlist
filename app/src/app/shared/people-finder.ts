import { computed, inject, signal } from '@angular/core';
import { User } from '../core/api/models';
import { PeopleService } from '../core/api/people.service';
import { errorMessage } from '../core/http/api-error';

/** Con menos letras la API no devuelve a nadie: el directorio no se puede recorrer entero. */
const MIN_LETTERS = 3;

/**
 * Buscar gente por su usuario mientras se escribe: lo que comparten «Buscar amigos» e invitar a un
 * grupo. Se crea como campo de un componente (`new PeopleFinder()`).
 */
export class PeopleFinder {
  private readonly api = inject(PeopleService);

  readonly query = signal('');
  readonly results = signal<User[]>([]);
  readonly searching = signal(false);
  /** El término de los resultados que se ven: el «nadie» habla de lo que se buscó, no de lo que se escribe. */
  readonly searched = signal('');
  readonly error = signal<string | null>(null);
  readonly tooShort = computed(() => this.query().trim().replace(/^@/, '').length < MIN_LETTERS);

  private timer?: ReturnType<typeof setTimeout>;
  /** Solo cuenta la respuesta de la última búsqueda: una lenta no pisa a una más nueva. */
  private request = 0;

  typed(value: string): void {
    this.query.set(value);
    clearTimeout(this.timer);
    if (this.tooShort()) {
      this.request++;
      this.results.set([]);
      this.searched.set('');
      this.searching.set(false);
      this.error.set(null);
      return;
    }
    this.searching.set(true);
    this.timer = setTimeout(() => void this.search(), 300);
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
}
