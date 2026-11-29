export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function createLibraryApi() {
  async function request(path, method = 'GET', body) {
    try {
      const response = await fetch(`/api/${path}`, {
        method, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000),
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new ApiError(result.error?.code || 'SERVER_ERROR', result.error?.message || '暂时连接不上，请稍后再试。');
      if (!result || !('data' in result)) throw new Error('Invalid API response');
      return result.data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('NETWORK_ERROR', '暂时连接不上，正在重试。');
    }
  }
  return {
    enter: () => request('session', 'POST'),
    state: () => request('state'),
    heartbeat: () => request('presence', 'POST'),
    claim: (roomId, seatId) => request('seat', 'PUT', { roomId, seatId }),
    move: (roomId) => request('room', 'PUT', { roomId }),
    release: () => request('seat', 'DELETE'),
    position: (position) => request('position', 'PUT', position),
    avatar: (avatar) => request('avatar', 'PUT', { avatar }),
    joinQueue: () => request('queue', 'POST'),
    leaveQueue: () => request('queue', 'DELETE'),
  };
}
