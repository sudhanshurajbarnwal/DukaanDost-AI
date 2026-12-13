import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import vercelHandler from '../../api/index.js';
import { app as expressApp } from '../src/app.js';

async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Vercel serverless handler (api/index.js) exports the Express app without binding a port', () => {
  assert.equal(typeof vercelHandler, 'function');
  assert.equal(vercelHandler, expressApp);
});

test('Vercel entry serves /api/health, /api/assistant/status, and protects authenticated routes', async () => {
  await withServer(vercelHandler, async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok', app: 'DukaanDost AI' });

    const statusRes = await fetch(`${baseUrl}/api/assistant/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.status, 'ok');
    assert.equal(statusJson.dataSource, 'supabase');
    assert.equal(statusJson.provider, 'Google Gemini Interactions API');

    const protectedProducts = await fetch(`${baseUrl}/api/products`);
    assert.equal(protectedProducts.status, 401);

    const protectedSummary = await fetch(`${baseUrl}/api/assistant/sales-summary?period=today`);
    assert.equal(protectedSummary.status, 401);

    const unknownApiRoute = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(unknownApiRoute.status, 401);

    const unknownRootRoute = await fetch(`${baseUrl}/unknown-non-api-route`);
    assert.equal(unknownRootRoute.status, 404);
  });
});
