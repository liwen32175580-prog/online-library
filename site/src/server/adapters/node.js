import { createServer } from 'node:http';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { isIP } from 'node:net';
import { createSqliteRepository } from '../repositories/sqlite.js';
import { LibraryService } from '../application/library-service.js';
import { createApiHandler } from '../http/api.js';
import { SECURITY_HEADERS } from '../http/responses.js';

const root = fileURLToPath(new URL('../../..', import.meta.url));
mkdirSync(resolve(root, '.data'), { recursive: true });
const repository = createSqliteRepository(resolve(root, '.data/library.sqlite'));
const api = createApiHandler(new LibraryService(repository));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const port = Number(process.env.PORT || 4173);

function publicAddress(address = '') {
  const ip = address.replace(/^::ffff:/i, '');
  if (!isIP(ip) || /^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1?$|f[cd]|fe[89ab])/i.test(ip)) return undefined;
  return ip;
}

const server = createServer(async (incoming, outgoing) => {
  try {
    const request = new Request(`http://${incoming.headers.host}${incoming.url}`, {
      method: incoming.method,
      headers: incoming.headers,
      ...(incoming.method !== 'GET' && incoming.method !== 'HEAD' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
    });
    const pathname = new URL(request.url).pathname;
    if (pathname.startsWith('/api/')) {
      const response = await api(request, { ip: publicAddress(incoming.socket.remoteAddress) });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
      return;
    }
    const vendor = ['/vendor/three.module.js', '/vendor/three.core.js'].includes(pathname);
    const audio = /^\/audio\/(rain(?:-drops|-heavy)?|forest|fire)\.mp3$/.test(pathname);
    const publicAsset = audio || pathname === '/favicon.svg';
    const allowed = vendor || publicAsset || pathname === '/' || /^\/src\/(client|shared|styles)\/[a-z0-9-/]+\.(js|css)$/.test(pathname);
    const path = vendor ? resolve(root, 'node_modules/three/build', pathname.split('/').at(-1)) : resolve(root, pathname === '/' ? 'public/index.html' : `${publicAsset ? 'public' : '.'}${pathname}`);
    if (!allowed || !existsSync(path)) {
      outgoing.writeHead(404, SECURITY_HEADERS).end('Not found');
      return;
    }
    if (!['GET', 'HEAD'].includes(incoming.method)) { outgoing.writeHead(405).end(); return; }
    const extension = path.slice(path.lastIndexOf('.'));
    const type = audio ? types[extension] : `${types[extension]}; charset=utf-8`;
    outgoing.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache' });
    outgoing.end(incoming.method === 'HEAD' ? undefined : readFileSync(path));
  } catch {
    outgoing.writeHead(500).end('Unable to serve request');
  }
});

server.listen(port, '127.0.0.1', () => console.log(`灯下 · 在线图书馆\nLocal: http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => { repository.close(); process.exit(0); }));
