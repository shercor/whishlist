import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonSpinner } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import { returnUrl } from '../../core/auth/return-url';
import { errorMessage } from '../../core/http/api-error';
import { GoogleButton } from '../../shared/google-button';
import { ThemeToggle } from '../../shared/theme-toggle';

/** Lo que dice la entrada cuando la vuelta de Google no trajo una sesión (?google=...). */
const GOOGLE_ERRORS: Record<string, string> = {
  error: 'No se pudo entrar con Google. Intenta de nuevo.',
  'sin-correo':
    'Esa cuenta de Google no tiene el correo verificado. Usa otra o entra con tu correo.',
  'no-disponible': 'Entrar con Google todavía no está disponible.',
};

@Component({
  selector: 'app-login',
  imports: [GoogleButton, RouterLink, ThemeToggle, IonButton, IonContent, IonSpinner],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage implements OnInit {
  private readonly auth = inject(AuthService);
  /** Para elegir la versión del logo que se lee sobre el fondo de cada modo. */
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** La página adonde volver después de entrar, también al ir y volver de Google. */
  protected readonly volver = this.route.snapshot.queryParamMap.get('volver');
  /** Cambiando el código que trajo Google por la sesión. */
  protected readonly googleBusy = signal(false);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly signingIn = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSubmit = computed(
    () => this.email().trim() !== '' && this.password() !== '' && !this.signingIn(),
  );

  /**
   * De vuelta de Google: con un código (después del #, que no viaja a ningún servidor) se entra; con
   * ?google=error y compañía se dice qué pasó. Si canceló, nada: volvió porque quiso.
   */
  ngOnInit(): void {
    const code = new URLSearchParams(this.route.snapshot.fragment ?? '').get('google');
    if (code) {
      // El código no se queda en el historial del navegador.
      history.replaceState(history.state, '', location.pathname + location.search);
      void this.enterWithGoogle(code);
      return;
    }
    const reason = this.route.snapshot.queryParamMap.get('google');
    if (reason && GOOGLE_ERRORS[reason]) {
      this.error.set(GOOGLE_ERRORS[reason]);
    }
  }

  private async enterWithGoogle(code: string): Promise<void> {
    this.googleBusy.set(true);
    try {
      await this.auth.loginWithGoogle(code);
      await this.router.navigateByUrl(returnUrl(this.volver), { replaceUrl: true });
    } catch (error) {
      this.error.set(errorMessage(error, GOOGLE_ERRORS['error']));
    } finally {
      this.googleBusy.set(false);
    }
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit()) {
      return;
    }

    this.signingIn.set(true);
    this.error.set(null);

    try {
      await this.auth.login(this.email().trim(), this.password());
      await this.router.navigateByUrl(returnUrl(this.volver), { replaceUrl: true });
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo iniciar sesión. Intenta de nuevo.'));
    } finally {
      this.signingIn.set(false);
    }
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
