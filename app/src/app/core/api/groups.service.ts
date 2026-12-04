import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Group, GroupLinkPreview, GroupLists } from './models';

/** Los grupos. Las listas de su gente se piden con WishlistsService.ofGroup(). */
@Injectable({ providedIn: 'root' })
export class GroupsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/groups`;
  private readonly links = `${environment.apiUrl}/group-links`;

  /** Mis grupos y las invitaciones que no he respondido. */
  async lists(): Promise<GroupLists> {
    const response = await firstValueFrom(this.http.get<{ data: GroupLists }>(this.base));
    return response.data;
  }

  /** Un grupo con su gente. Solo para quien ya está adentro. */
  show(id: number): Promise<Group> {
    return this.group(this.http.get<{ data: Group }>(`${this.base}/${id}`));
  }

  /** Quien lo crea queda como su único administrador. */
  create(name: string): Promise<Group> {
    return this.group(this.http.post<{ data: Group }>(this.base, { name }));
  }

  rename(id: number, name: string): Promise<Group> {
    return this.group(this.http.patch<{ data: Group }>(`${this.base}/${id}`, { name }));
  }

  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}`));
  }

  /** El enlace anterior deja de servir. */
  renewLink(id: number): Promise<Group> {
    return this.group(this.http.put<{ data: Group }>(`${this.base}/${id}/link`, {}));
  }

  async invite(id: number, username: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.base}/${id}/members`, { username }));
  }

  async setAdmin(id: number, username: string, isAdmin: boolean): Promise<void> {
    await firstValueFrom(this.http.patch(this.member(id, username), { is_admin: isAdmin }));
  }

  /** Sacar a alguien, o retirar su invitación. A quien ya estaba, además se le cambia el enlace. */
  async removeMember(id: number, username: string): Promise<void> {
    await firstValueFrom(this.http.delete(this.member(id, username)));
  }

  async accept(id: number): Promise<void> {
    await firstValueFrom(this.http.put(`${this.base}/${id}/membership`, {}));
  }

  /** Salir del grupo, o rechazar la invitación. */
  async leave(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${id}/membership`));
  }

  /** De qué grupo es un enlace, sin entrar todavía. */
  async preview(token: string): Promise<GroupLinkPreview> {
    const response = await firstValueFrom(
      this.http.get<{ data: GroupLinkPreview }>(`${this.links}/${encodeURIComponent(token)}`),
    );
    return response.data;
  }

  async join(token: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.links}/${encodeURIComponent(token)}`, {}));
  }

  private member(id: number, username: string): string {
    return `${this.base}/${id}/members/${encodeURIComponent(username)}`;
  }

  private async group(request: ReturnType<typeof this.http.get<{ data: Group }>>): Promise<Group> {
    return (await firstValueFrom(request)).data;
  }
}
