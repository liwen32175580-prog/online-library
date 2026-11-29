import { PAVILION_POSTS } from '../../shared/world.js';

export function buildCourtyard({ box, solidBox, mesh, sign }) {
  for (let index = 0; index < 9; index++) {
    const x = -2.7 - index * 1.28;
    box(index % 2 ? '#c9c1a2' : '#aeaa91', x, .025, 11, 1.23, .08, 2.2);
    box(index % 2 ? '#b4b19b' : '#cbc4aa', -7.5 + index * 1.64, .02, 24.1, 1.59, .08, 2.4);
  }
  for (const { x, z, width, depth } of PAVILION_POSTS) {
    box('#655744', x, 1.58, z, .21, 3.18, .23);
    solidBox('#a1967a', x, .13, z, width, .26, depth);
    box('#d7b063', x, 2.75, z, .24, .36, .24);
  }
  const frontEave = box('#4e6a62', 8.5, 3.27, 10.97, 3.7, .21, 1.06);
  const backEave = box('#4e6a62', 8.5, 3.27, 10.03, 3.7, .21, 1.06);
  frontEave.rotation.x = .19; backEave.rotation.x = -.19;
  box('#405750', 8.5, 3.45, 10.5, 3.85, .16, .25);
  sign('观 雨 亭', 8.5, 2.83, 11.14, 1.45, .34);
  sign('前方阅览室 · 穿过长廊到听松阁', -4.2, 1.85, 13.5, 3.1, .66);
  box('#6f7151', -4.2, .79, 13.49, .16, 1.6, .18);
  for (const [x, z] of [[-12.5, 11.9], [-14.5, 21.3], [7.4, 8.6], [10.3, 12.4], [6.3, 26.4], [-6.4, 26.1]]) {
    for (let index = 0; index < 5; index++) {
      const y = .24 + (index % 3) * .12;
      const offset = (index - 2) * .25;
      mesh('sphere', index % 2 ? '#768c64' : '#89966d', [x + offset, y, z + (index % 2) * .24], [.37, .3, .37]);
      if (index % 2) mesh('sphere', '#d8ba84', [x + offset, y + .24, z], [.12, .09, .12]);
    }
  }
}
