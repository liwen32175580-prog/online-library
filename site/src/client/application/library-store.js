import { createLibraryApi } from '../api/library-api.js';

/** Owns network state only. Components consume snapshots, never fetch directly. */
export function createLibraryStore(onChange) {
  const api = createLibraryApi();
  let state = { rooms: [], me: null };
  let connected = false;
  let busy = false;
  let refreshing = false;
  let revision = 0;
  let entryRoom;
  const publish = () => onChange({ ...state, connected, busy });

  async function refresh() {
    if (refreshing || busy) return;
    refreshing = true;
    const version = revision;
    try {
      if (entryRoom) {
        // A page load starts at the gate, even when the cookie restores the same reader.
        await api.enter();
        await api.move(entryRoom);
        entryRoom = undefined;
      }
      let next = await api.state();
      if (!next.me) {
        const reader = await api.enter();
        const previousRoom = state.me?.roomId;
        if (previousRoom && previousRoom !== reader.roomId) await api.move(previousRoom);
        next = await api.state();
      }
      if (version === revision) {
        state = next;
        connected = Boolean(next.me);
        publish();
      }
    } catch { connected = false; publish(); }
    finally { refreshing = false; }
  }

  async function action(operation) {
    if (busy) return;
    busy = true;
    revision++;
    publish();
    try {
      await operation();
      state = await api.state();
      connected = true;
    } catch (error) {
      if (error.code === 'NETWORK_ERROR' || error.code === 'SESSION_EXPIRED') connected = false;
      throw error;
    } finally { busy = false; publish(); }
  }

  const poll = setInterval(refresh, 650);
  const heartbeat = setInterval(async () => {
    if (busy) return;
    try { await api.heartbeat(); }
    catch { connected = false; publish(); }
  }, 15000);
  return {
    async connect(roomId) {
      entryRoom = roomId;
      await refresh();
    },
    refresh,
    claim: (roomId, seatId, position) => action(async () => {
      await api.position(position);
      return api.claim(roomId, seatId);
    }),
    move: (roomId) => action(() => api.move(roomId)),
    release: () => action(() => api.release()),
    joinQueue: () => action(() => api.joinQueue()),
    leaveQueue: () => action(() => api.leaveQueue()),
    position: (position) => api.position(position),
    avatar: (avatar) => action(() => api.avatar(avatar)),
    destroy() { clearInterval(poll); clearInterval(heartbeat); },
  };
}
