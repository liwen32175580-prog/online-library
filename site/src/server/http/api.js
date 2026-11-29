import { LibraryError } from '../application/library-service.js';
import { json } from './responses.js';
import { lookupWeather } from '../application/weather.js';

const routes = { '/api/session': ['POST'], '/api/state': ['GET'], '/api/presence': ['POST'], '/api/seat': ['PUT', 'DELETE'], '/api/room': ['PUT'], '/api/position': ['PUT'], '/api/queue': ['POST', 'DELETE'], '/api/avatar': ['PUT'], '/api/weather': ['POST'] };

function sessionId(request) {
  const cookie = request.headers.get('cookie') || '';
  const id = cookie.match(/(?:^|;\s*)lamplit_session=([a-f0-9-]{36})(?:;|$)/)?.[1];
  return id || null;
}

async function readBody(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) {
    throw new LibraryError('INVALID_CONTENT_TYPE', '请以 JSON 格式发送请求。', 415);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new LibraryError('INVALID_JSON', '请求内容不完整。');
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2048) {
      await reader.cancel();
      throw new LibraryError('BODY_TOO_LARGE', '请求内容过长。', 413);
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try {
    const body = JSON.parse(text);
    if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error();
    return body;
  } catch { throw new LibraryError('INVALID_JSON', '请求内容不完整。'); }
}

export function createApiHandler(library) {
  // This instance-local limiter is an extra guard, not a replacement for edge rate limits.
  const buckets = new Map();
  function checkRate(key) {
    const now = Date.now();
    if (buckets.size > 2000) for (const [id, value] of buckets) if (value.until < now) buckets.delete(id);
    const bucket = buckets.get(key);
    if (!bucket || bucket.until < now) buckets.set(key, { until: now + 60_000, count: 1 });
    else if (++bucket.count > 1200) throw new LibraryError('RATE_LIMITED', '操作有点频繁，稍等片刻再试。', 429);
  }

  return async (request, weatherSource) => {
    const { pathname, origin, protocol } = new URL(request.url);
    try {
      if (!routes[pathname]) throw new LibraryError('NOT_FOUND', '没有找到这个接口。', 404);
      if (!routes[pathname].includes(request.method)) return json({ error: { code: 'METHOD_NOT_ALLOWED', message: '不支持这种请求方式。' } }, 405, { Allow: routes[pathname].join(', ') });
      if (request.method !== 'GET') {
        const source = request.headers.get('origin');
        if ((source && source !== origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
          throw new LibraryError('CROSS_SITE_REQUEST', '请从图书馆页面发起操作。', 403);
        }
      }
      const id = sessionId(request);
      checkRate(id || request.headers.get('cf-connecting-ip') || 'anonymous');
      let result;
      if (pathname === '/api/session') {
        const token = id || crypto.randomUUID();
        result = await library.enter(token);
        return json({ data: result }, 200, {
          'Set-Cookie': `lamplit_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${protocol === 'https:' ? '; Secure' : ''}`,
        });
      }
      if (pathname === '/api/state') result = await library.state(id);
      if (pathname === '/api/presence') result = await library.heartbeat(id);
      if (pathname === '/api/position') result = await library.updatePosition(id, await readBody(request));
      if (pathname === '/api/avatar') result = await library.setAvatar(id, (await readBody(request)).avatar);
      if (pathname === '/api/queue' && request.method === 'POST') result = await library.joinQueue(id);
      if (pathname === '/api/queue' && request.method === 'DELETE') result = await library.leaveQueue(id);
      if (pathname === '/api/seat' && request.method === 'PUT') result = await library.claimSeat(id, await readBody(request));
      if (pathname === '/api/seat' && request.method === 'DELETE') result = await library.release(id);
      if (pathname === '/api/room') result = await library.move(id, (await readBody(request)).roomId);
      if (pathname === '/api/weather') {
        await library.requireReader(id);
        try { result = await lookupWeather(weatherSource); }
        catch { throw new LibraryError('WEATHER_UNAVAILABLE', '暂时无法取得访问地天气。', 503); }
      }
      return json({ data: result });
    } catch (error) {
      if (error instanceof LibraryError) return json({ error: { code: error.code, message: error.message } }, error.status);
      console.error('Library API failed:', error.message);
      return json({ error: { code: 'SERVER_ERROR', message: '图书馆暂时连接不上，请稍后再试。' } }, 500);
    }
  };
}
