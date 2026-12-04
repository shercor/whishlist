import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, Wishlist, WishlistInput, Gift } from './models';

@Injectable({ providedIn: 'root' })
export class WishlistsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/wishlists`;

  /** Mis listas, por fecha del evento. Las de otros se piden por su perfil. */
  mine(page = 1): Promise<Page<Wishlist>> {
    const params = new HttpParams().set('page', page);
    return firstValueFrom(this.http.get<Page<Wishlist>>(this.base, { params }));
  }

  /** Todas mis listas, para elegir en cuáles va un regalo. */
  async all(): Promise<Wishlist[]> {
    const first = await this.mine();
    const rest = Array.from({ length: first.meta.last_page - 1 }, (_, index) =>
      this.mine(index + 2),
    );
    return [first, ...(await Promise.all(rest))].flatMap((page) => page.data);
  }

  /**
   * Listas de otra gente («Descubrir»): `following`, todas las que puedo abrir de quienes sigo y
   * las públicas de quienes comparten un grupo conmigo; `others`, las públicas del resto. `query` busca en el nombre de la lista y en el usuario de su
   * dueño.
   */
  discover(people: 'following' | 'others', page = 1, query = ''): Promise<Page<Wishlist>> {
    let params = new HttpParams().set('people', people).set('page', page);
    if (query.trim()) {
      params = params.set('q', query.trim());
    }
    return firstValueFrom(
      this.http.get<Page<Wishlist>>(`${environment.apiUrl}/discover`, { params }),
    );
  }

  /** Las públicas de los demás integrantes de un grupo mío. */
  ofGroup(groupId: number, page = 1): Promise<Page<Wishlist>> {
    const params = new HttpParams().set('group', groupId).set('page', page);
    return firstValueFrom(
      this.http.get<Page<Wishlist>>(`${environment.apiUrl}/discover`, { params }),
    );
  }

  /** Una lista, con cuántos regalos tiene pero sin ellos: vienen por página con gifts(). */
  async show(id: number): Promise<Wishlist> {
    const response = await firstValueFrom(this.http.get<{ data: Wishlist }>(`${this.base}/${id}`));
    return response.data;
  }

  /**
   * Una página de los regalos de una lista, en su orden. Qué campos trae cada regalo depende de
   * si la lista es mía (ver Gift).
   */
  gifts(id: number, page = 1, perPage = 20): Promise<Page<Gift>> {
    const params = new HttpParams().set('page', page).set('per_page', perPage);
    return firstValueFrom(this.http.get<Page<Gift>>(`${this.base}/${id}/gifts`, { params }));
  }

  /** Pone en una lista mía un regalo que ya tengo. */
  async addGift(id: number, giftId: number): Promise<void> {
    await firstValueFrom(this.http.put(`${this.base}/${id}/gifts/${giftId}`, {}));
  }

  /** Lo saca de esa lista; el regalo sigue en Mis regalos. */
  async removeGift(id: number, giftId: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}/gifts/${giftId}`));
  }

  /**
   * Abre una lista con su enlace secreto: la API anota el acceso y devuelve la lista sin
   * sus regalos. Después se pide por su id, como cualquier otra.
   */
  async openByLink(token: string): Promise<Wishlist> {
    const response = await firstValueFrom(
      this.http.post<{ data: Wishlist }>(
        `${environment.apiUrl}/shared/${encodeURIComponent(token)}`,
        {},
      ),
    );
    return response.data;
  }

  async create(input: WishlistInput): Promise<Wishlist> {
    const response = await firstValueFrom(this.http.post<{ data: Wishlist }>(this.base, input));
    return response.data;
  }

  async update(id: number, input: WishlistInput): Promise<Wishlist> {
    const response = await firstValueFrom(
      this.http.patch<{ data: Wishlist }>(`${this.base}/${id}`, input),
    );
    return response.data;
  }

  /** Sus regalos no se borran: siguen en las otras listas donde estén, o sin ninguna. */
  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}`));
  }
}
