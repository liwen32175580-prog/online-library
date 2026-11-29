// Single source for geometry, collision, navigation and server seat proximity.
export const WORLD = Object.freeze({ minX: -38, maxX: 38, minZ: -57, maxZ: 46, spawn: { x: 0, z: 31, yaw: Math.PI }, radius: .32 });
export const LIBRARY_ENTRANCE_Z = 5;
export const HALL = Object.freeze({ startZ: -12, endZ: -21, halfWidth: 3 });
export const STUDY = Object.freeze({ frontZ: HALL.endZ, backZ: WORLD.minZ, halfWidth: 11.5 });
export const STAIRS = Object.freeze({ minX: 7.4, maxX: 10, bottomZ: -32.7, topZ: -49, rise: 3.2 });
// The cellar is a west wing: one floor height per (x,z), so it cannot sit under the loft.
export const BASEMENT = Object.freeze({ minX: -34.5, maxX: -14.1, frontZ: -21, backZ: -49, floor: -4.6 });
export const STAIRS_DOWN = Object.freeze({ minX: -14.1, maxX: -11.5, topZ: -41, bottomZ: -49, from: 0, to: BASEMENT.floor });
export const inCellar = (x, z) => x > BASEMENT.minX && x < BASEMENT.maxX && z > BASEMENT.backZ && z < BASEMENT.frontZ;
export const inStairHouse = (x, z) => x > STAIRS_DOWN.minX && x < STAIRS_DOWN.maxX && z >= STAIRS_DOWN.bottomZ && z <= STAIRS_DOWN.topZ;
export const CAMPUS_GATE = { z: 28, postX: 6.2 };
export const CAMPUS_BUILDINGS = [-1, 1].map((side) => ({ x: side * 15, z: 16, width: 4.8, depth: 4.6 }));
export const CAMPUS_POND = { x: -9.25, z: 20.5, width: 7, depth: 5.4 };
export const PAVILION_POSTS = [7.25, 9.75].flatMap((x) => [9.9, 11.1].map((z) => ({ x, z, width: .45, depth: .45 })));
export const isInsideLibrary = (x, z) => inCellar(x, z) || inStairHouse(x, z) || (z < LIBRARY_ENTRANCE_Z && z > STUDY.backZ && Math.abs(x) < (z < STUDY.frontZ ? STUDY.halfWidth : z < HALL.startZ ? HALL.halfWidth : 10));
export const isUpstairs = (z) => z <= STAIRS.topZ && z >= STUDY.backZ;

export function floorHeightAt(x, z) {
  if (inCellar(x, z)) return BASEMENT.floor;
  if (inStairHouse(x, z)) {
    return STAIRS_DOWN.from + (STAIRS_DOWN.to - STAIRS_DOWN.from) * (STAIRS_DOWN.topZ - z) / (STAIRS_DOWN.topZ - STAIRS_DOWN.bottomZ);
  }
  if (isUpstairs(z)) return STAIRS.rise;
  if (x < STAIRS.minX || x > STAIRS.maxX || z >= STAIRS.bottomZ) return 0;
  return STAIRS.rise * (STAIRS.bottomZ - z) / (STAIRS.bottomZ - STAIRS.topZ);
}

export function surfaceAt(x, z) {
  if (inCellar(x, z)) return 'stone';
  if (isInsideLibrary(x, z)) return 'wood';
  if (z >= LIBRARY_ENTRANCE_Z && Math.abs(x) <= 3.6) return 'stone';
  if (z >= 9.9 && z <= 12.1 && x >= -13.6 && x <= -1.9) return 'stone';
  if (z >= 22.9 && z <= 25.3 && x >= -8.4 && x <= 6.5) return 'stone';
  return 'grass';
}

export function roomAt(x, z) {
  if (inCellar(x, z)) return 'vault';
  if (inStairHouse(x, z)) return 'lamplight';
  if (!isInsideLibrary(x, z)) return null;
  return z < HALL.endZ ? 'lamplight' : 'rain';
}

export function upcomingRoom(x, z, yaw) {
  if (Math.abs(x) >= 3) return null;
  if (z >= 5 && z <= 13 && Math.cos(yaw) < 0) return 'rain';
  if (z < HALL.startZ && z >= HALL.endZ) return Math.cos(yaw) < 0 ? 'lamplight' : 'rain';
  return null;
}

