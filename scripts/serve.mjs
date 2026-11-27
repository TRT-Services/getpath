import { createServer as createHttpServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mime = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2'
}));
const within = (root, target) => target === root || target.startsWith(root + sep);

/** A small local-only static server. Production continues to use nginx. */
export async function startServer({ root = process.env.GETPATH_TEST_ROOT || projectRoot, host = '127.0.0.1', port = 4173 } = {}) {
  const rootPath = await realpath(resolve(root));
  const server = createHttpServer(async (request, response) => {
    const reply = (code, message) => {
      response.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(request.method === 'HEAD' ? undefined : message);
    };
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.setHeader('Allow', 'GET, HEAD');
      return reply(405, 'Method not allowed');
    }
    let pathname;
    try {
      pathname = decodeURIComponent((request.url || '/').split('?')[0]).replace(/\/+/g, '/');
    } catch { return reply(400, 'Invalid URL'); }
    if (/^\/dsa\/legacy(?:\/|$)/i.test(pathname) || pathname.includes('\0') || pathname.includes('\\') || pathname.split('/').some(part => part.startsWith('.'))) {
      return reply(403, 'Forbidden');
    }
    let filePath = resolve(rootPath, '.' + pathname);
    if (!within(rootPath, filePath)) return reply(403, 'Forbidden');
    try {
      let fileInfo = await stat(filePath);
      if (fileInfo.isDirectory()) {
        if (!pathname.endsWith('/')) {
          response.writeHead(302, { Location: pathname + '/' });
          return response.end();
        }
        filePath = resolve(filePath, 'index.html');
        fileInfo = await stat(filePath);
      }
      const actualPath = await realpath(filePath);
      if (!within(rootPath, actualPath) || !fileInfo.isFile()) return reply(403, 'Forbidden');
      response.writeHead(200, {
        'Content-Type': mime.get(extname(actualPath).toLowerCase()) || 'application/octet-stream',
        'Content-Length': fileInfo.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      });
      if (request.method === 'HEAD') return response.end();
      createReadStream(actualPath).on('error', () => response.destroy()).pipe(response);
    } catch (error) {
      reply(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500, error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 'Not found' : 'Unable to serve file');
    }
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, host, accept);
  });
  const address = server.address();
  return { server, url: `http://${host}:${address.port}`, close: () => new Promise((accept, reject) => server.close(error => error ? reject(error) : accept())) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const portIndex = process.argv.indexOf('--port');
  const port = portIndex < 0 ? 4173 : Number(process.argv[portIndex + 1]);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Use --port followed by a valid port number.');
  const rootIndex = process.argv.indexOf('--root');
  const root = rootIndex < 0 ? projectRoot : process.argv[rootIndex + 1];
  if (!root) throw new Error('Use --root followed by a directory.');
  const running = await startServer({ port, root });
  console.log(`Getpath is available at ${running.url}/dsa/`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => running.close().finally(() => process.exit()));
}
