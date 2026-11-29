import { readFile, readdir, mkdir, writeFile, cp } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(root, 'dist');
const assets = {};
const audioAssets = {};
async function collect(directory) {
  for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await collect(path);
    else if (/^public\/audio\/[a-z-]+\.mp3$/.test(path)) audioAssets[path.slice(6)] = await readFile(resolve(root, path), 'base64');
    else if (/\.(js|css|html|svg)$/.test(path)) {
      const url = path === 'public/index.html' ? '/' : path.startsWith('public/') ? path.slice(6) : `/${path}`;
      assets[url] = await readFile(resolve(root, path), 'utf8');
    }
  }
}
for (const directory of ['public', 'src/client', 'src/styles', 'src/shared']) await collect(directory);
for (const file of ['three.module.js', 'three.core.js']) assets[`/vendor/${file}`] = await readFile(resolve(root, 'node_modules/three/build', file), 'utf8');
const serverFiles = [
  'src/shared/rooms.js',
  'src/shared/world.js',
  'src/server/repositories/visitor-repository.js',
  'src/server/repositories/d1.js',
  'src/server/application/library-service.js',
  'src/server/application/weather.js',
  'src/server/http/responses.js',
  'src/server/http/api.js',
];
const modules = [];
for (const file of serverFiles) {
  const source = await readFile(resolve(root, file), 'utf8');
  modules.push(source.replace(/^import .+;\n/gm, '').replace(/^export /gm, ''));
}
const entry = await readFile(resolve(root, 'src/server/adapters/worker.js'), 'utf8');
await mkdir(resolve(output, 'server'), { recursive: true });
await mkdir(resolve(output, '.openai'), { recursive: true });
await writeFile(resolve(output, 'server/index.js'), `${modules.join('\n')}\nconst ASSETS = ${JSON.stringify(assets)};\nconst AUDIO_ASSETS = ${JSON.stringify(audioAssets)};\n${entry}`);
await cp(resolve(root, '.openai/hosting.json'), resolve(output, '.openai/hosting.json'));
await cp(resolve(root, 'drizzle'), resolve(output, '.openai/drizzle'), { recursive: true });
console.log(`Built ${Object.keys(assets).length + Object.keys(audioAssets).length} assets + server at ${relative(root, output)}/server/index.js`);
