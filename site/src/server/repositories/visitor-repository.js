import { WORLD } from '../../shared/world.js';

/** SQL interface: all(sql, params), get(sql, params), run(sql, params). */
export function createVisitorRepository(sql) {
  return {
    get: (id) => sql.get('SELECT * FROM visitors WHERE id = ?', [id]),
    create: (visitor) => sql.run(
      `INSERT INTO visitors (id, name, room_id, seat_id, last_seen, public_id, x, z) VALUES (?, ?, ?, NULL, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen,
       public_id = CASE WHEN visitors.public_id = '' THEN excluded.public_id ELSE visitors.public_id END`,
      [visitor.id, visitor.name, visitor.roomId, visitor.now, crypto.randomUUID(), visitor.spawnX, visitor.spawnZ],
    ),
    active: (since) => sql.all('SELECT * FROM visitors WHERE last_seen > ?', [since]),
    sweep: (since) => sql.run('DELETE FROM visitors WHERE last_seen <= ?', [since]),
    touch: (id, now) => sql.run('UPDATE visitors SET last_seen = ? WHERE id = ?', [now, id]),
    avatar: (id, avatar, now) => sql.run('UPDATE visitors SET avatar = ?, last_seen = ? WHERE id = ?', [avatar, now, id]),
    position: (id, x, z, yaw, now) => sql.run('UPDATE visitors SET x = ?, z = ?, yaw = ?, last_seen = ? WHERE id = ? AND is_seated = 0', [x, z, yaw, now, id]),
    crossRoom: (id, roomId, { x, z, yaw }, now) => sql.run(
      `UPDATE visitors SET room_id = ?, x = ?, z = ?, yaw = ?, last_seen = ?, seat_id = NULL, queue_order = NULL, reserved_until = NULL
       WHERE id = ? AND is_seated = 0`, [roomId, x, z, yaw, now, id],
    ),
    expireReservations: (now) => sql.run('UPDATE visitors SET seat_id = NULL, reserved_until = NULL WHERE is_seated = 0 AND reserved_until <= ?', [now]),
    async claim(id, roomId, seatId, now, reserve = false) {
      // A single conditional statement plus UNIQUE protects races on SQLite and D1.
      const result = await sql.run(
        `UPDATE visitors SET room_id = ?, seat_id = ?, last_seen = ?, is_seated = ?, queue_order = NULL, reserved_until = ?
         WHERE id = ? AND NOT EXISTS (
           SELECT 1 FROM visitors WHERE room_id = ? AND seat_id = ? AND id != ?
         ) AND (seat_id = ? OR NOT EXISTS (SELECT 1 FROM visitors WHERE room_id = ? AND queue_order IS NOT NULL)
           OR id = (SELECT id FROM visitors WHERE room_id = ? AND queue_order IS NOT NULL ORDER BY queue_order LIMIT 1))`,
        [roomId, seatId, now, reserve ? 0 : 1, reserve ? now + 60_000 : null, id, roomId, seatId, id, seatId, roomId, roomId],
      );
      return Number(result.changes) === 1;
    },
    move: (id, roomId, now, { x, z, yaw } = WORLD.spawn) => {
      return sql.run(
        `UPDATE visitors SET room_id = ?, seat_id = NULL, is_seated = 0,
         queue_order = NULL, reserved_until = NULL, x = ?, z = ?, yaw = ?, last_seen = ? WHERE id = ?`,
        [roomId, x, z, yaw, now, id],
      );
    },
    release: (id) => sql.run('UPDATE visitors SET seat_id = NULL, is_seated = 0, reserved_until = NULL WHERE id = ?', [id]),
    joinQueue: (id) => sql.run(`UPDATE visitors SET queue_order = COALESCE((SELECT MAX(queue_order) + 1 FROM visitors), 1)
      WHERE id = ? AND seat_id IS NULL AND queue_order IS NULL`, [id]),
    leaveQueue: (id) => sql.run('UPDATE visitors SET queue_order = NULL WHERE id = ?', [id]),
  };
}
