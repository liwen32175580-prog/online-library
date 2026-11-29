import test from 'node:test';
import assert from 'node:assert/strict';
import { createSqliteRepository } from '../src/server/repositories/sqlite.js';
import { LibraryService } from '../src/server/application/library-service.js';
import { SEATS, STUDY_SEATS, isWalkable, nearestSeat, WORLD } from '../src/shared/world.js';

test('spawn is walkable and tables/walls are solid', () => {
  assert.ok(isWalkable(WORLD.spawn.x, WORLD.spawn.z));
  assert.equal(isWalkable(-4.4, -7), false);
  assert.equal(isWalkable(10, -2), false);
  assert.equal(nearestSeat(0, 31), null);
  assert.equal(nearestSeat(SEATS[0].x, SEATS[0].z).id, 1);
});

test('remote sit is rejected, a reader must walk close to the chair', async (t) => {
  const repo = createSqliteRepository(':memory:');
  t.after(() => repo.close());
  const library = new LibraryService(repo);
  await library.enter('walker');
  await assert.rejects(library.claimSeat('walker', { roomId: 'rain', seatId: 1 }), { code: 'TOO_FAR' });
  await library.updatePosition('walker', { x: SEATS[0].x, z: SEATS[0].z, yaw: 0 });
  await library.claimSeat('walker', { roomId: 'rain', seatId: 1 });
  assert.equal((await library.state('walker')).me.seatId, 1);
});

test('crossing the hall updates venue counts and claiming upstairs uses the study layout', async (t) => {
  const repo = createSqliteRepository(':memory:');
  t.after(() => repo.close());
  const library = new LibraryService(repo);
  await library.enter('walker');
  await library.setAvatar('walker', 'scribe');
  await library.updatePosition('walker', { x: 0, z: -19, yaw: Math.PI });
  assert.equal((await library.state('walker')).me.roomId, 'rain');
  await library.updatePosition('walker', { x: 0, z: -22, yaw: Math.PI });
  const chair = STUDY_SEATS[10];
  await library.updatePosition('walker', { x: chair.x, z: chair.z + 1, yaw: chair.yaw });
  await library.claimSeat('walker', { roomId: 'lamplight', seatId: chair.id });
  const state = await library.state('walker');
  assert.equal(state.me.avatar, 'scribe');
  assert.equal(state.me.z, chair.z);
  assert.equal(state.rooms.find((room) => room.id === 'rain').online, 0);
  assert.equal(state.rooms.find((room) => room.id === 'lamplight').online, 1);
});

test('full room queues FIFO and reserves a released seat without teleporting the reader', async (t) => {
  const repo = createSqliteRepository(':memory:');
  t.after(() => repo.close());
  const library = new LibraryService(repo);
  for (const seat of SEATS) {
    const id = `seated-${seat.id}`;
    await library.enter(id);
    await library.updatePosition(id, { x: seat.x, z: seat.z, yaw: 0 });
    await library.claimSeat(id, { roomId: 'rain', seatId: seat.id });
  }
  await library.enter('waiter-a');
  await library.enter('waiter-b');
  await library.joinQueue('waiter-a');
  await library.joinQueue('waiter-b');
  const originalPosition = (await library.state('waiter-a')).me;
  assert.equal((await library.state('waiter-b')).me.queuePosition, 2);
  await library.release('seated-1');
  const state = await library.state('waiter-a');
  assert.equal(state.me.reservedSeatId, 1);
  assert.equal(state.me.seatId, null);
  assert.equal(state.me.z, originalPosition.z);
  assert.equal(state.me.x, originalPosition.x);
  assert.equal((await library.state('waiter-b')).me.queuePosition, 1);
  await library.updatePosition('waiter-b', { x: SEATS[0].x, z: SEATS[0].z, yaw: 0 });
  await assert.rejects(library.claimSeat('waiter-b', { roomId: 'rain', seatId: 1 }), { code: 'SEAT_TAKEN' });
});
