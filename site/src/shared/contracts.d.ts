export interface Position { x: number; z: number; yaw: number }
export interface Reader extends Position {
  publicId: string; name: string; roomId: string; seatId: number | null;
  reservedSeatId: number | null; reservationExpiresAt: number | null; queuePosition: number | null;
}
export interface OccupiedSeat { seatId: number; name: string; isSelf: boolean; isSeated: boolean }
export interface RoomState { id: string; online: number; waiting: number; seats: OccupiedSeat[]; readers: (Reader & { isSelf: boolean })[] }
export interface LibraryState { rooms: RoomState[]; me: Reader | null; serverTime: number }
export interface ApiError { error: { code: string; message: string } }
export interface ReadingRecord {
  id: string; title: string; roomId: string; startedAt: number;
  endedAt: number; seconds: number; completed: boolean;
}
export interface VisitorRow {
  id: string; name: string; room_id: string; seat_id: number | null; last_seen: number;
  public_id: string; x: number; z: number; yaw: number; is_seated: number; queue_order: number | null; reserved_until: number | null;
}
export interface NewVisitor { id: string; name: string; roomId: string; now: number; spawnX: number; spawnZ: number }
/** Repository methods are asynchronous so SQLite can be replaced with D1. */
export interface VisitorRepository {
  get(id: string): Promise<VisitorRow | undefined | null>;
  create(visitor: NewVisitor): Promise<unknown>;
  active(since: number): Promise<VisitorRow[]>;
  sweep(since: number): Promise<unknown>;
  touch(id: string, now: number): Promise<unknown>;
  claim(id: string, roomId: string, seatId: number, now: number, reserve?: boolean): Promise<boolean>;
  position(id: string, x: number, z: number, yaw: number, now: number): Promise<unknown>;
  expireReservations(now: number): Promise<unknown>;
  joinQueue(id: string): Promise<unknown>;
  leaveQueue(id: string): Promise<unknown>;
  move(id: string, roomId: string, now: number, spawn?: Position): Promise<unknown>;
  release(id: string): Promise<unknown>;
}
