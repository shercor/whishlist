import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Gift, GiftChanges, NewGift, Page } from './models';

@Injectable({ providedIn: 'root' })
export class GiftsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/gifts`;

  /**
   * Mis regalos, primero lo último que agregué y al final lo que ya me llegó. Con `withoutWishlist`,
   * solo los que no están en esa lista y todavía no llegan: los que tiene sentido sumarle.
   */
  mine(page = 1, withoutWishlist?: number): Promise<Page<Gift>> {
    let params = new HttpParams().set('page', page);
    if (withoutWishlist !== undefined) {
      params = params.set('without_wishlist', withoutWishlist);
    }
    return firstValueFrom(this.http.get<Page<Gift>>(this.base, { params }));
  }

  /** Con foto viaja como multipart; sin ella, como json. */
  async create(gift: NewGift): Promise<Gift> {
    const body = gift.image ? toFormData(gift) : withoutEmpty(gift);
    const response = await firstValueFrom(this.http.post<{ data: Gift }>(this.base, body));
    return response.data;
  }

  async update(id: number, changes: GiftChanges): Promise<Gift> {
    const response = await firstValueFrom(
      this.http.patch<{ data: Gift }>(`${this.base}/${id}`, changes),
    );
    return response.data;
  }

  /** Lo elimina de todas sus listas. Para sacarlo de una sola, WishlistsService.removeGift(). */
  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}`));
  }

  /** «Ya me llegó»: cierra la reserva que hubiera, como cumplida. */
  async setReceived(id: number, received: boolean): Promise<Gift> {
    const url = `${this.base}/${id}/receipt`;
    const request = received
      ? this.http.put<{ data: Gift }>(url, {})
      : this.http.delete<{ data: Gift }>(url);
    const response = await firstValueFrom(request);
    return response.data;
  }
}

/** Los campos vacíos no se mandan: la API los trata como «no lo dijo». */
function withoutEmpty(gift: NewGift): Partial<NewGift> {
  return Object.fromEntries(
    Object.entries(gift).filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    ),
  );
}

function toFormData(gift: NewGift): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(withoutEmpty(gift))) {
    if (Array.isArray(value)) {
      value.forEach((one) => form.append(`${key}[]`, String(one)));
    } else if (value instanceof File) {
      form.append(key, value);
    } else if (typeof value === 'boolean') {
      // La regla boolean de Laravel acepta 1 y 0, pero no "true".
      form.append(key, value ? '1' : '0');
    } else {
      form.append(key, String(value));
    }
  }
  return form;
}
