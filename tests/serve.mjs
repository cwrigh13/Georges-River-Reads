// A small local web server for trying the site on your own computer: npm start
// For testing only. Don't put it on the internet.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = Number(process.env.PORT) || 8000;

createServer({ maxHeaderSize: 4000000 }, async (request, response) => {
  // The offline check in browser.js asks for a dropped connection this way.
  if (request.headers['x-drop']) return request.socket.destroy();
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || /[\\/]\./.test(file.slice(root.length - 1)) || !types[extname(file)]) throw new Error('no');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)], 'X-Content-Type-Options': 'nosniff' }).end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port + '/'));