export const DESKS = [-7, -2, 3].flatMap((z) => [-4.4, 4.4].map((x) => ({ x, z })));
export const SEATS = DESKS.flatMap((desk, index) => [
  { id: index * 2 + 1, x: desk.x - 1.8, z: desk.z, yaw: Math.PI / 2 },
  { id: index * 2 + 2, x: desk.x + 1.8, z: desk.z, yaw: -Math.PI / 2 },
]);
export const STUDY_DESKS = [
  ...[-4.45, 4.45].map((x) => ({ x, z: -29.5, width: 2.3, depth: 9.3 })),
  ...[-26, -33.5].map((z) => ({ x: -8.5, z, width: 2.65, depth: 1.75 })),
  ...[-53.5].flatMap((z) => [-7, 5].map((x) => ({ x, z, width: 2.65, depth: 1.75 }))),
];
export const STUDY_SEATS = [
  ...[-26.5, -28.5, -30.5, -32.5].flatMap((z) => [-2.8, 2.8].map((x) => ({ x, z, yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2 }))),
  ...[-26, -33.5].map((z) => ({ x: -6.7, z, yaw: -Math.PI / 2 })),
  { x: -5.2, z: -53.5, yaw: -Math.PI / 2 },
  { x: 3.2, z: -53.5, yaw: Math.PI / 2 },
].map((seat, index) => ({ ...seat, id: index + 1 }));
export const VAULT_DESKS = [-27, -35, -43].flatMap((z) => [-27.5, -20.5].map((x) => ({ x, z, width: 2.65, depth: 1.65 })));
export const VAULT_SEATS = VAULT_DESKS.flatMap((desk, index) => [
  { id: index * 2 + 1, x: desk.x - 1.8, z: desk.z, yaw: Math.PI / 2 },
  { id: index * 2 + 2, x: desk.x + 1.8, z: desk.z, yaw: -Math.PI / 2 },
]);
export const seatsForRoom = (roomId) => roomId === 'lamplight' ? STUDY_SEATS : roomId === 'vault' ? VAULT_SEATS : SEATS;
export const seatById = (id, roomId) => seatsForRoom(roomId).find((seat) => seat.id === id);
export const TREES = [
  [-11.8, 9, 1.04], [12.2, 9, .93], [-8.7, 13, .88], [8.9, 15, 1.08],
  [-14.1, 22, 1.15], [11, 21, 1.13], [-9.4, 25.5, 1.06], [9.9, 26.5, .92],
  [-13.5, 33, .96], [13, 33, 1.04],
].map(([x, z, scale]) => ({ x, z, scale }));
export const CAMPUS_BELT = Array.from({ length: 42 }, (_, index) => {
  const row = Math.floor(index / 2);
  return { x: (index % 2 ? 1 : -1) * (19 + (row % 11) * 1.6), z: 41 - row * 4.1, scale: .85 + (row % 5) * .2 };
});
export const OBSTACLES = [
  ...TREES.map(({ x, z, scale }) => ({ x, z, width: .4 * scale, depth: .4 * scale })),
  ...CAMPUS_BELT.map(({ x, z, scale }) => ({ x, z, width: .4 * scale, depth: .4 * scale })),
  ...DESKS.map(({ x, z }) => ({ x, z, width: 2.65, depth: 1.65 })),
  { x: -10, z: -3.5, width: .35, depth: 17 },
  { x: 10, z: -3.5, width: .35, depth: 17 },
  ...[HALL.startZ, HALL.endZ].flatMap((z) => [-1, 1].map((side) => ({ x: side * 6.5, z, width: 7.5, depth: .4 }))),
  { x: -6.3, z: 5, width: 7.4, depth: .4 },
  { x: 6.3, z: 5, width: 7.4, depth: .4 },
  { x: -8.95, z: -5, width: 1.1, depth: 10 },
  { x: 8.95, z: -5, width: 1.1, depth: 10 },
  ...CAMPUS_BUILDINGS,
  ...[-1, 1].map((side) => ({ x: side * CAMPUS_GATE.postX, z: CAMPUS_GATE.z, width: .86, depth: .86 })),
  ...[-1, 1].map((side) => ({ x: side * 6.8, z: 24.6, width: 2.6, depth: .9 })),
  ...PAVILION_POSTS,
  ...STUDY_DESKS,
  { x: STUDY.halfWidth, z: -35, width: .48, depth: 28 },
  // West wall leaves a doorway at the north-west corner, into the stair house head.
  { x: -STUDY.halfWidth, z: -31, width: .48, depth: 20 },
  { x: -STUDY.halfWidth, z: -50.25, width: .48, depth: 13.5 },
  ...[STAIRS.minX, STAIRS.maxX].map((x) => ({ x, z: (STAIRS.bottomZ + STAIRS.topZ) / 2, width: .15, depth: STAIRS.bottomZ - STAIRS.topZ })),
  { x: -2, z: STAIRS.topZ, width: 18.8, depth: .28 },
  { x: 10.8, z: STAIRS.topZ, width: 1.6, depth: .28 },
  // Enclosed stair house at the north-west corner, dropping from the ground floor.
  { x: STAIRS_DOWN.minX, z: -43.5, width: .4, depth: 5 },
  { x: (STAIRS_DOWN.minX + STAIRS_DOWN.maxX) / 2, z: STAIRS_DOWN.topZ, width: 2.6, depth: .4 },
  { x: (STAIRS_DOWN.minX + STAIRS_DOWN.maxX) / 2, z: STAIRS_DOWN.bottomZ, width: 2.6, depth: .4 },
  // Cellar wing walls; the east wall opens onto the stair house foot.
  { x: BASEMENT.maxX, z: -33.5, width: .48, depth: 25 },
  // North hall back wall under the loft, leaving the up-stair gap.
  { x: -2.05, z: STAIRS.topZ, width: 18.9, depth: .4 },
  { x: 10.75, z: STAIRS.topZ, width: 1.5, depth: .4 },
  { x: (BASEMENT.minX + BASEMENT.maxX) / 2, z: BASEMENT.frontZ, width: BASEMENT.maxX - BASEMENT.minX, depth: .48 },
  { x: (BASEMENT.minX + BASEMENT.maxX) / 2, z: BASEMENT.backZ, width: BASEMENT.maxX - BASEMENT.minX, depth: .48 },
  { x: BASEMENT.minX, z: -35, width: .48, depth: 28 },
  ...VAULT_DESKS,
];

