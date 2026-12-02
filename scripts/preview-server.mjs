import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outputRoot = resolve(projectRoot, 'dist');
const port = Number(process.env.PORT ?? 4173);

if (!existsSync(join(outputRoot, 'index.html'))) {
  throw new Error('Web export not found. Run "npm run build:web" first.');
}

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
};

createServer((request, response) => {
  response.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const requestedPath = normalize(pathname).replace(/^([/\\]|\.\.(?:[/\\]|$))+/, '');
  const candidate = resolve(outputRoot, requestedPath || 'index.html');
  const pathIsInsideExport = candidate === outputRoot || candidate.startsWith(`${outputRoot}/`);
  const filePath = pathIsInsideExport && existsSync(candidate) && statSync(candidate).isFile()
    ? candidate
    : join(outputRoot, 'index.html');

  response.statusCode = 200;
  response.setHeader('Content-Type', contentTypes[extname(filePath)] ?? 'application/octet-stream');
  response.setHeader('Cache-Control', 'no-cache');
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
}).listen(port, '127.0.0.1', () => {
  process.stdout.write(`FieldOps live preview: http://127.0.0.1:${port}\n`);
});
