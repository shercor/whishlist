import { noticeIcon } from './notice-icon';

describe('noticeIcon', () => {
  it('usa el ícono de la sección adonde lleva el aviso', () => {
    expect(noticeIcon('/reservas')).toBe('bag-handle-outline');
    expect(noticeIcon('/avisos?ver=solicitudes')).toBe('mail-unread-outline');
    expect(noticeIcon('/listas/2/acceso')).toBe('mail-unread-outline');
    expect(noticeIcon('/amigos?ver=te-siguen')).toBe('people-outline');
    expect(noticeIcon('/u/camila_diaz3')).toBe('people-outline');
    expect(noticeIcon('/regalar/15')).toBe('gift-outline');
  });

  it('un cumpleaños lleva el globo, aunque abra un perfil', () => {
    expect(noticeIcon('/u/bruno', 'birthday-coming')).toBe('balloon-outline');
    expect(noticeIcon('/u/bruno', 'follow-received')).toBe('people-outline');
  });

  it('sin una sección conocida, la campana', () => {
    expect(noticeIcon('/algo-nuevo')).toBe('notifications-outline');
    expect(noticeIcon(null)).toBe('notifications-outline');
  });
});
