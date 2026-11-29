import test from 'node:test';
import assert from 'node:assert/strict';
import { createSqliteRepository } from '../src/server/repositories/sqlite.js';
import { LibraryService } from '../src/server/application/library-service.js';
import { createApiHandler } from '../src/server/http/api.js';
import { WORLD, seatById } from '../src/shared/world.js';

function setup(t) {
  const repository = createSqliteRepository(':memory:');
  t.after(() => repository.close());
  const handler = createApiHandler(new LibraryService(repository));
  const send = (path, options = {}) => handler(new Request(`http://localhost${path}`, options));
  return { send };
}

test('session uses an HttpOnly cookie and protected calls require it', async (t) => {
  const { send } = setup(t);
  const response = await send('/api/session', { method: 'POST' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  await send('/api/position', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...seatById(1), yaw: 0 }) });
  assert.equal((await send('/api/presence', { method: 'POST' })).status, 401);
  const claim = await send('/api/seat', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId: 'rain', seatId: 1 }) });
  assert.equal(claim.status, 200);
  const data = await (await send('/api/state', { headers: { Cookie: cookie } })).json();
  assert.equal(data.data.me.seatId, 1);
  assert.equal(data.data.rooms[0].seats[0].isSelf, true);
  assert.equal(data.data.me.id, undefined);
});

test('rejects cross-site mutations, malformed JSON, oversized bodies and invalid methods', async (t) => {
  const { send } = setup(t);
  assert.equal((await send('/api/session', { method: 'POST', headers: { Origin: 'https://elsewhere.test' } })).status, 403);
  assert.equal((await send('/api/seat', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{bad' })).status, 400);
  assert.equal((await send('/api/seat', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'a'.repeat(3000) })).status, 413);
  assert.equal((await send('/api/seat', { method: 'GET' })).status, 405);
  assert.equal((await send('/api/missing')).status, 404);
});

test('entering the same room again returns a seated reader to the gate and releases their chair', async (t) => {
  const { send } = setup(t);
  const session = await send('/api/session', { method: 'POST' });
  const headers = { Cookie: session.headers.get('set-cookie').split(';')[0], 'Content-Type': 'application/json' };
  const put = (path, body) => send(path, { method: 'PUT', headers, body: JSON.stringify(body) });
  const seat = seatById(1);
  assert.equal((await put('/api/position', { x: seat.x, z: seat.z, yaw: 0 })).status, 200);
  assert.equal((await put('/api/seat', { roomId: 'rain', seatId: 1 })).status, 200);

  const revisit = await put('/api/room', { roomId: 'rain' });
  assert.equal(revisit.status, 200);
  const { data: reader } = await revisit.json();
  assert.equal(reader.seatId, null);
  assert.equal(reader.x, WORLD.spawn.x);
  assert.equal(reader.z, WORLD.spawn.z);
  assert.equal(reader.yaw, Math.PI);

  const { data: state } = await (await send('/api/state', { headers })).json();
  assert.deepEqual(state.rooms.find((room) => room.id === 'rain').seats, []);
});
