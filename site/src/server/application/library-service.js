import { ROOMS, findRoom, PRESENCE_TTL_MS, isAvatar } from '../../shared/rooms.js';
import { WORLD, seatById, isWalkable, roomAt } from '../../shared/world.js';

export class LibraryError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function publicReader(reader, visitors = []) {
  if (!reader) return null;
  const seat = reader.is_seated && seatById(reader.seat_id, reader.room_id);
  const ahead = reader.queue_order === null ? [] : visitors.filter((item) => item.room_id === reader.room_id && item.queue_order !== null && item.queue_order < reader.queue_order);
  return {
    publicId: reader.public_id, name: reader.name, roomId: reader.room_id, avatar: reader.avatar,
    seatId: reader.is_seated ? reader.seat_id : null,
    reservedSeatId: reader.is_seated ? null : reader.seat_id,
    reservationExpiresAt: reader.reserved_until,
    queuePosition: reader.queue_order === null ? null : ahead.length + 1,
    x: seat ? seat.x : reader.x, z: seat ? seat.z : reader.z, yaw: seat ? seat.yaw : reader.yaw,
  };
}
const names = ['松间', '听雨', '半夏', '拾页', '晚晴', '小满', '青禾', '远山'];
const gateSpots = [0, 1.2, -1.2, 2.4].flatMap((z) => [0, -1.2, 1.2, -2.4, 2.4].map((x) => ({ ...WORLD.spawn, x, z: WORLD.spawn.z + z })));

export class LibraryService {
  constructor(repository, clock = Date.now) {
    this.repository = repository;
    this.clock = clock;
  }

  async requireReader(id) {
    const reader = id && await this.repository.get(id);
    if (!reader || reader.last_seen <= this.clock() - PRESENCE_TTL_MS) {
      throw new LibraryError('SESSION_EXPIRED', '你已暂时离馆，请重新连接后选座。', 401);
    }
    return reader;
  }

  async enter(id) {
    const now = this.clock();
    await this.repository.sweep(now - PRESENCE_TTL_MS);
    const reader = await this.repository.get(id);
    const index = crypto.getRandomValues(new Uint8Array(1))[0] % names.length;
    await this.repository.create({ id, name: reader?.name || `${names[index]}的读者`, roomId: reader?.room_id || ROOMS[0].id, now, spawnX: (index % 3 - 1) * 1.15, spawnZ: 31 + Math.floor(index / 3) * 1.15 });
    return publicReader(await this.repository.get(id));
  }

  async state(id) {
    const now = this.clock();
    await this.arrangeWaiting();
    const visitors = await this.repository.active(now - PRESENCE_TTL_MS);
    return {
      rooms: ROOMS.map((room) => {
        const readers = visitors.filter((reader) => reader.room_id === room.id);
        return {
          id: room.id,
          online: readers.length,
          seats: readers.filter((reader) => reader.seat_id !== null).map((reader) => ({
            seatId: reader.seat_id, name: reader.name, isSelf: reader.id === id, isSeated: Boolean(reader.is_seated),
          })),
          readers: readers.map((reader) => ({ ...publicReader(reader, visitors), isSelf: reader.id === id })),
          waiting: readers.filter((reader) => reader.queue_order !== null).length,
        };
      }),
      me: publicReader(visitors.find((reader) => reader.id === id), visitors),
      serverTime: now,
    };
  }

  async claimSeat(id, { roomId, seatId }) {
    const room = findRoom(roomId);
    if (!room || !Number.isInteger(seatId) || seatId < 1 || seatId > room.capacity) {
      throw new LibraryError('INVALID_SEAT', '请选择阅览室里的有效座位。', 422);
    }
    const reader = await this.requireReader(id);
    if (reader.room_id !== roomId) throw new LibraryError('INVALID_ROOM', '请先进入这间阅览室。', 422);
    await this.arrangeWaiting();
    const occupied = (await this.repository.active(this.clock() - PRESENCE_TTL_MS)).find((item) => item.room_id === roomId && item.seat_id === seatId && item.id !== id);
    if (occupied) throw new LibraryError('SEAT_TAKEN', '这个位置已有读者，请寻找空位或等候。', 409);
    const seat = seatById(seatId, roomId);
    if (Math.hypot(reader.x - seat.x, reader.z - seat.z) > 2) throw new LibraryError('TOO_FAR', '先走到座位旁边，再坐下阅读。', 422);
    const claimed = await this.repository.claim(id, roomId, seatId, this.clock());
    if (!claimed) throw new LibraryError('SEAT_TAKEN', '这个座位刚被选走了，试试旁边的空位。', 409);
    return publicReader(await this.repository.get(id));
  }

