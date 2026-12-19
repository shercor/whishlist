import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Follow, FollowStatus, Page, UpcomingBirthday, User, UserProfile } from './models';

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/users`;

  /** Busca por usuario, con o sin arroba. Con menos de tres letras la API no devuelve a nadie. */
  async search(term: string): Promise<User[]> {
    const params = new HttpParams().set('q', term);
    const response = await firstValueFrom(this.http.get<Page<User>>(this.base, { params }));
    return response.data;
  }

  /** Los próximos cumpleaños (60 días) de quienes sigo y de mis grupos, el más cercano primero. */
  async birthdays(): Promise<UpcomingBirthday[]> {
    const response = await firstValueFrom(
      this.http.get<{ data: UpcomingBirthday[] }>(`${environment.apiUrl}/birthdays`),
    );
    return response.data;
  }

  async show(username: string): Promise<UserProfile> {
    const response = await firstValueFrom(
      this.http.get<{ data: UserProfile }>(`${this.base}/${encodeURIComponent(username)}`),
    );
    return response.data;
  }

  /**
   * Un perfil público queda seguido al instante; uno privado, con la solicitud pendiente. Devuelve
   * cuál de las dos pasó, para decirlo sin volver a pedir el perfil.
   */
  async follow(username: string): Promise<FollowStatus> {
    const response = await firstValueFrom(
      this.http.post<{ data: Follow }>(`${this.base}/${encodeURIComponent(username)}/follow`, {}),
    );
    return response.data.status;
  }

  /** Dejar de seguir, o cancelar la solicitud. Cierra en el acto sus listas privadas. */
  async unfollow(username: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${encodeURIComponent(username)}/follow`));
  }
}
