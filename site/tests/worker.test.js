import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { seatById } from '../src/shared/world.js';

test('built Worker serves all browser imports and runs API against a D1-shaped SQLite binding', async (t) => {
  const root = new URL('..', import.meta.url);
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root });
  const { default: worker } = await import('../dist/server/index.js');
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec(readFileSync(new URL('../drizzle/0000_visitors.sql', import.meta.url), 'utf8'));
  database.exec(readFileSync(new URL('../drizzle/0001_world.sql', import.meta.url), 'utf8'));
  database.exec(readFileSync(new URL('../drizzle/0002_avatar.sql', import.meta.url), 'utf8'));
  const env = { DB: { prepare(query) {
    return { bind(...params) { return {
      async first() { return database.prepare(query).get(...params) || null; },
      async all() { return { results: database.prepare(query).all(...params) }; },
      async run() { return { meta: database.prepare(query).run(...params) }; },
    }; } };
  } } };
  const send = (path, options = {}) => worker.fetch(new Request(`https://library.test${path}`, options), env);
  const html = await send('/');
  assert.equal(html.status, 200);
  assert.match(await html.text(), /灯下/);
  const entry = await send('/src/client/app.js');
  const imports = [...(await entry.text()).matchAll(/from '([^']+)'/g)].map((match) => new URL(match[1], 'https://library.test/src/client/app.js').pathname);
  for (const path of imports) assert.equal((await send(path)).status, 200, path);
  for (const name of ['rain', 'rain-drops', 'rain-heavy', 'forest', 'fire']) {
    const track = await send(`/audio/${name}.mp3`);
    assert.equal(track.status, 200);
    assert.equal(track.headers.get('content-type'), 'audio/mpeg');
    assert.deepEqual(Buffer.from(await track.arrayBuffer()), readFileSync(new URL(`../public/audio/${name}.mp3`, import.meta.url)));
  }
  const session = await send('/api/session', { method: 'POST' });
  assert.equal(session.status, 200);
  assert.match(session.headers.get('set-cookie'), /Secure/);
  const cookie = session.headers.get('set-cookie').split(';')[0];
  await send('/api/position', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...seatById(1), yaw: 0 }) });
  const seat = await send('/api/seat', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId: 'rain', seatId: 1 }) });
  assert.equal(seat.status, 200);
  assert.equal((await seat.json()).data.seatId, 1);
  assert.equal((await send('/src/server/http/api.js')).status, 404);
});
