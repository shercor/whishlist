import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';

/** Avisos flotantes y confirmaciones, con el mismo aspecto en toda la app. */
@Injectable({ providedIn: 'root' })
export class Notify {
  private readonly toasts = inject(ToastController);
  private readonly alerts = inject(AlertController);

  async toast(message: string): Promise<void> {
    const toast = await this.toasts.create({ message, duration: 2500, position: 'bottom' });
    await toast.present();
  }

  /** Pregunta antes de algo que no se deshace. Resuelve true si la persona confirmó. */
  async confirm(header: string, message: string, confirmText: string): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: confirmText, role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'destructive';
  }

  /**
   * Pregunta cuando las dos salidas valen y ninguna borra nada (guardar un regalo sin lista o
   * elegirle una). Sin el rojo de confirm(). Resuelve true si eligió `yes`.
   */
  async ask(header: string, message: string, yes: string, no: string): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: no, role: 'cancel' },
        { text: yes, role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }
}