export function isWalkable(x, z) {
  const r = WORLD.radius;
  const pondDistance = Math.hypot((x - CAMPUS_POND.x) / (CAMPUS_POND.width / 2 + r), (z - CAMPUS_POND.z) / (CAMPUS_POND.depth / 2 + r));
  if (!Number.isFinite(x) || !Number.isFinite(z) || pondDistance < 1) return false;
  if (OBSTACLES.some((box) => Math.abs(x - box.x) < box.width / 2 + r && Math.abs(z - box.z) < box.depth / 2 + r)) return false;
  // Doorway corridors are checked first: wall lines belong to neither room margin.
  if (x > STAIRS_DOWN.minX && x < -STUDY.halfWidth + .6 && z > STAIRS_DOWN.topZ - 2.5 && z < STAIRS_DOWN.topZ + .5) return true;
  if (x > BASEMENT.maxX - .6 && x < STAIRS_DOWN.maxX && z > STAIRS_DOWN.bottomZ + .3 && z < STAIRS_DOWN.bottomZ + 3.5) return true;
  if (inCellar(x, z)) return x > BASEMENT.minX + r && x < BASEMENT.maxX - r && z > BASEMENT.backZ + r && z < BASEMENT.frontZ - r;
  if (inStairHouse(x, z)) return x > STAIRS_DOWN.minX + r && x < STAIRS_DOWN.maxX - r;
  const width = z >= HALL.startZ ? WORLD.maxX : z >= HALL.endZ ? HALL.halfWidth : STUDY.halfWidth;
  return Math.abs(x) <= width - r && z >= WORLD.minZ + r && z <= WORLD.maxZ - r;
}

/** Clicks in a stair mouth commit to the far side, so one click crosses levels. */
export function stairEntryDestination(x, z) {
  const centerX = (STAIRS_DOWN.minX + STAIRS_DOWN.maxX) / 2;
  if (x > STAIRS_DOWN.minX - 2 && x < STAIRS_DOWN.maxX + 2.5 && z > STAIRS_DOWN.topZ - 2.5 && z < STAIRS_DOWN.topZ + 2.5) {
    return { x: BASEMENT.maxX - 2, z: -47.5 };
  }
  if (x > BASEMENT.maxX - 3 && x < STAIRS_DOWN.maxX && z > STAIRS_DOWN.bottomZ - 1 && z < STAIRS_DOWN.bottomZ + 4) {
    return { x: centerX, z: STAIRS_DOWN.topZ - 1.2 };
  }
  return null;
}

export function nearestSeat(x, z, maxDistance = 2, roomId = roomAt(x, z)) {
  return seatsForRoom(roomId).map((seat) => ({ ...seat, distance: Math.hypot(seat.x - x, seat.z - z) })).filter((seat) => seat.distance <= maxDistance).sort((a, b) => a.distance - b.distance)[0] || null;
}
