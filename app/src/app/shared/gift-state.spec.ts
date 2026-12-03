import { Gift } from '../core/api/models';
import { giftStateOf } from './gift-state';

function gift(overrides: Partial<Gift>): Gift {
  return {
    id: 1,
    name: 'Dixit',
    notes: null,
    priority: 'media',
    received: false,
    is_reserved: false,
    reserved_by_me: false,
    ...overrides,
  };
}

describe('giftStateOf', () => {
  it('distingue libre, mío y de otra persona', () => {
    expect(giftStateOf(gift({}))).toBe('available');
    expect(giftStateOf(gift({ is_reserved: true, reserved_by_me: true }))).toBe('mine');
    expect(giftStateOf(gift({ is_reserved: true }))).toBe('taken');
  });

  it('recibido gana sobre reservado', () => {
    expect(giftStateOf(gift({ received: true, is_reserved: true, reserved_by_me: true }))).toBe(
      'received',
    );
  });
});
