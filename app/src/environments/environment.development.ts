/**
 * Configuración de desarrollo (ng serve), que reenvía /api y /storage a Laravel: ver proxy.conf.json.
 */
export const environment = {
  apiUrl: '/api/v1',
  /** Enlace secreto de una lista privada: lo abre la pantalla `/s/:token` de la app. */
  shareUrl: '/s/',
};
