import { Animation } from '@ionic/angular';
import { PAGE_TRANSITIONS, SECTION_SLIDE } from './page-transitions';

/** El último cuadro de la página que sale, y el primero de la que entra. */
function edges(builder: (baseEl: HTMLElement, opts: object) => Animation, options: object) {
  const page = () => {
    const element = document.createElement('div');
    element.className = 'ion-page';
    return element;
  };
  const [enteringEl, leavingEl] = [page(), page()];
  const { childAnimations } = builder(document.body, { enteringEl, leavingEl, ...options });
  const of = (element: HTMLElement) =>
    childAnimations.find((child) => child.elements.includes(element))?.getKeyframes() ?? [];
  return { left: of(leavingEl).at(-1), entered: of(enteringEl).at(0) };
}

/** Si en ese cuadro la página no se ve: apagada, fuera de la pantalla o recortada entera. */
function isGone(frame: Record<string, unknown> | undefined): boolean {
  return (
    Number(frame?.['opacity'] ?? 1) === 0 ||
    /^translateX\(-?100%\)$/.test(String(frame?.['transform'])) ||
    /^inset\((0 100% 0 0|0 0 0 100%)\)$/.test(String(frame?.['clipPath']))
  );
}

/**
 * Las páginas son transparentes, para que el fondo de la app quede quieto detrás: la que entra no
 * tapa a la que sale, así que cada animación tiene que hacerla desaparecer.
 */
describe('animaciones al cambiar de pantalla', () => {
  const builders = [
    ...PAGE_TRANSITIONS.filter((option) => option.id !== 'ninguna').map(
      (option) => [option.id, option.builder] as const,
    ),
    ['sección a la derecha', SECTION_SLIDE.right] as const,
    ['sección a la izquierda', SECTION_SLIDE.left] as const,
  ];

  for (const [name, builder] of builders) {
    for (const direction of ['forward', 'back']) {
      for (const mode of ['md', 'ios']) {
        it(`${name} (${direction}, ${mode}): la que sale termina sin verse y la que entra parte sin verse`, () => {
          const { left, entered } = edges(builder, { direction, mode });
          expect(isGone(left)).toBe(true);
          expect(isGone(entered)).toBe(true);
        });
      }
    }
  }
});