  async heartbeat(id) {
    await this.requireReader(id);
    await this.repository.touch(id, this.clock());
    return { ok: true };
  }

  async setAvatar(id, avatar) {
    if (!isAvatar(avatar)) throw new LibraryError('INVALID_AVATAR', '请选择一个可用的角色形象。', 422);
    await this.requireReader(id);
    await this.repository.avatar(id, avatar, this.clock());
    return { avatar };
  }

  async move(id, roomId) {
    if (!findRoom(roomId)) throw new LibraryError('INVALID_ROOM', '这间阅览室不存在。', 422);
    await this.requireReader(id);
    const now = this.clock();
    const visitors = await this.repository.active(now - PRESENCE_TTL_MS);
    const atGate = visitors.filter((visitor) => visitor.id !== id && visitor.room_id === roomId && !visitor.is_seated && visitor.z >= 28);
    const spawn = gateSpots.find((spot) => atGate.every((visitor) => Math.hypot(spot.x - visitor.x, spot.z - visitor.z) >= 1.1));
    await this.repository.move(id, roomId, now, spawn);
    return publicReader(await this.repository.get(id));
  }

  async release(id) {
    await this.requireReader(id);
    await this.repository.release(id);
    await this.arrangeWaiting();
    return publicReader(await this.repository.get(id));
  }

  async updatePosition(id, { x, z, yaw }) {
    const reader = await this.requireReader(id);
    if (!isWalkable(x, z) || !Number.isFinite(yaw) || Math.abs(yaw) > Math.PI * 4) throw new LibraryError('INVALID_POSITION', '请沿着可通行的区域行走。', 422);
    const physicalRoom = roomAt(x, z);
    const preferredRoom = physicalRoom === 'rain' && reader.room_id === 'forest' ? 'forest' : physicalRoom;
    const roomId = preferredRoom || reader.room_id;
    if (roomId !== reader.room_id && !reader.is_seated) {
      await this.repository.crossRoom(id, roomId, { x, z, yaw }, this.clock());
      await this.arrangeWaiting();
    } else await this.repository.position(id, x, z, yaw, this.clock());
    return { ok: true, roomId: reader.is_seated ? reader.room_id : roomId };
  }

  async joinQueue(id) {
    const reader = await this.requireReader(id);
    const members = await this.repository.active(this.clock() - PRESENCE_TTL_MS);
    if (members.filter((item) => item.room_id === reader.room_id && item.seat_id !== null).length < findRoom(reader.room_id).capacity) throw new LibraryError('SEATS_AVAILABLE', '还有空位，先走进阅览室找一个喜欢的位置吧。', 409);
    await this.repository.joinQueue(id);
    await this.repository.touch(id, this.clock());
    return { ok: true };
  }

  async leaveQueue(id) {
    await this.requireReader(id);
    await this.repository.leaveQueue(id);
    return { ok: true };
  }

  async arrangeWaiting() {
    const now = this.clock();
    await this.repository.sweep(now - PRESENCE_TTL_MS);
    await this.repository.expireReservations(now);
    const visitors = await this.repository.active(now - PRESENCE_TTL_MS);
    for (const room of ROOMS) {
      const members = visitors.filter((reader) => reader.room_id === room.id);
      const waiting = members.filter((reader) => reader.queue_order !== null).sort((a, b) => a.queue_order - b.queue_order);
      const occupied = new Set(members.filter((reader) => reader.seat_id !== null).map((reader) => reader.seat_id));
      for (const reader of waiting) {
        const seatId = Array.from({ length: room.capacity }, (_, index) => index + 1).find((value) => !occupied.has(value));
        if (!seatId) break;
        if (await this.repository.claim(reader.id, room.id, seatId, now, true)) occupied.add(seatId);
      }
    }
  }
}
