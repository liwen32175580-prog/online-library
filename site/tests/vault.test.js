import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../src/client/domain/navigation.js';
import { buildBasementVault } from '../src/client/scene/basement-vault.js';
import { BASEMENT, STAIRS_DOWN, VAULT_SEATS, WORLD, floorHeightAt, isUpstairs, isWalkable, roomAt, stairEntryDestination, surfaceAt } from '../src/shared/world.js';

test('the cellar is a west wing room of its own with marble underfoot', () => {
  assert.equal(roomAt(-24, -35), 'vault');
  assert.equal(roomAt(-8.7, -30), 'lamplight');
  assert.equal(floorHeightAt(-24, -35), BASEMENT.floor);
  assert.equal(surfaceAt(-24, -35), 'stone');
  assert.equal(isUpstairs(-35), false);
  assert.ok(isWalkable(-24, -35));
  assert.equal(isWalkable(-36, -35), false);
});

test('the stair house drops from the ground floor, not from the loft', () => {
  assert.equal(floorHeightAt(-12.8, STAIRS_DOWN.topZ), 0);
  assert.equal(floorHeightAt(-12.8, STAIRS_DOWN.bottomZ), BASEMENT.floor);
  const middle = floorHeightAt(-12.8, (STAIRS_DOWN.topZ + STAIRS_DOWN.bottomZ) / 2);
  assert.ok(Math.abs(middle - BASEMENT.floor / 2) < .001);
  assert.ok(isWalkable(-12.8, -45));
  assert.equal(floorHeightAt(0, -45), 0);
  assert.equal(floorHeightAt(0, -53), STAIRS_DOWN.from + 3.2);
});

test('clicking a stair mouth commits to the far side', () => {
  assert.deepEqual(stairEntryDestination(-12.8, -42), { x: BASEMENT.maxX - 2, z: -47.5 });
  assert.deepEqual(stairEntryDestination(-16, -47.5), { x: -12.8, z: STAIRS_DOWN.topZ - 1.2 });
  assert.equal(stairEntryDestination(0, -42), null);
  assert.equal(stairEntryDestination(-24, -35), null);
});

test('cellar builder emits well-formed geometry calls', () => {
  const calls = [];
  const rec = (kind) => (...args) => { calls.push([kind, args]); return { material: {}, rotation: {}, castShadow: true }; };
  buildBasementVault({ box: rec('box'), surfaceBox: rec('surfaceBox'), solidBox: rec('solidBox'), floor: rec('floor'), mesh: rec('mesh'), sign: rec('sign'), glow: rec('glow'), lampMaterial: {} });
  assert.ok(calls.length > 50);
  for (const [kind, args] of calls) {
    if (kind === 'mesh') assert.ok(Array.isArray(args[2]) && Array.isArray(args[3]), 'mesh position/scale arrays');
    if (kind === 'box' || kind === 'solidBox') assert.equal(args.length, 7);
  }
});

test('every cellar chair can be approached from the spawn through the ground-floor door', () => {
  for (const seat of VAULT_SEATS) {
    const approach = { x: seat.x, z: seat.z + 1 };
    const path = findPath(WORLD.spawn, approach);
    assert.deepEqual(path.at(-1), approach, `vault chair ${seat.id}`);
    assert.equal(roomAt(approach.x, approach.z), 'vault');
  }
});
