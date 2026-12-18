import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LinkPreview } from './models';

@Injectable({ providedIn: 'root' })
export class LinkPreviewService {
  private readonly http = inject(HttpClient);

  /**
   * El nombre, la foto y el precio de un producto a partir del link de su tienda. Si la tienda no
   * deja leer su página, llega lo que dice el link (`page_read: false`).
   */
  async read(url: string): Promise<LinkPreview> {
    const response = await firstValueFrom(
      this.http.post<{ data: LinkPreview }>(`${environment.apiUrl}/link-previews`, { url }),
    );
    return response.data;
  }
}

/**
 * El primer link http(s) de un texto. Las apps de las tiendas, al compartir, mandan el nombre y el
 * link juntos («Mira esto en Falabella: https://...»).
 */
export function findLink(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
}
