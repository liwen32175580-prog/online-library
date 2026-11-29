import { HALL, STAIRS, STUDY, STUDY_DESKS } from '../../shared/world.js';

export function buildScholarStudy({ box, surfaceBox, solidBox, floor, mesh, sign, roof, lampMaterial, glow }) {
  const walnut = '#55342a';
  const redwood = '#854a34';
  const plaster = '#e5cba3';
  const paper = '#e8d3a7';
  const hallZ = (HALL.startZ + HALL.endZ) / 2;
  floor('#908e78', 0, .001, hallZ, 6, .1, 9);
  for (let z = -12.65; z > -21; z -= 1.3) {
    for (const x of [-1.48, 1.48]) box('#bbb298', x, .069, z, 2.9, .024, 1.25).castShadow = false;
    for (const x of [-2.89, 2.89]) {
      box(redwood, x, 2, z, .22, 4, .24);
      box(paper, x, 2.55, z - .57, .12, 1.34, .97);
      box(walnut, x, .38, z - .57, .22, .76, 1.2);
      for (const y of [1.76, 2.55, 3.26]) box(redwood, x, y, z - .57, .18, .055, 1.15);
    }
  }
  for (const z of [HALL.startZ, HALL.endZ]) {
    for (const x of [-2.8, 2.8]) solidBox(walnut, x, 2.1, z, .3, 4.2, .48);
    solidBox(walnut, 0, 4.0, z, 5.9, .42, .45);
  }
  sign('听 松 阁', 0, 3.56, HALL.endZ + .24, 3.8, .76, '#f0dcab', '#513029');

  // Keep the top of the subfloor below the planks so both surfaces keep stable depth.
  floor('#6f4830', 0, -.012, -39, 23, .12, 36);
  for (let x = -11.2; x < 11.5; x += .62) surfaceBox('wood', Math.round(x * 10) % 3 ? '#916749' : '#9c7451', x, .061, -39, .575, .038, 36).castShadow = false;
  for (const side of [-1, 1]) {
    const x = side * STUDY.halfWidth;
    solidBox(plaster, x, 3.8, -39, .42, 7.6, 36);
    solidBox(plaster, side * 7.15, 3.7, STUDY.frontZ, 8.35, 7.4, .42);
    box(walnut, x - side * .22, .37, -35, .24, .73, 28);
    for (const z of [-24.8, -31, -37.2, -43.8, -50.5, -54.5]) {
      const level = z < STAIRS.topZ ? STAIRS.rise : 0;
      solidBox(redwood, x - side * .34, 3.75, z - 2.35, .45, 7.5, .38);
      const plane = x - side * .26;
      box('#827e5e', plane, level + 2.3, z, .12, 2.7, 3.68);
      for (let index = 0; index < 6; index++) {
        const panelZ = z + (index - 2.5) * .58;
        box(index % 2 ? '#e0cda4' : '#c5c59b', plane - side * .09, level + 2.3, panelZ, .08, 2.48, .53);
        box(redwood, plane - side * .16, level + 2.3, panelZ - .27, .1, 2.7, .05);
      }
      for (const y of [1.02, 1.53, 2.1, 2.49, 3.55]) box(redwood, plane - side * .17, level + y, z, .12, .075, 3.73);
    }
  }
  solidBox('#bb9f77', 0, 3.8, STUDY.backZ, 23, 7.6, .45);
  for (const z of [-22, -27, -33, -39.5, -47.5, -53.5]) box(walnut, 0, 7.25, z, 23, .33, .28);
  box('#514334', 0, 7.58, -39, 23, .25, 36, roof).castShadow = false;
  box('#384a44', 0, 7.77, -39, 24.1, .27, 37.4, roof).castShadow = false;
  box('#273b36', 0, 7.99, -39.2, 22.8, .19, 36, roof).castShadow = false;
  // North hall back wall under the loft, with the up-stair gap.
  for (const [x, width] of [[-2.05, 18.9], [10.75, 1.5]]) solidBox(plaster, x, 1.6, STAIRS.topZ, width, 3.2, .4);

  box('#4c6760', 0, .087, -28.4, 3.08, .027, 12.8).castShadow = false;
  for (const x of [-1.41, 1.41]) box('#b6a176', x, .107, -28.4, .035, .011, 12.62).castShadow = false;
  for (const desk of STUDY_DESKS) {
    const upper = desk.z < STAIRS.topZ;
    const y = upper ? STAIRS.rise : 0;
    surfaceBox('wood', upper ? '#54625a' : '#754c37', desk.x, y + 1.22, desk.z, desk.width, .16, desk.depth);
    for (const side of [-1, 1]) box('#9c6e4e', desk.x + side * (desk.width / 2 - .02), y + 1.22, desk.z, .06, .052, desk.depth + .03);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      box(redwood, desk.x + dx * (desk.width / 2 - .18), y + .62, desk.z + dz * (desk.depth / 2 - .18), .18, 1.2, .18);
    }
    const accents = desk.depth > 3 ? [-3.3, 0, 3.3] : [0];
    for (const offset of accents) {
      box('#bf9f60', desk.x, y + 1.32, desk.z + offset, .44, .035, .36);
      mesh('cylinder', '#263c39', [desk.x + .22, y + 1.365, desk.z + offset - .21], [.13, .09, .13]);
      box('#e6dcbb', desk.x - .32, y + 1.33, desk.z + offset + .11, .37, .05, .45);
    }
  }
  for (const x of [-4.45, 4.45]) {
    box(walnut, x, 5.5, -29.5, .045, 3, .045);
    box('#edc16f', x, 3.74, -29.5, .68, .61, .68).material = lampMaterial;
    for (const y of [3.4, 4.06]) box(redwood, x, y, -29.5, .76, .07, .76);
    for (const dx of [-.32, .32]) for (const dz of [-.32, .32]) box(redwood, x + dx, 3.74, -29.5 + dz, .036, .64, .036);
    glow(x, 3.4, -29.5, 16, 6.2);
  }
  const loftLamp = mesh('cylinder', '#edc58b', [0, STAIRS.rise + 1.66, -55], [.25, .33, .25]);
  loftLamp.material = lampMaterial;
  box(walnut, 0, STAIRS.rise + 1.38, -55, .62, .12, .48);
  glow(0, STAIRS.rise + 1.63, -54.65, 8, 5.5);
  sign('松 风 堂', -6.4, 3.85, -39.7, 4.9, 1.08, '#e7cf9b', '#594032');

  const centerX = (STAIRS.minX + STAIRS.maxX) / 2;
  const depth = STAIRS.bottomZ - STAIRS.topZ;
  const steps = 18;
  const tread = depth / steps;
  for (let index = 0; index < steps; index++) {
    const y = STAIRS.rise * (index + 1) / steps;
    const z = STAIRS.bottomZ - (index + .5) * tread;
    floor(index % 2 ? '#936345' : '#a3724d', centerX, .03 + y / 2, z, STAIRS.maxX - STAIRS.minX, y + .1, tread);
    box('#bd9468', centerX, y + .084, z + tread / 2 - .065, 2.64, .035, .13);
    if (index % 2 === 0) for (const x of [STAIRS.minX, STAIRS.maxX]) box(walnut, x, y + .53, z, .12, .95, .12);
  }
  for (const x of [STAIRS.minX, STAIRS.maxX]) {
    const handrail = box(redwood, x, STAIRS.rise / 2 + 1.08, STAIRS.bottomZ - depth / 2, .16, .13, Math.hypot(depth, STAIRS.rise));
    handrail.rotation.x = Math.atan2(STAIRS.rise, depth);
  }
  sign('↑ 二楼 · 藏卷楼', centerX - .3, 2.2, STAIRS.bottomZ + .9, 2.9, .57, '#f5dfa9', '#4c3c31');
  floor('#65513f', 0, STAIRS.rise - .15, -53, 23, .4, 8);
  for (let z = -49.2; z > -57; z -= .41) surfaceBox('wood', '#846c51', 0, STAIRS.rise + .066, z, 23, .028, .386).castShadow = false;
  box('#41636b', -.5, STAIRS.rise + .091, -52, 12.9, .036, 3.9);
  for (const x of [-6.7, 5.7]) box('#c1ac79', x, STAIRS.rise + .113, -52, .075, .014, 3.8);
  for (const [x, width] of [[-2, 18.8], [10.75, 1.5]]) {
    box(walnut, x, STAIRS.rise + 1.04, STAIRS.topZ, width, .14, .2);
    box(redwood, x, STAIRS.rise + .28, STAIRS.topZ, width, .11, .14);
    for (let dx = -width / 2 + .16; dx < width / 2; dx += .55) box(redwood, x + dx, STAIRS.rise + .6, STAIRS.topZ, .11, .94, .12);
  }
  for (const x of [-8.1, -3.9, 3.9, 8.1]) {
    box(walnut, x, 4.52, -56.35, 3.8, 2.64, .72);
    for (let row = 0; row < 3; row++) {
      box('#937559', x, 3.55 + row * .8, -55.99, 3.75, .12, .62);
      for (let column = 0; column < 5; column++) {
        const scroll = mesh('cylinder', ['#cbb989', '#e8d9a7', '#7d9381'][column % 3], [x - 1.27 + column * .62, 3.73 + row * .8, -55.7], [.21, .49, .21]);
        scroll.rotation.x = Math.PI / 2;
      }
    }
  }
  sign('藏 卷 楼', 0, 5.36, -56.4, 3.7, .94, '#e1dcc0', '#314e53');
  sign('松风入卷', 0, 4.28, -56.39, 2.65, 1.06, '#3a4f47', '#dfd1aa');
}
