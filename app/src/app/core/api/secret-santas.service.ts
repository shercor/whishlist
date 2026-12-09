import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SecretSanta, SecretSantaInput } from './models';

/** Los amigos secretos, que se organizan dentro de un grupo. */
@Injectable({ providedIn: 'root' })
export class SecretSantasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/secret-santas`;

  /** En los que participo o me preguntan si participo, de todos mis grupos. */
  async mine(): Promise<SecretSanta[]> {
    return (await firstValueFrom(this.http.get<{ data: SecretSanta[] }>(this.base))).data;
  }

  /** Los de un grupo, del más nuevo al más viejo. */
  async ofGroup(groupId: number): Promise<SecretSanta[]> {
    const url = `${environment.apiUrl}/groups/${groupId}/secret-santas`;
    return (await firstValueFrom(this.http.get<{ data: SecretSanta[] }>(url))).data;
  }

  async show(id: number): Promise<SecretSanta> {
    return (await firstValueFrom(this.http.get<{ data: SecretSanta }>(`${this.base}/${id}`))).data;
  }

  /** Solo quien administra el grupo. Participa de entrada; al resto se le pregunta. */
  async create(groupId: number, input: SecretSantaInput): Promise<SecretSanta> {
    const url = `${environment.apiUrl}/groups/${groupId}/secret-santas`;
    return (await firstValueFrom(this.http.post<{ data: SecretSanta }>(url, input))).data;
  }

  async update(id: number, input: SecretSantaInput): Promise<SecretSanta> {
    const url = `${this.base}/${id}`;
    return (await firstValueFrom(this.http.patch<{ data: SecretSanta }>(url, input))).data;
  }

  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}`));
  }

  /** Quienes no respondieron quedan fuera, y desde ahí no se suma nadie. */
  async draw(id: number): Promise<SecretSanta> {
    const url = `${this.base}/${id}/draw`;
    return (await firstValueFrom(this.http.post<{ data: SecretSanta }>(url, {}))).data;
  }

  async join(id: number): Promise<void> {
    await firstValueFrom(this.http.put(`${this.base}/${id}/participation`, {}));
  }

  /** La lista que verá quien me regale, aunque sea privada; null, ninguna. */
  async chooseWishlist(id: number, wishlistId: number | null): Promise<void> {
    await firstValueFrom(
      this.http.patch(`${this.base}/${id}/participation`, { wishlist_id: wishlistId }),
    );
  }

  /** No participar, o salir. Después del sorteo, a quien me regalaba le toca quien me tocaba. */
  async leave(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}/participation`));
  }
}
