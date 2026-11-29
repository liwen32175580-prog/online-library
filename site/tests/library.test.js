import test from 'node:test';
import assert from 'node:assert/strict';
import { createSqliteRepository } from '../src/server/repositories/sqlite.js';
import { LibraryService } from '../src/server/application/library-service.js';
import { seatById } from '../src/shared/world.js';

function setup(t) {
  const repository = createSqliteRepository(':memory:');
  t.after(() => repository.close());
  let now = 100_000;
  return { library: new LibraryService(repository, () => now), advance: (ms) => { now += ms; } };
}

test('concurrent claims allow one reader and preserve the losers old seat', async (t) => {
  const { library } = setup(t);
  await library.enter('reader-a');
  await library.enter('reader-b');
  await library.updatePosition('reader-a', { ...seatById(1), yaw: 0 });
  await library.updatePosition('reader-b', { ...seatById(2), yaw: 0 });
  await library.claimSeat('reader-b', { roomId: 'rain', seatId: 2 });
  const claims = await Promise.allSettled([
    library.claimSeat('reader-a', { roomId: 'rain', seatId: 1 }),
    library.claimSeat('reader-b', { roomId: 'rain', seatId: 1 }),
  ]);
  assert.equal(claims.filter((item) => item.status === 'fulfilled').length, 1);
  assert.ok(['SEAT_TAKEN', 'TOO_FAR'].includes(claims[1].reason.code));
  const state = await library.state('reader-b');
  assert.equal(state.me.seatId, 2);
  assert.equal(state.rooms[0].online, 2);
  assert.equal(JSON.stringify(state).includes('reader-a'), false);
});

test('expired readers disappear and their seat can be claimed', async (t) => {
  const { library, advance } = setup(t);
  await library.enter('reader-a');
  await library.updatePosition('reader-a', { ...seatById(1), yaw: 0 });
  await library.claimSeat('reader-a', { roomId: 'rain', seatId: 1 });
  advance(76_000);
  await library.enter('reader-b');
  await library.updatePosition('reader-b', { ...seatById(1), yaw: 0 });
  await library.claimSeat('reader-b', { roomId: 'rain', seatId: 1 });
  const state = await library.state('reader-b');
  assert.equal(state.rooms[0].online, 1);
  assert.equal(state.rooms[0].seats[0].isSelf, true);
});

test('moving releases the old seat, release is idempotent, invalid seats fail', async (t) => {
  const { library } = setup(t);
  await library.enter('reader-a');
  await library.updatePosition('reader-a', { ...seatById(3), yaw: 0 });
  await library.claimSeat('reader-a', { roomId: 'rain', seatId: 3 });
  await library.move('reader-a', 'forest');
  assert.equal((await library.state('reader-a')).rooms[0].seats.length, 0);
  await library.release('reader-a');
  await library.release('reader-a');
  await assert.rejects(library.claimSeat('reader-a', { roomId: 'forest', seatId: 13 }), { code: 'INVALID_SEAT' });
  await assert.rejects(library.claimSeat('unknown', { roomId: 'rain', seatId: 1 }), { code: 'SESSION_EXPIRED' });
});

test('simultaneous anonymous session restores are idempotent', async (t) => {
  const { library } = setup(t);
  const readers = await Promise.all([library.enter('same-reader'), library.enter('same-reader')]);
  assert.equal(readers[0].name, readers[1].name);
  assert.equal((await library.state('same-reader')).rooms[0].online, 1);
});
