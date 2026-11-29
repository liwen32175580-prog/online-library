import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath, clearPath, hasObstacleClearance } from '../src/client/domain/navigation.js';
import { CAMPUS_POND, PAVILION_POSTS, floorHeightAt, isWalkable, roomAt, SEATS, STAIRS, STUDY_SEATS, WORLD } from '../src/shared/world.js';

test('click path enters the library through its doorway and avoids desks', () => {
  const start = WORLD.spawn;
  const target = { x: -6.2, z: -7 };
  const path = findPath(start, target);
  assert.ok(path.length > 0);
  let previous = start;
  for (const waypoint of path) { assert.ok(isWalkable(waypoint.x, waypoint.z)); assert.ok(clearPath(previous, waypoint)); previous = waypoint; }
  assert.deepEqual(path.at(-1), target);
});

test('table interior and outside-world destinations never create walking paths', () => {
  assert.deepEqual(findPath(WORLD.spawn, { x: -4.4, z: -7 }), []);
  assert.deepEqual(findPath(WORLD.spawn, { x: 80, z: 10 }), []);
});

test('a reader blocking the aisle makes the click path detour without crossing their space', () => {
  const start = { x: 0, z: 23 };
  const target = { x: 0, z: 17 };
  const readers = [{ x: 0, z: 20 }];
  const canWalk = (x, z) => isWalkable(x, z) && hasObstacleClearance(x, z, readers);
  const path = findPath(start, target, canWalk);
  assert.ok(path.length > 1);
  assert.deepEqual(path.at(-1), target);
  let previous = start;
  for (const waypoint of path) {
    assert.ok(clearPath(previous, waypoint, canWalk));
    previous = waypoint;
  }
});

test('an overlapping spawn can move apart but cannot push farther into another reader', () => {
  const readers = [{ x: 0, z: 20 }];
  assert.equal(hasObstacleClearance(0, 19.7, readers, { x: 0, z: 19.8 }), true);
  assert.equal(hasObstacleClearance(0, 19.9, readers, { x: 0, z: 19.8 }), false);
});

test('the rain pavilion has a clear passage between solid posts and the pond stays outside the path', () => {
  const entrance = { x: 8.5, z: 13 };
  const exit = { x: 8.5, z: 8 };
  assert.deepEqual(findPath(entrance, exit), [exit]);
  for (const post of PAVILION_POSTS) assert.equal(isWalkable(post.x, post.z), false);
  assert.equal(isWalkable(CAMPUS_POND.x, CAMPUS_POND.z), false);
  assert.ok(isWalkable(CAMPUS_POND.x + CAMPUS_POND.width / 2, CAMPUS_POND.z + CAMPUS_POND.depth / 2));
});

test('the study has a clear central aisle and every downstairs study chair can be approached', () => {
  const chairs = STUDY_SEATS.map((seat) => ({ ...seat, clearance: .69 }));
  const walk = (x, z) => isWalkable(x, z) && hasObstacleClearance(x, z, chairs);
  for (const x of [-1.3, 0, 1.3]) assert.ok(clearPath({ x, z: -21.1 }, { x, z: -34.5 }, walk));
  for (const chair of chairs.slice(0, 10)) {
    const approach = { x: chair.x, z: chair.z + 1 };
    assert.deepEqual(findPath({ x: 0, z: -22 }, approach, walk).at(-1), approach, `chair ${chair.id}`);
  }
});

test('connects the entrance to the upstairs seats through the hall and staircase', () => {
  const chair = STUDY_SEATS[10];
  const target = { x: chair.x, z: chair.z + 1 };
  const canWalk = (x, z) => isWalkable(x, z) && hasObstacleClearance(x, z, [...SEATS, ...STUDY_SEATS]);
  const path = findPath(WORLD.spawn, target, canWalk);
  assert.deepEqual(path.at(-1), target);
  assert.equal(roomAt(target.x, target.z), 'lamplight');
  assert.equal(floorHeightAt(target.x, target.z), STAIRS.rise);
  assert.equal(isWalkable(0, STAIRS.topZ), false);
  assert.ok(isWalkable((STAIRS.minX + STAIRS.maxX) / 2, STAIRS.topZ));
  const halfway = floorHeightAt((STAIRS.minX + STAIRS.maxX) / 2, (STAIRS.bottomZ + STAIRS.topZ) / 2);
  assert.ok(Math.abs(halfway - STAIRS.rise / 2) < .001);
});
