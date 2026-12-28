import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createOrdersApi } from '../src/api.js';
import { createOrdersWeb } from '../src/web.js';

async function start(server, port = 0) {
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

async function close(server) {
  if (server.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
}

test('the web health endpoint stays up while the API is offline', async (t) => {
  const token = 'local-test-only';
  const directory = await mkdtemp(join(tmpdir(), 'orders-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const tokenFile = join(directory, 'token');
  await writeFile(tokenFile, token);

  const api = createOrdersApi({
    token,
    query: async () => ({
      rows: [{ order_number: 1001, item: 'Reusable water bottle', shipped: true }],
    }),
  });
  const apiPort = await start(api);
  t.after(() => close(api));
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const web = createOrdersWeb({ apiUrl, tokenFile });
  const webPort = await start(web);
  t.after(() => close(web));
  const webUrl = `http://127.0.0.1:${webPort}`;

  const unauthorized = await fetch(`${apiUrl}/api/orders`);
  assert.equal(unauthorized.status, 401);

  const firstOrders = await fetch(`${webUrl}/orders`);
  assert.equal(firstOrders.status, 200);
  assert.equal(firstOrders.headers.get('x-content-type-options'), 'nosniff');
  const firstOrdersHtml = await firstOrders.text();
  assert.match(firstOrdersHtml, /<h1>Orders<\/h1>/);
  assert.match(firstOrdersHtml, /1001.*Reusable water bottle/);

  await close(api);
  const health = await fetch(`${webUrl}/health`);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok\n');
  const unavailable = await fetch(`${webUrl}/orders`);
  assert.equal(unavailable.status, 503);
  assert.equal(await unavailable.text(), 'Orders are temporarily unavailable\n');

  await start(api, apiPort);
  const recovered = await fetch(`${webUrl}/orders`);
  assert.equal(recovered.status, 200);
  assert.match(await recovered.text(), /1001.*Reusable water bottle/);
});
