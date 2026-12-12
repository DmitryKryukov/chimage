import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { dist } from './build';

const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
};

export async function serve(directory = dist) {
  // Бинарный ответ рендера проходит по loopback, без Base64 и JSON в Playwright.
  // Только один запрос к одноразовому адресу. Имя выходного файла знает лишь CLI.
  let pending: { path: string; png?: Buffer } | undefined;
  const server = createServer(async (req, res) => {
    const path = req.url ?? '';
    if (req.method === 'POST' && pending && path === pending.path &&
        req.headers.origin === origin && req.headers['content-type'] === 'image/png') {
      const target = pending;
      pending = undefined;
      try {
        target.png = await buffer(req);
        res.writeHead(204).end();
      } catch {
        res.writeHead(400).end();
      }
      return;
    }
    const type = mime[extname(path)];
    if (req.method !== 'GET' || !type || !/^\/(?:(?:render|index)\.html|(?:assets|fonts)\/[\w.-]+)$/.test(path)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(join(directory, path));
      res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Не удалось получить локальный порт');
  const origin = `http://127.0.0.1:${address.port}`;
  return {
    origin,
    async receivePng(send: (endpoint: string) => Promise<void>) {
      const target: { path: string; png?: Buffer } = { path: '/png/' + randomUUID() };
      pending = target;
      try {
        await send(target.path);
        if (!target.png) throw new Error('Не получен PNG от Chromium');
        return target.png;
      } finally {
        pending = undefined;
      }
    },
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
