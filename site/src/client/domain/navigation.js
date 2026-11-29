import { WORLD, isWalkable } from '../../shared/world.js';

const READER_CLEARANCE = .82;

export function hasObstacleClearance(x, z, obstacles, from) {
  return obstacles.every((obstacle) => {
    const separation = Math.hypot(x - obstacle.x, z - obstacle.z);
    if (separation >= (obstacle.clearance ?? READER_CLEARANCE)) return true;
    // Tolerance keeps grazing micro-steps on a cleared path from reading as pushing in.
    return from && separation > Math.hypot(from.x - obstacle.x, from.z - obstacle.z) - .05;
  });
}

export function clearPath(a, b, canWalk = isWalkable) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .15);
  for (let index = 1; index <= steps; index++) if (!canWalk(a.x + (b.x - a.x) * index / steps, a.z + (b.z - a.z) * index / steps)) return false;
  return true;
}

export function nearestWalkable(x, z, canWalk = isWalkable, radius = 2.5) {
  if (canWalk(x, z)) return { x, z };
  for (let ring = .25; ring <= radius; ring += .25) {
    const steps = Math.max(8, Math.round(ring * 16));
    for (let index = 0; index < steps; index++) {
      const angle = index / steps * Math.PI * 2;
      const point = { x: x + Math.cos(angle) * ring, z: z + Math.sin(angle) * ring };
      if (canWalk(point.x, point.z)) return point;
    }
  }
  return null;
}

/** Grid BFS followed by line-of-sight simplification; no physics engine needed. */
export function findPath(start, destination, canWalk = isWalkable) {
  if (!canWalk(destination.x, destination.z)) return [];
  if (clearPath(start, destination, canWalk)) return [destination];
  const step = .5;
  const width = Math.round((WORLD.maxX - WORLD.minX) / step) + 1;
  const height = Math.round((WORLD.maxZ - WORLD.minZ) / step) + 1;
  const cell = (point) => [Math.round((point.x - WORLD.minX) / step), Math.round((point.z - WORLD.minZ) / step)];
  const point = (key) => ({ x: key % width * step + WORLD.minX, z: Math.floor(key / width) * step + WORLD.minZ });
  const [sx, sz] = cell(start);
  let [tx, tz] = cell(destination);
  if (!canWalk(point(tz * width + tx).x, point(tz * width + tx).z)) {
    let closest;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const candidate = point((tz + dz) * width + tx + dx);
      const distance = Math.hypot(candidate.x - destination.x, candidate.z - destination.z);
      if (canWalk(candidate.x, candidate.z) && clearPath(candidate, destination, canWalk) && (!closest || distance < closest.distance)) closest = { x: tx + dx, z: tz + dz, distance };
    }
    if (!closest) return [];
    tx = closest.x; tz = closest.z;
  }
  const first = sz * width + sx, last = tz * width + tx;
  const parents = new Map([[first, null]]), queue = [first];
  for (let head = 0; head < queue.length && !parents.has(last); head++) {
    const key = queue[head], x = key % width, z = Math.floor(key / width);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, nz = z + dz, next = nz * width + nx;
      if (nx < 0 || nx >= width || nz < 0 || nz >= height || parents.has(next)) continue;
      const p = point(next);
      if (!canWalk(p.x, p.z) || !clearPath(key === first ? start : point(key), p, canWalk)) continue;
      parents.set(next, key); queue.push(next);
    }
  }
  if (!parents.has(last)) return [];
  const path = [destination];
  for (let key = last; key !== first; key = parents.get(key)) path.unshift(point(key));
  const simplified = [];
  let anchor = start;
  for (let index = 0; index < path.length;) {
    let far = index;
    if (!clearPath(anchor, path[far], canWalk)) return [];
    while (far + 1 < path.length && clearPath(anchor, path[far + 1], canWalk)) far++;
    simplified.push(path[far]); anchor = path[far]; index = far + 1;
  }
  return simplified;
}
