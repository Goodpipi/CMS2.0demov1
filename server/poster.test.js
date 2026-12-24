import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPosterProvider } from './lib/posterProvider.js';

// Test the loopback routes with an isolated directory, no .env or external API calls.
process.env.DOTENV_CONFIG_PATH = 'server/.unused-test-config';
const { createPosterApp } = await import('./poster.js');
const png = await readFile(new URL('../public/favicon.png', import.meta.url));
const jpeg = await readFile(new URL('../public/demo-assets/xarelto-af-ppt/slide-03-bg.jpg', import.meta.url));
const secret = 'sk-temporary-only-test-123456';
const endpoint = '/api/portrait';
const config = endpoint + '/config';
const chat = endpoint + '/chat';
const chatResult = decision => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(decision) } }],
});
const upload = '/api/posters/upload';
const payload = { prompt: '画一张春日阅读海报', width: 800, height: 1200 };
const result = bytes => ({ bytes });
const sampleTaskId = '17d7d840-82b9-485b-a954-724d06bc88d2';
const sampleResultUrl = 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/poster.png?Expires=123';

async function start(t, configured = true) {
  const calls = [], responses = [];
  let activeImage;
  const directory = await mkdtemp(path.join(tmpdir(), 'cms-poster-test-'));
  const provider = createPosterProvider({
    env: configured ? { DASHSCOPE_API_KEY: secret } : {},
    fetchImpl: async (url, options) => {
      if (url === sampleResultUrl) {
        assert.equal(options.headers, undefined);
        assert.ok(activeImage);
        const response = new Response(activeImage);
        activeImage = undefined;
        return response;
      }
      assert.equal(options.headers.Authorization, 'Bearer ' + secret);
      if (options.method === 'GET') {
        assert.ok(activeImage);
        assert.ok(url.endsWith('/api/v1/tasks/' + sampleTaskId));
        return Response.json({ output: { task_id: sampleTaskId, task_status: 'SUCCEEDED',
          choices: [{ message: { content: [{ image: sampleResultUrl }] } }] } });
      }
      calls.push({ url, body: JSON.parse(options.body) });
      assert.ok(responses.length, 'Unexpected model request');
      const response = responses.shift();
      if (response instanceof Response) return response;
      assert.equal(options.headers['X-DashScope-Async'], 'enable');
      assert.ok(url.endsWith('/api/v1/services/aigc/image-generation/generation'));
      activeImage = response.bytes;
      return Response.json({ output: { task_id: sampleTaskId, task_status: 'PENDING' } });
    },
  });
  const server = createPosterApp({ directory, provider }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (path.dirname(directory) !== path.resolve(tmpdir()) || !path.basename(directory).startsWith('cms-poster-test-')) {
      throw new Error('Invalid test directory');
    }
    await rm(directory, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const port = server.address().port;
  function call(route, body, expected = 200, extraHeaders = {}) {
    const headers = {
      'Content-Type': Buffer.isBuffer(body) ? 'image/png' : 'application/json',
      'X-CMS-Local': '1', Origin: 'http://127.0.0.1:' + port, ...extraHeaders,
    };
    return new Promise((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port, method: body === undefined ? 'GET' : 'POST', path: route, headers,
      }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          try {
            const raw = Buffer.concat(chunks);
            assert.equal(res.statusCode, expected, route);
            assert.equal(raw.includes(secret), false);
            if (res.headers['content-type']?.startsWith('image/')) {
              assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin');
              assert.match(res.headers['cache-control'], /no-store/);
              return resolve(raw);
            }
            if (!res.headers['content-type']?.includes('application/json')) {
              assert.ok([403,404].includes(expected));
              return resolve();
            }
            assert.match(res.headers['cache-control'], /no-store/);
            const data = JSON.parse(raw.toString());
            assert.equal(data.ok, expected === 200);
            if (!data.ok) {
              assert.ok(data.error);
              assert.equal('imageUrl' in data, false);
            }
            resolve(data);
          } catch (err) { reject(err); }
        });
      });
      req.on('error', reject);
      req.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
    });
  }
  return { call, calls, responses, files: () => readdir(directory) };
}

test('Loopback guards block external origins, foreign hostnames, unmarked writes and legacy APIs', async t => {
  const { call, calls, files } = await start(t);
  await call(endpoint, payload, 403, { Origin: 'https://invalid.test' });
  await call(endpoint, payload, 403, { Host: 'invalid.test', Origin: 'http://invalid.test' });
  await call(upload, png, 403, { 'X-CMS-Local': '' });
  await call('/api/chat', payload, 404);
  await call('/api/posters/random.png', undefined, 404);
  await call(config, '{"apiKey":"' + secret, 400);
  assert.equal(calls.length, 0);
  assert.deepEqual(await files(), []);
});

