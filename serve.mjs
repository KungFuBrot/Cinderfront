// Tiny static server without caching. Usage: node serve.mjs [port]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +process.argv[2] || 5195;
const type = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png',
};
http.createServer((q, r) => {
  const f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
  r.writeHead(200, {
    'content-type': (type[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8', 'cache-control': 'no-store',
  });
  fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`Cinderfront: http://localhost:${port}`));
