import test from 'node:test';
import assert from 'node:assert/strict';
import { createStepGait, STEP_LENGTH } from '../src/client/domain/step-gait.js';
import { findPath, hasObstacleClearance, nearestWalkable } from '../src/client/domain/navigation.js';
import { CAMPUS_BELT, SEATS, STUDY_SEATS, WORLD, isWalkable, surfaceAt } from '../src/shared/world.js';

test('one footfall per stride and reset clears the remainder', () => {
  const gait = createStepGait();
  assert.equal(gait.advance(.3), false);
  assert.equal(gait.advance(.3), false);
  assert.equal(gait.advance(.2), true);
  assert.equal(gait.advance(STEP_LENGTH), true);
  gait.reset();
  assert.equal(gait.advance(.7), false);
});

test('surfaces follow the paving: path stone, lawn grass, floors wood', () => {
  assert.equal(surfaceAt(0, 20), 'stone');
  assert.equal(surfaceAt(8, 20), 'grass');
  assert.equal(surfaceAt(-20, 20), 'grass');
  assert.equal(surfaceAt(-7, 11), 'stone');
  assert.equal(surfaceAt(0, 24.1), 'stone');
  assert.equal(surfaceAt(0, -5), 'wood');
  assert.equal(surfaceAt(8.7, -36), 'wood');
});

test('the lawn beyond the old path rectangle is walkable and routable', () => {
  assert.ok(isWalkable(24, 20));
  assert.ok(isWalkable(-14, 0));
  assert.ok(isWalkable(-20, 30));
  assert.equal(isWalkable(24, 50), false);
  assert.ok(findPath(WORLD.spawn, { x: 20, z: 15 }).length > 0);
  assert.ok(findPath(WORLD.spawn, { x: -14, z: 0 }).length > 0);
});

test('the tree belt is walkable between trunks but not through them', () => {
  assert.ok(isWalkable(30, 20));
  assert.ok(isWalkable(-30, 10));
  assert.ok(isWalkable(24, 42));
  const trunk = CAMPUS_BELT[4];
  assert.equal(isWalkable(trunk.x, trunk.z), false);
  assert.ok(findPath(WORLD.spawn, { x: 30, z: 20 }).length > 0);
});

test('a reader pressed against a desk edge still gets a detour path', () => {
  const chairs = [...SEATS, ...STUDY_SEATS].map((seat) => ({ ...seat, clearance: .69 }));
  const start = { x: -6.05, z: -2 };
  const canWalk = (x, z) => isWalkable(x, z) && hasObstacleClearance(x, z, chairs, start);
  const path = findPath(start, { x: 0, z: -4.5 }, canWalk);
  assert.ok(path.length > 0);
  const first = path[0];
  const length = Math.hypot(first.x - start.x, first.z - start.z);
  const travel = Math.min(2.65 / 60, length);
  const step = { x: start.x + (first.x - start.x) / length * travel, z: start.z + (first.z - start.z) / length * travel };
  assert.ok(canWalk(step.x, step.z));
});

test('solid click targets snap to the nearest walkable spot', () => {
  const snapped = nearestWalkable(-4.4, -2);
  assert.ok(snapped && isWalkable(snapped.x, snapped.z));
  assert.ok(Math.hypot(snapped.x + 4.4, snapped.z + 2) <= 2.5);
  assert.equal(nearestWalkable(80, 10), null);
  assert.deepEqual(nearestWalkable(0, 20), { x: 0, z: 20 });
});

test('pushing deeper into a reader stays blocked despite the grazing tolerance', () => {
  const readers = [{ x: 0, z: 20 }];
  assert.equal(hasObstacleClearance(0, 19.7, readers, { x: 0, z: 19.8 }), true);
  assert.equal(hasObstacleClearance(0, 19.9, readers, { x: 0, z: 19.8 }), false);
});
