// Build-only entry: shared server modules and ASSETS are assembled by scripts/build.js.
let apiHandler;
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) {
      if (!env.DB) return json({ error: { code: 'DATABASE_UNAVAILABLE', message: '图书馆正在准备，请稍后再来。' } }, 503);
      apiHandler ||= createApiHandler(new LibraryService(createD1Repository(env.DB)));
      return apiHandler(request, { location: request.cf });
    }
    const audio = Object.hasOwn(AUDIO_ASSETS, path);
    if (!audio && !Object.hasOwn(ASSETS, path)) return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    if (audio) {
      const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(AUDIO_ASSETS[path]), (byte) => byte.charCodeAt(0));
      return new Response(body, { headers: { ...SECURITY_HEADERS, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-cache' } });
    }
    const type = path === '/' ? 'text/html' : path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'text/javascript';
    return new Response(request.method === 'HEAD' ? null : ASSETS[path], { headers: { ...SECURITY_HEADERS, 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' } });
  },
};
