import { appPathFor, noticeIcon } from './app-path';

describe('appPathFor', () => {
  it('lleva cada aviso a la pantalla de la app que muestra lo mismo', () => {
    expect(appPathFor('http://localhost:8080/gifts/15')).toBe('/regalar/15');
    expect(appPathFor('http://localhost:8080/wishlists/2/accesos')).toBe('/listas/2/acceso');
    expect(appPathFor('http://localhost:8080/wishlists/2')).toBe('/listas/2');
    expect(appPathFor('http://localhost:8080/u/camila_diaz3')).toBe('/u/camila_diaz3');
    expect(appPathFor('http://localhost:8080/reservations')).toBe('/reservas');
    expect(appPathFor('https://whishlist.cl/access')).toBe('/avisos?ver=solicitudes');
    expect(appPathFor('/seguidores')).toBe('/amigos?ver=te-siguen');
  });

  it('sin una pantalla equivalente no lleva a ninguna parte', () => {
    expect(appPathFor('http://localhost:8080/algo-nuevo')).toBeNull();
    expect(appPathFor(null)).toBeNull();
  });
});

describe('noticeIcon', () => {
  it('usa el ícono de la sección adonde lleva el aviso', () => {
    expect(noticeIcon('http://localhost:8080/reservations')).toBe('bag-handle-outline');
    expect(noticeIcon('http://localhost:8080/access')).toBe('mail-unread-outline');
    expect(noticeIcon('http://localhost:8080/wishlists/2/accesos')).toBe('mail-unread-outline');
    expect(noticeIcon('/seguidores')).toBe('people-outline');
    expect(noticeIcon('http://localhost:8080/u/camila_diaz3')).toBe('people-outline');
    expect(noticeIcon('http://localhost:8080/gifts/15')).toBe('gift-outline');
  });

  it('sin una sección conocida, la campana', () => {
    expect(noticeIcon('http://localhost:8080/algo-nuevo')).toBe('notifications-outline');
    expect(noticeIcon(null)).toBe('notifications-outline');
  });
});
