import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => escaped[character]);
}

export function createOrdersWeb({ apiUrl, tokenFile }) {
  return createServer(async (request, response) => {
     response.setHeader('X-Content-Type-Options', 'nosniff');
    if (request.method !== 'GET') {
      response.writeHead(405, { allow: 'GET' }).end();
      return;
    }
    if (request.url === '/health') {
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('ok\n');
      return;
    }
    if (request.url !== '/orders') {
      response.writeHead(404).end();
      return;
    }

    try {
      const requestId = randomUUID();
      response.setHeader('x-request-id', requestId);
      console.info('Orders request:', requestId);

      const token = readFileSync(tokenFile, 'utf8').trim();
      const result = await fetch(new URL('/api/orders', apiUrl), {
        headers: { authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(3000),
      });
      if (!result.ok) throw new Error('Orders API request failed');

      const orders = await result.json();
      const rows = orders.map(({ order_number, item, shipped }) =>
        `<tr><td>${escapeHtml(order_number)}</td><td>${escapeHtml(item)}</td><td>${shipped ? 'Yes' : 'No'}</td></tr>`,
      ).join('\n');
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><html lang="en"><meta charset="utf-8">
<title>Orders</title><h1>Orders</h1><table>
<thead><tr><th>Order number</th><th>Item</th><th>Shipped</th></tr></thead>
<tbody>${rows}</tbody></table></html>`);
    } catch {
      response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Orders are temporarily unavailable\n');
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  createOrdersWeb({
    apiUrl: process.env.ORDERS_API_URL,
    tokenFile: process.env.ORDERS_TOKEN_FILE,
  }).listen(3000, '0.0.0.0');
}