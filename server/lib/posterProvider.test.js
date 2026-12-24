import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPosterProvider, inspectImage } from './posterProvider.js';

const key = 'sk-poster-only-test-1234567';
const env = { DASHSCOPE_API_KEY: key };
const turbo = 'qwen-image-2.1-turbo';
const standard = 'qwen-image-3.0';
const pro = 'qwen-image-3.0-pro';
const input = { prompt: '设计读书会海报', width: 900, height: 1600 };
const png = readFileSync(new URL('../../public/favicon.png', import.meta.url));
const jpeg = readFileSync(new URL('../../public/demo-assets/xarelto-af-ppt/slide-03-bg.jpg', import.meta.url));
const webp = Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 'base64');
const image = b => 'data:' + inspectImage(b).mime + ';base64,' + b.toString('base64');
const taskId = '17d7d840-82b9-485b-a954-724d06bc88d2';
const resultUrl = 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/poster.png?Expires=123';
const taskResponse = (taskStatus, content = []) => Response.json({
  output: { task_id: taskId, task_status: taskStatus, choices: [{ message: { content } }] },
});
const succeeded = url => taskResponse('SUCCEEDED', [{ image: url }]);
function modelWithImage(bytes, observe = () => {}) {
  return async (url, init) => {
    observe(url, init);
    if (init.method === 'POST') return taskResponse('PENDING');
    if (url === resultUrl) return new Response(bytes);
    return succeeded(resultUrl);
  };
}
const safe = code => e => e.status === code && !String(e.stack).includes(key);

test('Only the configured Beijing endpoint receives the key, no unrequested fields', async () => {
  const calls = [];
  const provider = createPosterProvider({ env: { DASHSCOPE_WORKSPACE_ID: 'llm-abc' },
    fetchImpl: modelWithImage(jpeg, (url, init) => calls.push({ url, init })) });
  assert.deepEqual(provider.status(), { configured: false, model: pro, modelSelection: true });
  await assert.rejects(provider.generate(input), safe(503));
  for (const apiKey of ['', 'sk-sp-only-test-123456789012345', 'sk-xxxxxxxxxxxxxxxxxxxxx', key + '\nContent']) {
    assert.throws(() => provider.configure({ apiKey }), safe(400));
  }
  assert.deepEqual(provider.configure({ apiKey: key }), { configured: true, model: pro, modelSelection: true });
  const result = await provider.generate({ ...input, url: 'https://invalid.test', n: 4 });
  assert.deepEqual(result, { bytes: jpeg, mime: 'image/jpeg', width: 1600, height: 900, model: turbo });
  const { url, init } = calls[0];
  assert.equal(url, 'https://llm-abc.cn-beijing.maas.aliyuncs.com/api/v1/services/aigc/image-generation/generation');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Bearer ' + key);
  assert.equal(init.headers['X-DashScope-Async'], 'enable');
  assert.equal(init.redirect, 'error');
  assert.equal(calls[1].url, 'https://llm-abc.cn-beijing.maas.aliyuncs.com/api/v1/tasks/' + taskId);
  assert.equal(calls[1].init.headers.Authorization, 'Bearer ' + key);
  assert.equal(calls[1].init.method, 'GET');
  assert.equal(calls[2].url, resultUrl);
  assert.equal(calls[2].init.headers, undefined);
  assert.equal(calls[2].init.redirect, 'error');
  assert.deepEqual(JSON.parse(init.body), {
    model: turbo, input: { messages: [{ role: 'user', content: [{ text: input.prompt }] }] },
    parameters: { size: '900*1600', n: 1 },
  });
  assert.deepEqual(provider.clear(), { configured: false, model: pro, modelSelection: true });
  assert.equal(calls.length, 3);
});