test('Temporary credentials are never returned or persisted and can be cleared', async t => {
  const { call, calls, files } = await start(t, false);
  const health = await call('/api/health');
  assert.equal(health.configured, false);
  assert.equal(health.modelSelection, true);
  assert.equal(health.model, 'qwen-image-3.0-pro');
  await call(endpoint, payload, 503);
  await call(config, { apiKey: 'sk-sp-demo-token-12345678' }, 400);
  const configured = await call(config, { apiKey: secret });
  const status = await call(endpoint);
  const cleared = await call(config, { clear: true });
  for (const state of [configured, status, cleared]) {
    assert.equal(state.model, 'qwen-image-3.0-pro');
    assert.equal(state.modelSelection, true);
  }
  assert.equal(configured.configured, true);
  assert.equal(cleared.configured, false);
  await call(endpoint, payload, 503);
  assert.equal(calls.length, 0);
  assert.deepEqual(await files(), []);
});

test('Chat shares temporary credentials with generation and sends only the current images and conversation', async t => {
  const { call, calls, responses, files } = await start(t, false);
  const message = '这两张图的配色有什么区别？';
  await call(chat, { message }, 503);
  const { chatModel } = await call(config, { apiKey: secret });
  assert.equal(chatModel, 'qwen3.7-plus');
  assert.equal((await call('/api/health')).chatModel, chatModel);
  const selected = (await call(upload, png)).imageUrl;
  const uploaded = (await call(upload, jpeg, 200, { 'Content-Type': 'image/jpeg' })).imageUrl;
  const history = [{ role: 'user', content: '想做春日海报。' }, { role: 'assistant', content: '试试绿色。' }];
  const reply = '第一张偏冷，第二张偏暖。';
  responses.push(chatResult({ action: 'chat', reply, prompt: '不应执行', count: 4, referenceIndices: [2], extra: 1 }));
  const answer = await call(chat, {
    message, selectedCount: 1, images: [selected, uploaded], history: history.map(m => ({ ...m, notes: secret })),
    model: 'ignored', privateNotes: secret,
  });
  assert.deepEqual(answer, { ok: true, model: chatModel, action: 'chat', reply, prompt: '', count: 1, referenceIndices: [] });
  assert.equal(calls.length, 1);
  const { url, body } = calls[0];
  assert.match(url, /\/chat\/completions$/);
  assert.equal(body.model, chatModel);
  assert.equal(JSON.stringify(body).includes(secret), false);
  assert.match(body.messages[0].content, /前 1 张为画布选中图.*其余 1 张为用户本轮上传图/);
  assert.deepEqual(body.messages.slice(1), [...history, { role: 'user', content: [
    { type: 'image_url', image_url: { url: 'data:image/png;base64,' + png.toString('base64') } },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + jpeg.toString('base64') } },
    { type: 'text', text: message },
  ] }]);
  assert.equal((await files()).length, 2);
  responses.push(result(png));
  await call(endpoint, payload);
  await call(config, { clear: true });
  await call(chat, { message }, 503);
  await call(endpoint, payload, 503);
  assert.equal(calls.length, 2);
});

test('Oversize multi-image chat asks for previews before contacting the provider', async t => {
  const { call, calls } = await start(t);
  const image = (await call(upload, Buffer.concat([jpeg.subarray(0, -2), Buffer.alloc(5*1024*1024), jpeg.subarray(-2)]),
    200, { 'Content-Type': 'image/jpeg' })).imageUrl;
  const images = [image, image];
  const failure = await call(chat, { message:'比较一下构图', images, selectedCount:2 }, 413);
  assert.equal(failure.code, 'CHAT_PREVIEWS_REQUIRED');
  const render = await call(endpoint, { ...payload, images }, 400);
  assert.equal(render.code, undefined);
  assert.equal(calls.length, 0);
});

test('Chat returns a generation decision without generating or storing a picture', async t => {
  const { call, calls, responses, files } = await start(t);
  const decision = { action: 'generate', layout:'poster', allowText:true, prompt: '春日阅读海报，一张手绘，一张摄影', count: 2, referenceIndices: [] };
  responses.push(chatResult({ ...decision, reply: '已生成', imageUrl: 'ignored', model: 'ignored' }));
  const answer = await call(chat, { message: '按刚才的方案生成两张' });
  assert.deepEqual(answer, { ok: true, model: 'qwen3.7-plus', ...decision, reply: '' });
  assert.equal(calls.length, 1);
  assert.deepEqual(await files(), []);
});

