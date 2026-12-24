import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

export function createOrdersApi({ token, query }) {
  const expected = Buffer.from(`Bearer ${token}`);
  return createServer(async (request, response) => {
    if (request.method !== 'GET' || request.url !== '/api/orders') {
      response.writeHead(404).end();
      return;
    }

    const supplied = Buffer.from(request.headers.authorization ?? '');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    try {
      const { rows } = await query(
        'SELECT order_number, item, shipped FROM orders ORDER BY order_number',
      );
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(rows));
    } catch {
      response.writeHead(503, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'Orders are temporarily unavailable' }));
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = readFileSync(process.env.ORDERS_TOKEN_FILE, 'utf8').trim();
  const password = readFileSync(process.env.PGPASSWORD_FILE, 'utf8').trim();
  if (!token || !password) throw new Error('The API token and database password are required');

  const pool = new pg.Pool({ password, connectionTimeoutMillis: 2000, query_timeout: 2000 });
  pool.on('error', () => console.error('An idle database connection failed'));
  createOrdersApi({ token, query: (sql) => pool.query(sql) }).listen(3001, '0.0.0.0');
}