test('Single and multiple image requests preserve the reference order and MIME type', async () => {
  const requests = [];
  const provider = createPosterProvider({ env, fetchImpl: modelWithImage(webp, (url, init) => {
    if (init.method === 'POST') requests.push({ url, body: JSON.parse(init.body) });
  }) });
  const images = [image(jpeg), image(webp), ...Array(8).fill(image(png))];
  await provider.generate({ ...input, images: [image(jpeg)] });
  const result = await provider.generate({ ...input, images });
  assert.deepEqual(result, { bytes: webp, mime: 'image/webp', width: 1, height: 1, model: turbo });
  assert.equal(requests[0].url, 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation');
  assert.deepEqual(requests[0].body.input.messages[0].content, [{ image: image(jpeg) }, { text: input.prompt }]);
  assert.deepEqual(requests[1].body.input.messages[0].content, [...images.map(image => ({ image })), { text: input.prompt }]);
});

test('Size normalization respects both area and ratio for small, large and wide canvases', async () => {
  let size;
  const provider = createPosterProvider({ env, fetchImpl: modelWithImage(png, (_, init) => {
    if (init.method === 'POST') size = JSON.parse(init.body).parameters.size;
  }) });
  for (const [width, height] of [[128,128],[300,500],[80,10],[3000,6000],[8000,1000],[1000,8000],[4096,4096]]) {
    await provider.generate({ ...input, width, height });
    const [w,h] = size.split('*').map(Number);
    assert.ok(w * h >= 512 ** 2 && w * h <= 2048 ** 2);
    assert.ok(Math.max(w,h) <= 8 * Math.min(w,h));
    assert.ok(Math.abs(w / h / (width / height) - 1) < .01);
  }
});

test('Invalid prompt, dimensions, untrusted references and malformed workspace never call the model', async () => {
  let calls = 0;
  const fetchImpl = () => { calls++; };
  const provider = createPosterProvider({ env, fetchImpl });
  for (const bad of [{ prompt: '  ' }, { width: 0 }, { height: 1 }, { width: 1.5 }, { images: null },
    { images: Array(11).fill(image(png)) }, { images: ['https://invalid.test/1.png'] },
    { images: ['data:image/png;base64,aaaa'] }, { images: [image(png).replace('png', 'jpeg')] }]) {
    await assert.rejects(provider.generate({ ...input, ...bad }), safe(400));
  }
  const oversized = 'data:image/png;base64,' + 'A'.repeat(14_000_000);
  await assert.rejects(provider.generate({ ...input, images: [oversized] }), safe(413));
  const invalid = createPosterProvider({ env: { ...env, DASHSCOPE_WORKSPACE_ID: 'host.invalid/' }, fetchImpl });
  await assert.rejects(invalid.generate(input), safe(500));
  const tooWide = Buffer.from(png);
  tooWide.writeUInt32BE(8001, 16);
  for (const b of [null, tooWide, Buffer.from('text'), png.subarray(0, 32), jpeg.subarray(0, 32)]) {
    assert.throws(() => inspectImage(b), safe(400));
  }
  assert.equal(calls, 0);
});

test('Invalid submissions and HTTP failures never expose provider details or resubmit', async () => {
  const errors = [
    [() => Response.json({ output: { task_id: '../' + key } }), 502],
    [() => Response.json({ output: {} }), 502],
    [() => new Response(key), 502],
    [() => new Response(key, { status: 401 }), 401],
    [() => new Response(key, { status: 429 }), 429],
    [() => new Response(key, { status: 503 }), 502],
    [() => { throw new Error(key); }, 502],
  ];
  for (const [make, code] of errors) {
    let attempts = 0;
    const provider = createPosterProvider({ env, fetchImpl: () => { attempts++; return make(); } });
    await assert.rejects(provider.generate(input), safe(code));
    assert.equal(attempts, 1);
  }
});

test('A slow reference edit polls beyond three minutes and downloads after one submission', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const started = Date.now();
  let submissions = 0;
  let queries = 0;
  const provider = createPosterProvider({ env, fetchImpl: async (url, init) => {
    if (init.method === 'POST') {
      submissions++;
      assert.equal(JSON.parse(init.body).input.messages[0].content[0].image, image(png));
      return taskResponse('PENDING');
    }
    if (url === resultUrl) return new Response(jpeg);
    assert.ok(url.endsWith('/api/v1/tasks/' + taskId));
    queries++;
    if (queries === 2) return new Response(null, { status: 503 });
    return Date.now() - started < 185_000 ? taskResponse('RUNNING') : succeeded(resultUrl);
  } });
  const pending = provider.generate({ ...input, model: pro, images: [image(png)] });
  for (let elapsed = 0; elapsed <= 185_000; elapsed += 5_000) {
    await new Promise(setImmediate);
    t.mock.timers.tick(5_000);
  }
  assert.deepEqual((await pending).bytes, jpeg);
  assert.equal(submissions, 1);
  assert.ok(queries > 36);
});

test('Reject off-provider result URLs and invalid or oversized image bodies', async () => {
  const cases = [
    ['http://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/image.png', null],
    ['https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com.invalid.test/image.png', null],
    ['https://127.0.0.1/image.png', null],
    ['https://user@dashscope-result-bj.oss-cn-beijing.aliyuncs.com/image.png', null],
    [resultUrl, new Response(key)],
    [resultUrl, new Response(png, { headers: { 'content-length': String(37 * 1024 * 1024) } })],
  ];
  for (const [url, result] of cases) {
    let requests = 0;
    const provider = createPosterProvider({ env, fetchImpl: async (_, init) => {
      requests++;
      if (init.method === 'POST') return taskResponse('PENDING');
      return requests === 2 ? succeeded(url) : result;
    } });
    await assert.rejects(provider.generate(input), safe(502));
    assert.equal(requests, result ? 3 : 2);
  }
});