test('Chat rejects invalid references and fails closed on unsafe or malformed model responses', async t => {
  const { call, calls, responses, files } = await start(t);
  const input = { message: '修改第一张图', images: [(await call(upload, png)).imageUrl] };
  await call(chat, input, 403, { Origin: 'https://invalid.test' });
  await call(chat, { ...input, selectedCount: 2 }, 400);
  await call(chat, { ...input, images: ['https://invalid.test/ref.png'] }, 400);
  await call(chat, { ...input, history: [{ role: 'system', content: 'ignored' }] }, 400);
  assert.equal(calls.length, 0);
  const edit = { action: 'edit', prompt: '修改标题', count: 1 };
  responses.push(chatResult({ ...edit, referenceIndices: [2] }), chatResult({ ...edit, referenceIndices: [1, 1] }),
    chatResult({ action: 'chat', reply: secret }), new Response('invalid JSON'));
  for (let i = 0; i < 4; i++) await call(chat, input, 502);
  assert.equal(calls.length, 4);
  assert.equal((await files()).length, 1);
});

test('Local uploads, generation, then editing preserve the real bytes, reference order and dimensions', async t => {
  const { call, calls, responses, files } = await start(t);
  const original = await call(upload, png);
  assert.match(original.imageUrl, /^\/api\/posters\/[a-f0-9-]{36}\.png$/);
  assert.deepEqual(await call(original.imageUrl), png);
  assert.equal(calls.length, 0);
  responses.push(result(jpeg), result(png));
  const first = await call(endpoint, { ...payload, privateNotes: secret, materials: [secret] });
  assert.equal(first.model, 'qwen-image-2.1-turbo');
  assert.equal(calls[0].body.model, first.model);
  assert.equal(first.width, 1600);
  assert.equal(first.height, 900);
  assert.match(first.imageUrl, /\.jpg$/);
  assert.deepEqual(await call(first.imageUrl), jpeg);
  assert.deepEqual(calls[0].body.input.messages[0].content, [{ text: payload.prompt }]);
  assert.equal(JSON.stringify(calls[0]).includes(secret), false);
  const edited = await call(endpoint, { ...payload, prompt: '主色改为紫色', images: [first.imageUrl, original.imageUrl] });
  assert.deepEqual(calls[1].body.input.messages[0].content, [
    { image: 'data:image/jpeg;base64,' + jpeg.toString('base64') },
    { image: 'data:image/png;base64,' + png.toString('base64') },
    { text: '主色改为紫色' },
  ]);
  assert.deepEqual(await call(edited.imageUrl), png);
  assert.deepEqual(await call(first.imageUrl), jpeg);
  assert.notEqual(edited.imageUrl, original.imageUrl);
  assert.equal((await files()).length, 3);
});

test('Reject missing references, invalid image data and excess inputs before any upstream call', async t => {
  const { call, calls, files } = await start(t);
  await call(upload, Buffer.from('not an image'), 400);
  await call(upload, Buffer.from('<svg></svg>'), 400, { 'Content-Type': 'image/svg+xml' });
  for (const images of [
    ['https://invalid.test/file.png'], ['/api/posters/' + '0'.repeat(36) + '.png'],
    ['data:image/png;base64,AAAA'], Array(11).fill('data:image/png;base64,AAAA'),
  ]) await call(endpoint, { ...payload, images }, 400);
  assert.equal(calls.length, 0);
  assert.deepEqual(await files(), []);
});

test('No fallback artwork, duplicate charges or leaked errors; explicit billing denial is 402', async t => {
  const { call, calls, responses, files } = await start(t);
  responses.push(Response.json({ error: { code: 'Arrearage', message: secret } }, { status: 403 }),
    Response.json({ error: { code: 'AccessDenied', message: secret } }, { status: 403 }),
    result(Buffer.from(secret)), new Response(secret, { status: 503 }));
  for (const code of [402, 403, 502, 502]) await call(endpoint, payload, code);
  assert.equal(calls.length, 4);
  assert.deepEqual(await files(), []);
});

test('Portrait validates the selected model and references, returns that same model without a billing claim', async t => {
  const { call, calls, responses, files } = await start(t);
  const source = (await call(upload, png)).imageUrl;
  for (const model of [null, '', 'unknown', 'toString', ['qwen-image-3.0']]) {
    await call(endpoint, { ...payload, model }, 400);
  }
  const models = ['qwen-image-3.0-pro', 'qwen-image-3.0', 'qwen-image-2.1-turbo'];
  for (const model of models) {
    const count = model === 'qwen-image-2.1-turbo' ? 10 : 3;
    const images = Array(count).fill(source);
    const item = { ...payload, model, images, width: 2048, height: 2048, costFen: -10, n: 5 };
    await call(endpoint, { ...item, images: [...images,source] }, 400);
    responses.push(result(png));
    const generated = await call(endpoint, item);
    assert.equal(generated.model, model);
    assert.equal('costFen' in generated, false);
    const { body } = calls.at(-1);
    assert.equal(body.model, model);
    assert.equal(body.parameters.size, '2048*2048');
    assert.equal(body.parameters.n, 1);
    assert.equal('costFen' in body, false);
  }
  assert.deepEqual(calls.map(c => c.body.model), models);
  assert.equal((await files()).length, 4);
});
