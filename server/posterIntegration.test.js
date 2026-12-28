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

  const { createPosterUploads, messageAttachments } = await server.ssrLoadModule('/src/lib/posterUploads.ts');
  const file = name => new File(['poster'], name, { type: 'image/png' });
  const tick = () => new Promise(resolve => setImmediate(resolve));

  await t.test('picking again immediately shows both files and preserves attachment order', async t => {
    const received = [], finish = [];
    const q = createPosterUploads('test', input => received.push(input), assert.fail,
      (_task, id, f) => new Promise(resolve => finish.push(() => resolve({ id, name: f.name }))));
    t.after(q.clear);
    q.add([file('第一张.png')]);
    q.add([file('第二张.png'), file('第三张.png')]);
    assert.deepEqual(q.snapshot().map(x => x.status), ['uploading','waiting','waiting']);
    q.remove(q.snapshot()[2].id);
    finish.shift()();
    await tick();
    assert.equal(q.snapshot()[0].file.name, '第二张.png');
    finish.shift()();
    await tick();
    assert.deepEqual(received.map(x => x.name), ['第一张.png','第二张.png']);
    assert.deepEqual(q.snapshot(), []);
  });

  await t.test('a failed file can retry without dropping the next file or duplicating it', async t => {
    const received = [], errors = [];
    const q = createPosterUploads('test', x => received.push(x.name), e => errors.push(e),
      async (_task, id, f) => {
        if (f.name === 'a.jpg' && !errors.length) throw Error('网络异常');
        return { id, name: f.name };
      });
    t.after(q.clear);
    q.add([file('a.jpg'), file('b.png')]);
    await tick();
    assert.equal(q.snapshot()[0].error, '网络异常');
    assert.deepEqual(received, ['b.png']);
    q.retry(q.snapshot()[0].id);
    await tick();
    assert.deepEqual(received, ['b.png','a.jpg']);
    assert.deepEqual(q.snapshot(), []);
  });

  await t.test('cancellation and task switching ignore late responses', async t => {
    const delivered = [], calls = [];
    const q = createPosterUploads('test', x => delivered.push(x), assert.fail,
      (_task, id, f, signal) => new Promise(resolve => calls.push({ signal, resolve })));
    t.after(q.clear);
    q.add([file('same.png'), file('same.png')]);
    q.remove(q.snapshot()[0].id);
    assert.equal(calls[0].signal.aborted, true);
    assert.equal(calls[1].signal.aborted, false);
    q.clear();
    assert.equal(calls[1].signal.aborted, true);
    calls.forEach(c => c.resolve({}));
    await tick();
    assert.deepEqual(delivered, []);
    assert.deepEqual(q.snapshot(), []);
  });

  await t.test('a stalled upload times out and the next file can finish', async t => {
    const delivered = [];
    const q = createPosterUploads('test', x => delivered.push(x.name), assert.fail,
      async (_task, id, f) => f.name === 'slow.png' ? new Promise(() => {}) : { id, name: f.name }, 15);
    t.after(q.clear);
    q.add([file('slow.png'), file('ok.png')]);
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.deepEqual(delivered, ['ok.png']);
    assert.match(q.snapshot()[0].error, /超时/);
  });

  await t.test('message history keeps image and document previews without file contents', async () => {
    const { SentPosterAttachments, PosterDraftAttachments } = await server.ssrLoadModule('/src/app/components/PosterAttachments.tsx');
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const items = messageAttachments([
      { id: 'a', name: '图片.png', previewUrl: '/api/posters/example.png' },
      { id: 'b', name: '<活动>.docx', document: true, text: 'private source' },
      { id: 'c', name: 'logo', kind: 'brand-element' },
    ]);
    const saved = JSON.parse(JSON.stringify(items));
    assert.equal(saved.length, 2);
    const html = renderToStaticMarkup(createElement(SentPosterAttachments, { items: saved }));
    assert.match(html, /<img[^>]+example.png/);
    assert.match(html, /<svg/);
    assert.match(html, /&lt;活动&gt;.docx/);
    assert.doesNotMatch(html, /private source|logo/);
    assert.equal(renderToStaticMarkup(createElement(SentPosterAttachments, { items: [] })), '');
    const pending = ['uploading','waiting','failed'].map((status, i) => ({
      status, id: String(i), file: file(i+'.png'), error: i === 2 ? '网络异常' : undefined,
    }));
    const draft = renderToStaticMarkup(createElement(PosterDraftAttachments, { items: [], pending }));
    assert.match(draft, /上传中/);
    assert.match(draft, /等待上传/);
    assert.match(draft, /取消上传 0.png/);
    assert.match(draft, /重试上传 2.png/);
    assert.match(draft, /网络异常/);
  });
});
