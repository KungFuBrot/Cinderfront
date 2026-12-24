// Tiny static server without caching. Usage: node serve.mjs [port] [folder]
// With a folder, tools/film.html may read files from it (/out/name) and write files to it (POST /out/name).
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +process.argv[2] || 5195, out = process.argv[3];
const type = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.webm': 'video/webm',
};
http.createServer((q, r) => {
  const url = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), own = out && /^\/out\/[\w.-]+$/.test(url),
    f = own ? path.join(out, url.slice(5)) : path.normalize(path.join(root, url));
  if (own && q.method === 'POST') return void q.pipe(fs.createWriteStream(f)).on('finish', () => r.writeHead(204).end());
  if ((!own && !f.startsWith(root)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
  // players jump around in a film by asking for a part of the file
  const size = fs.statSync(f).size, [, a, b] = q.headers.range?.match(/^bytes=(\d+)-(\d*)$/) || [], start = +(a || 0),
    end = b ? Math.min(+b, size - 1) : size - 1;
  r.writeHead(a ? 206 : 200, {
    'content-type': (type[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8', 'cache-control': 'no-store',
    'accept-ranges': 'bytes',
    ...(a && { 'content-range': `bytes ${start}-${end}/${size}` }),
  });
  fs.createReadStream(f, { start, end: Math.max(end, start) }).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`Cinderfront: http://localhost:${port}`));
