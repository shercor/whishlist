/** Solicitudes: una pestaña de Notificaciones. */
export const REQUESTS_PATH = '/avisos?ver=solicitudes';

/**
 * El ícono de un aviso: el de la sección adonde lleva, el mismo del menú (Lo que vas a regalar, Amigos...).
 * Así se reconoce de qué se trata antes de leerlo.
 */
export function noticeIcon(path: string | null, kind?: string): string {
  // Un cumpleaños lleva a un perfil, pero se reconoce mejor por el globo que por Amigos.
  if (kind === 'birthday-coming') {
    return 'balloon-outline';
  }
  if (path === '/reservas') {
    return 'bag-handle-outline';
  }
  if (path === REQUESTS_PATH || path?.endsWith('/acceso')) {
    return 'mail-unread-outline';
  }
  if (path?.startsWith('/amigos') || path?.startsWith('/u/') || path?.startsWith('/grupos/')) {
    return 'people-outline';
  }
  if (path?.startsWith('/regalar/') || path?.startsWith('/listas/')) {
    return 'gift-outline';
  }
  return 'notifications-outline';
}