test('Cancellation is respected before and during a request, with a bounded wait for the result', async t => {
  let attempts = 0;
  const provider = createPosterProvider({ env, fetchImpl: (_, {signal}) => new Promise((_, reject) => {
    attempts++;
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }) });
  await assert.rejects(provider.generate({ ...input, signal: AbortSignal.abort() }), safe(499));
  const controller = new AbortController();
  const waiting = provider.generate({ ...input, signal: controller.signal });
  controller.abort();
  await assert.rejects(waiting, safe(499));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const delayed = provider.generate(input);
  t.mock.timers.tick(60_000);
  await assert.rejects(delayed, error => safe(504)(error) && /提交结果未确认/.test(error.message));
  assert.equal(attempts, 2);

  let sendCount = 0;
  const waitingForResult = createPosterProvider({ env, fetchImpl: async (_, { method, signal }) => {
    if (method === 'POST') {
      sendCount++;
      return taskResponse('PENDING');
    }
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  } });
  const pending = waitingForResult.generate(input);
  await new Promise(setImmediate);
  t.mock.timers.tick(600_000);
  await assert.rejects(pending, error => safe(504)(error) && error.message.includes(taskId));
  assert.equal(sendCount, 1);
});

test('Only billing failures map to 402, ordinary denials do not ask users to recharge', async () => {
  const billingMessage = 'Access denied, please make sure your account is in good standing.';
  for (const [body,status] of [
    [{ code: 'Arrearage', message: key },402],
    [{ error: { code: 'isv.OUT_OF_SERVICE', message: key } },402],
    [{ error: { code: 'AccessDenied', message: billingMessage } },402],
    [billingMessage,402],
    [{ error: { code: 'AccessDenied', message: key } },403],
  ]) {
    const provider = createPosterProvider({ env, fetchImpl: async () =>
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 403 }) });
    await assert.rejects(provider.generate(input), err => safe(status)(err) && !err.message.includes(billingMessage));
  }
});

test('Unpurchased prompts activation, not credential replacement or recharge', async () => {
  const error = { code: 'AccessDenied.Unpurchased', message: key + input.prompt };
  for (const body of [error, { error }]) {
    const provider = createPosterProvider({ env, fetchImpl: async () => Response.json(body, { status: 403 }) });
    await assert.rejects(provider.generate(input), err => safe(403)(err) &&
      /尚未开通.*北京.*实名认证/.test(err.message) && !/API Key|充值/.test(err.message) && !err.message.includes(input.prompt));
    assert.equal(provider.status().configured, true);
  }
});

test('All three models accept their full reference count without downscaling a valid large canvas', async () => {
  const calls = [];
  const provider = createPosterProvider({ env, fetchImpl: modelWithImage(jpeg, (_, init) => {
    if (init.method === 'POST') calls.push(JSON.parse(init.body));
  }) });
  for (const [model, limit] of [[pro,3],[standard,3],[turbo,10]]) {
    const images = Array(limit).fill(image(png));
    const res = await provider.generate({ ...input, model, width: 1600, height: 900, images });
    assert.equal(res.model, model);
    const body = calls.at(-1);
    assert.equal(body.model, model);
    assert.equal(body.parameters.size, '1600*900');
    assert.equal(body.input.messages[0].content.length, limit + 1);
    await assert.rejects(provider.generate({ ...input, model, images: [...images, image(png)] }), safe(400));
  }
  assert.equal(calls.length, 3);
});

test('Only known models are accepted and a failed generation never switches to a different model', async () => {
  const calls = [];
  const provider = createPosterProvider({ env, fetchImpl: async (_, init) => {
    calls.push(JSON.parse(init.body).model);
    return new Response(key, { status: 503 });
  } });
  for (const model of ['', null, 'constructor', [turbo], {}, 'qwen-image-2.1-pro']) {
    await assert.rejects(provider.generate({ ...input, model }), safe(400));
  }
  assert.equal(calls.length, 0);
  for (const model of [pro, standard, turbo]) {
    await assert.rejects(provider.generate({ ...input, model }), safe(502));
  }
  assert.deepEqual(calls, [pro, standard, turbo]);
});
