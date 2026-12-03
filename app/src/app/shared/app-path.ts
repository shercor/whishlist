/** Solicitudes: una pestaña de Notificaciones. */
export const REQUESTS_PATH = '/avisos?ver=solicitudes';

/**
 * Los avisos guardan el enlace a la pantalla de la web (`/gifts/5`, `/access`...). Esto lo
 * traduce a la ruta de la app que muestra lo mismo, o null si la app no tiene esa pantalla.
 */
const ROUTES: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/^\/gifts\/(\d+)$/, (m) => `/regalar/${m[1]}`],
  [/^\/wishlists\/(\d+)\/accesos$/, (m) => `/listas/${m[1]}/acceso`],
  [/^\/wishlists\/(\d+)$/, (m) => `/listas/${m[1]}`],
  [/^\/u\/([^/]+)$/, (m) => `/u/${m[1]}`],
  [/^\/reservations$/, () => '/reservas'],
  [/^\/access$/, () => REQUESTS_PATH],
  // Un seguidor nuevo: Amigos, con la pestaña de quién te sigue abierta.
  [/^\/seguidores$/, () => '/amigos?ver=te-siguen'],
];

export function appPathFor(url: string | null): string | null {
  if (!url) {
    return null;
  }

  const path = new URL(url, 'http://localhost').pathname.replace(/\/$/, '');
  for (const [pattern, toApp] of ROUTES) {
    const match = path.match(pattern);
    if (match) {
      return toApp(match);
    }
  }
  return null;
}

/**
 * El ícono de un aviso: el de la sección adonde lleva, el mismo del menú (Voy a regalar, Amigos...).
 * Así se reconoce de qué se trata antes de leerlo.
 */
export function noticeIcon(url: string | null): string {
  const path = appPathFor(url) ?? '';
  if (path === '/reservas') {
    return 'bag-handle-outline';
  }
  if (path === REQUESTS_PATH || path.endsWith('/acceso')) {
    return 'mail-unread-outline';
  }
  if (path.startsWith('/amigos') || path.startsWith('/u/')) {
    return 'people-outline';
  }
  if (path.startsWith('/regalar/') || path.startsWith('/listas/')) {
    return 'gift-outline';
  }
  return 'notifications-outline';
}
