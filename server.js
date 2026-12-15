import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const port = Number(process.env.PORT || 5173);

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const file = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    const type = types[extname(file)];
    if (!file.startsWith(resolve(root) + sep) || !type) {
      response.writeHead(404).end('Siden blev ikke fundet.');
      return;
    }

    const contents = await readFile(file);
    response.writeHead(200, { 'Content-Type': type });
    response.end(contents);
  } catch {
    response.writeHead(404).end('Siden blev ikke fundet.');
  }
}).listen(port, 'localhost', () => {
  console.log(`Budgetmanager kører på http://localhost:${port}`);
});
