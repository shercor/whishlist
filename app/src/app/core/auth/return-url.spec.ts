import { returnUrl } from './return-url';

describe('returnUrl', () => {
  it('vuelve a la página de la app que se quería abrir', () => {
    expect(returnUrl('/s/abc123')).toBe('/s/abc123');
    expect(returnUrl('/regalar/9?x=1')).toBe('/regalar/9?x=1');
  });

  it('sin nada, o con algo que saldría de la app, lleva a Mis deseos', () => {
    expect(returnUrl(null)).toBe('/deseos');
    expect(returnUrl('')).toBe('/deseos');
    expect(returnUrl('https://otro.sitio/robar')).toBe('/deseos');
    expect(returnUrl('//otro.sitio')).toBe('/deseos');
    expect(returnUrl('/\\otro.sitio')).toBe('/deseos');
    expect(returnUrl('/login')).toBe('/deseos');
  });
});
