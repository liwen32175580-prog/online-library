import { BASEMENT, STAIRS_DOWN, VAULT_DESKS } from '../../shared/world.js';

/** Cellar west wing in dark lacquer, brass and jade marble, reached by a stair house off the ground floor. */
export function buildBasementVault({ box, surfaceBox, solidBox, floor, mesh, sign, glow, lampMaterial }) {
  const lacquer = '#2b1d16';
  const brass = '#c9a227';
  const jade = '#3f6b52';
  const centerX = (BASEMENT.minX + BASEMENT.maxX) / 2;
  const centerZ = (BASEMENT.frontZ + BASEMENT.backZ) / 2;
  const width = BASEMENT.maxX - BASEMENT.minX;
  const depth = BASEMENT.frontZ - BASEMENT.backZ;
  const y = BASEMENT.floor;

  floor('#201612', centerX, y - .012, centerZ, width, .12, depth);
  for (let z = BASEMENT.backZ + .4; z < BASEMENT.frontZ; z += .62) {
    surfaceBox('stone', Math.round(z * 10) % 3 ? '#cfc9b8' : '#ded8c6', centerX, y + .061, z, width - .6, .038, .575).castShadow = false;
  }
  box(jade, centerX, y + .087, centerZ, 6.4, .027, depth - 2.4).castShadow = false;
  for (const dx of [-3.05, 3.05]) box(brass, centerX + dx, y + .107, centerZ, .035, .011, depth - 2.6).castShadow = false;

  solidBox(lacquer, BASEMENT.minX, y + 2, centerZ, .42, 4, depth);
  solidBox(lacquer, BASEMENT.maxX, y + 2, -33.5, .42, 4, 25);
  solidBox(lacquer, centerX, y + 2, BASEMENT.frontZ, width, 4, .42);
  solidBox(lacquer, centerX, y + 2, BASEMENT.backZ, width, 4, .42);
  for (const z of [-25, -31, -37, -43]) {
    box(brass, BASEMENT.minX + .26, y + 1.5, z, .1, 2.2, .16);
    box('#4a3527', BASEMENT.minX + .34, y + 1.45, z - 1.1, .16, 1.9, 1.5);
    for (const row of [0, 1, 2]) box(brass, BASEMENT.minX + .42, y + .75 + row * .62, z - 1.1, .06, .05, 1.4);
  }
  // Hearth on the west wall.
  solidBox('#d8d2c0', BASEMENT.minX + .3, y + 1.1, centerZ, .5, 2.2, 5.4);
  box('#1a0f0a', BASEMENT.minX + .58, y + .8, centerZ, .3, 1.3, 3.2);
  mesh('cylinder', '#e2703a', [BASEMENT.minX + .72, y + .62, centerZ], [.5, .34, 1.1]).material = lampMaterial;
  glow(BASEMENT.minX + 1.5, y + 1.1, centerZ, 12, 7);
  const hearthSign = sign('玄 金 秘 阁', BASEMENT.minX + .24, y + 2.35, centerZ, 4.2, .8, '#e8c56a', '#241812');
  hearthSign.rotation.y = Math.PI / 2;

  // Coffered ceiling stays below the campus ground slab so the cellar reads underground.
  box('#1a120c', centerX, -.75, centerZ, width, .3, depth).castShadow = false;
  for (const z of [-25, -31, -37, -43]) box(brass, centerX, -.94, z, width, .08, .14).castShadow = false;
  for (const dx of [-6.8, 0, 6.8]) box(brass, centerX + dx, -.94, centerZ, .14, .08, depth).castShadow = false;
  for (const dx of [-6.8, 0, 6.8]) for (const dz of [-7, 7]) {
    mesh('cylinder', brass, [centerX + dx, -1.15, centerZ + dz], [.5, .1, .5]);
    mesh('cylinder', '#f4d791', [centerX + dx, -1.32, centerZ + dz], [.34, .16, .34]).material = lampMaterial;
    glow(centerX + dx, y + 2.1, centerZ + dz, 8, 6);
  }

  // Enclosed stair house west of the study: ground-floor door, drop to the cellar.
  const houseX = (STAIRS_DOWN.minX + STAIRS_DOWN.maxX) / 2;
  const houseZ = (STAIRS_DOWN.topZ + STAIRS_DOWN.bottomZ) / 2;
  const run = STAIRS_DOWN.topZ - STAIRS_DOWN.bottomZ;
  solidBox(lacquer, STAIRS_DOWN.minX, 1.3, -43.5, .4, 2.6, 5);
  solidBox(lacquer, houseX, 1.3, STAIRS_DOWN.topZ, 2.6, 2.6, .4);
  solidBox(lacquer, houseX, 1.3, STAIRS_DOWN.bottomZ, 2.6, 2.6, .4);
  box('#1a120c', houseX, 2.6, houseZ, 2.6, .3, run).castShadow = false;
  box(brass, -STAIRS_DOWN.maxX - .02, 1.5, -41.25, .12, 2.2, .16);
  box(brass, -STAIRS_DOWN.maxX - .02, 1.5, -43.4, .12, 2.2, .16);
  box(brass, -STAIRS_DOWN.maxX - .02, 2.62, -42.32, .12, .14, 2.3);
  const doorSign = sign('↓ 地下 · 玄金秘阁', -10.7, 2, -42.3, 2.6, .5, '#e8c56a', '#241812');
  doorSign.rotation.y = Math.PI / 2;
  box(brass, BASEMENT.maxX - .02, y + 1.5, -46.2, .12, 2.2, .16);
  box(brass, BASEMENT.maxX - .02, y + 1.5, -48.8, .12, 2.2, .16);
  box(brass, BASEMENT.maxX - .02, y + 2.62, -47.5, .12, .14, 2.8);
  const steps = 12;
  const tread = run / steps;
  for (let index = 0; index < steps; index++) {
    const level = STAIRS_DOWN.from + (STAIRS_DOWN.to - STAIRS_DOWN.from) * (index + 1) / steps;
    const z = STAIRS_DOWN.topZ - (index + .5) * tread;
    floor(index % 2 ? '#cfc9b8' : '#ded8c6', houseX, level - .2, z, STAIRS_DOWN.maxX - STAIRS_DOWN.minX, .4, tread);
    box(brass, houseX, level + .02, z + tread / 2 - .06, 2.4, .035, .12);
    if (index % 2 === 0) for (const x of [STAIRS_DOWN.minX + .12, STAIRS_DOWN.maxX - .12]) box(brass, x, level + .5, z, .1, .9, .1);
  }
  for (const x of [STAIRS_DOWN.minX + .12, STAIRS_DOWN.maxX - .12]) {
    const rail = box(brass, x, (STAIRS_DOWN.from + STAIRS_DOWN.to) / 2 + 1, houseZ, .12, .1, Math.hypot(run, STAIRS_DOWN.from - STAIRS_DOWN.to));
    rail.rotation.x = -Math.atan2(STAIRS_DOWN.from - STAIRS_DOWN.to, run);
  }
  glow(houseX, 1.9, houseZ, 5, 4);

  for (const desk of VAULT_DESKS) {
    surfaceBox('wood', lacquer, desk.x, y + 1.22, desk.z, desk.width, .16, desk.depth);
    box(brass, desk.x, y + 1.31, desk.z, desk.width + .04, .03, desk.depth + .04);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) box(brass, desk.x + dx * (desk.width / 2 - .16), y + .62, desk.z + dz * (desk.depth / 2 - .16), .14, 1.2, .14);
    mesh('cylinder', '#263c39', [desk.x, y + 1.42, desk.z + .5], [.12, .1, .12]);
    mesh('cylinder', '#f4d791', [desk.x, y + 1.55, desk.z + .5], [.16, .09, .16]).material = lampMaterial;
    glow(desk.x, y + 1.7, desk.z + .5, 3.4, 2.6);
  }
}
