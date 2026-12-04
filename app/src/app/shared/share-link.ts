import { Injectable, inject } from '@angular/core';
import { Notify } from './notify';

/**
 * Pasarle un enlace a alguien. En el teléfono abre el menú de compartir del sistema (WhatsApp,
 * correo...); donde no lo hay, como en el computador, lo copia y lo dice.
 */
@Injectable({ providedIn: 'root' })
export class ShareLink {
  private readonly notify = inject(Notify);

  async share(title: string, url: string, copied: string): Promise<void> {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Cerrar el menú sin elegir nada no es un error; cualquier otra cosa, se copia.
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      await this.notify.toast(copied);
    } catch {
      await this.notify.toast('No se pudo copiar el enlace.');
    }
  }
}
