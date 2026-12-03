import { returnUrl } from './return-url';

describe('returnUrl', () => {
  it('vuelve a la página de la app que se quería abrir', () => {
    expect(returnUrl('/s/abc123')).toBe('/s/abc123');
    expect(returnUrl('/regalar/9?x=1')).toBe('/regalar/9?x=1');
  });

  it('sin nada, o con algo que saldría de la app, lleva a Mis regalos', () => {
    expect(returnUrl(null)).toBe('/regalos');
    expect(returnUrl('')).toBe('/regalos');
    expect(returnUrl('https://otro.sitio/robar')).toBe('/regalos');
    expect(returnUrl('//otro.sitio')).toBe('/regalos');
    expect(returnUrl('/\\otro.sitio')).toBe('/regalos');
    expect(returnUrl('/login')).toBe('/regalos');
  });
});
