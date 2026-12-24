import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('Vite serves the Demo and its local poster API on the same port', async (t) => {
  // node --test isolates each test file. Remove inherited credentials before
  // importing Vite, and prevent both dotenv and Vite from loading the real .env.
  delete process.env.DASHSCOPE_API_KEY;
  delete process.env.DASHSCOPE_WORKSPACE_ID;
  process.env.DOTENV_CONFIG_PATH = join(tmpdir(), 'cms-poster-' + randomUUID() + '.missing');
  const { createServer } = await import('vite');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = await createServer({
    root,
    configFile: join(root, 'vite.config.ts'),
    envFile: false,
    logLevel: 'error',
    server: {
      host: '127.0.0.1', port: 0, strictPort: true,
      hmr: false, watch: null, preTransformRequests: false,
    },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => server.close());

  // Vite 6's server.listen() can substitute 5173 for port 0. Bind its own
  // HTTP server directly so the OS always allocates an ephemeral port.
  const http = server.httpServer;
  const ready = once(http, 'listening');
  http.listen(0, '127.0.0.1');
  await ready;
  const origin = 'http://127.0.0.1:' + http.address().port;
  const request = (path, options) => fetch(origin + path, { redirect: 'error', ...options });
  const chat = (from) => request('/api/portrait/chat', {
    method: 'POST',
    headers: { Origin: from, 'Content-Type': 'application/json', 'X-CMS-Local': '1' },
    body: JSON.stringify({ message: '海报配色建议', history: [], images: [], selectedCount: 0 }),
  });

  const status = await request('/api/portrait');
  assert.equal(status.status, 200);
  const config = await status.json();
  assert.equal(config.ok, true);
  assert.equal(config.app, 'cms-poster');
  assert.equal(config.chatModel, 'qwen3.7-plus');
  assert.equal(config.model, 'qwen-image-3.0-pro');
  assert.equal(config.configured, false);

  const foreign = await chat('https://example.invalid');
  assert.equal(foreign.status, 403);
  assert.equal((await foreign.json()).ok, false);
  const unconfigured = await chat(origin);
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).ok, false);

  for (const name of ['invalid.png', '..%2Fpackage.json']) {
    const response = await request('/api/posters/' + name);
    assert.equal(response.status, 404);
    assert.ok((await response.text()).trim() === 'Not Found', 'Expected a generic 404 body');
  }

  const entry = await request('/src/main.tsx');
  assert.equal(entry.status, 200);
  assert.match(entry.headers.get('content-type') ?? '', /javascript/i);
  assert.match(await entry.text(), /\bcreateRoot\b/);
});
