// DashScope image generation: https://help.aliyun.com/zh/model-studio/qwen-image-generation-and-editing-api-reference
import timers from 'node:timers/promises';
import { decidePosterTurn } from './posterChat.js';
import { DEFAULT_MODEL, LEGACY_MODEL, POSTER_GENERATION_TIMEOUT_MS, planPoster } from '../../shared/posterModels.js';

const maxInput = 10 * 1024 * 1024;
const maxOutput = 36 * 1024 * 1024;
const badImage = '模型未返回完整的海报图片，请检查生成结果后再决定是否重试。';
const problem = (status, message) => Object.assign(new Error(message), { status });

function endpoint(workspace) {
  const id = (workspace ?? '').trim();
  if (id && !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(id)) {
    throw problem(500, '北京业务空间 ID 格式不正确，请检查本地设置。');
  }
  const host = id ? id + '.cn-beijing.maas.aliyuncs.com' : 'dashscope.aliyuncs.com';
  return 'https://' + host;
}

function readKey(value) {
  const key = typeof value === 'string' ? value.trim() : '';
  return /^sk-[A-Za-z0-9_.-]{16,256}$/.test(key) &&
    !/^sk-(?:sp-|x+$|your[-_]|example|placeholder|replace[-_])/i.test(key) ? key : '';
}

function decode(value, limit) {
  if (typeof value !== 'string' || !value || value.length > Math.ceil(limit / 3) * 4 ||
      value.length % 4 || /[^A-Za-z0-9+/=]/.test(value)) return null;
  const bytes = Buffer.from(value, 'base64');
  return bytes.length <= limit && bytes.toString('base64') === value ? bytes : null;
}

// Read dimensions from the actual image, never from MIME labels or billing metadata.
function inspect(b) {
  if (!b || b.length < 24) return null;
  const tag = offset => b.toString('latin1', offset, offset + 4);
  if (b.length >= 57 && b.toString('hex', 0, 8) === '89504e470d0a1a0a' &&
      b.readUInt32BE(8) === 13 && tag(12) === 'IHDR' && tag(b.length - 8) === 'IEND' &&
      b.includes('IDAT', 33)) {
    return { mime: 'image/png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  if (b.readUInt16BE(0) === 0xffd8 && b.readUInt16BE(b.length - 2) === 0xffd9) {
    let pos = 2;
    while (pos + 4 < b.length && b[pos] === 0xff) {
      while (b[pos] === 0xff) pos++;
      const marker = b[pos++];
      if (pos + 2 > b.length || marker === 0xda) break;
      const length = b.readUInt16BE(pos);
      if (length < 2 || pos + length > b.length) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 8) {
        return { mime: 'image/jpeg', width: b.readUInt16BE(pos + 5), height: b.readUInt16BE(pos + 3) };
      }
      pos += length;
    }
  }
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length &&
      b.readUInt32LE(16) + 20 <= b.length) {
    const mime = 'image/webp';
    if (tag(12) === 'VP8X' && b.length > 30) {
      return { mime, width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    }
    if (tag(12) === 'VP8L' && b.length > 25 && b[20] === 0x2f) {
      const dims = b.readUInt32LE(21);
      return { mime, width: 1 + (dims & 0x3fff), height: 1 + ((dims >>> 14) & 0x3fff) };
    }
    if (tag(12) === 'VP8 ' && b.length > 30 && b.readUIntBE(23, 3) === 0x9d012a) {
      return { mime, width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    }
  }
  return null;
}

export function inspectImage(bytes) {
  const info = Buffer.isBuffer(bytes) && inspect(bytes);
  if (!info) throw problem(400, '请使用完整的 PNG、JPEG 或 WebP 图片。');
  const { width, height } = info;
  if (!width || !height || Math.max(width, height) > Math.min(8000, 10 * Math.min(width, height))) {
    throw problem(400, '参考图每边需为 1–8000 像素，长短边之比不能超过 10:1。');
  }
  return info;
}

function validateImages(images) {
  if (!Array.isArray(images) || images.length > 10) throw problem(400, '最多可使用 10 张参考图。');
  let remaining = maxInput;
  for (const image of images) {
    const match = typeof image === 'string' && /^data:image\/(png|jpe?g|webp);base64,/i.exec(image);
    if (!match) throw problem(400, '请使用本地 PNG、JPEG 或 WebP 参考图。');
    const raw = image.slice(match[0].length);
    if (Buffer.byteLength(raw, 'base64') > remaining) throw problem(413, '所有参考图合计不能超过 10 MB。');
    const bytes = decode(raw, remaining);
    const info = inspectImage(bytes);
    if (info.mime !== 'image/' + match[1].toLowerCase().replace(/^jpg$/, 'jpeg')) {
      throw problem(400, '参考图格式与内容不符，请重新选择图片。');
    }
    remaining -= bytes.length;
  }
}

// A 403 may also indicate missing permissions. Only explicit billing errors warrant a recharge prompt.
function apiError(status, raw = '') {
  const standard = 'Access denied, please make sure your account is in good standing.';
  let data;
  try { data = JSON.parse(raw); } catch { /* Some upstream errors are plain text. */ }
  const errors = [data, data?.error];
  if (status === 403 && errors.some(e => e?.code === 'AccessDenied.Unpurchased')) {
    return problem(403, '百炼服务尚未开通（AccessDenied.Unpurchased）。请到百炼控制台的华北 2（北京）查看「功能受限」提示。如提示未实名认证，请先完成认证并刷新控制台。');
  }
  if (raw.trim() === standard || errors.some(e => e?.code === 'Arrearage' || e?.code === 'isv.OUT_OF_SERVICE' ||
      (typeof e?.message === 'string' && e.message.trim() === standard))) status = 402;
  if (status === 401) return problem(401, '百炼未通过密钥验证，请检查 API Key 是否有效且属于华北 2（北京）。');
  if (status === 403) return problem(403, '当前账号无权调用千问图像模型，请检查北京地域业务空间和模型访问权限。');
  if (status === 402) return problem(402, '模型账户余额不足，请检查百炼可用额度。');
  if (status === 429) return problem(429, '模型调用受限，请检查额度或稍后重试。');
  if (status === 400 || status === 422) return problem(400, '模型未接受请求，请检查提示词、参考图和尺寸。');
  if (status === 413) return problem(413, '提交的图片过大，请压缩后重试。');
  return problem(502, '图像生成服务暂不可用，请稍后重试。');
}

async function requireSuccess(response) {
  if (response.ok) return;
  if (response.status >= 400 && response.status < 500) {
    throw apiError(response.status, await response.text());
  }
  await response.body?.cancel();
  throw apiError(response.status);
}

async function withRequestTimeout(signal, ms, request) {
  signal.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), ms);
  try {
    return await request(controller.signal);
  } catch (error) {
    controller.signal.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

async function pollImageTask(fetchImpl, url, authorization, taskId, signal) {
  const lookup = url + '/api/v1/tasks/' + taskId;
  for (;;) {
    // A transient lookup failure can be retried without creating another image task.
    const task = await withRequestTimeout(signal, 15_000, async requestSignal => {
      const response = await fetchImpl(lookup, {
        method: 'GET', headers: { Authorization: authorization }, redirect: 'error', signal: requestSignal,
      }).catch(() => {
        requestSignal.throwIfAborted();
        return null;
      });
      if (!response || response.status === 429 || response.status >= 500) {
        await response?.body?.cancel();
        return null;
      }
      await requireSuccess(response);
      return { output: (await response.json())?.output };
    }).catch(error => {
      if (error?.name === 'TimeoutError' && !signal.aborted) return null;
      throw error;
    });
    if (task) {
      const { output } = task;
      if (output?.task_id !== taskId) throw problem(502, '百炼返回的任务编号与本次请求不一致。');
      switch (output.task_status) {
        case 'SUCCEEDED': return output;
        case 'PENDING':
        case 'RUNNING': break;
        case 'FAILED': {
          const error = apiError(502, JSON.stringify(output));
          if (error.status === 402) throw error;
          throw problem(502, '百炼报告本次图像任务失败，任务编号：' + taskId + '。');
        }
        case 'CANCELED': throw problem(499, '本次图像任务已在百炼取消。');
        default: throw problem(502, '百炼未能确认图像任务状态，任务编号：' + taskId + '。');
      }
    }
    await timers.setTimeout(5_000, undefined, { signal });
  }
}

async function downloadImage(fetchImpl, output, signal) {
  const parts = output.choices?.[0]?.message?.content;
  const files = Array.isArray(parts) ? parts.filter(part => typeof part?.image === 'string') : [];
  if (files.length !== 1) throw problem(502, badImage);
  let url;
  try { url = new URL(files[0].image); }
  catch { throw problem(502, badImage); }
  // DashScope signs its OSS result URLs. Never forward the API key or follow redirects.
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/^dashscope-[a-z0-9-]+\.oss-(?:cn-[a-z0-9-]+|accelerate)\.aliyuncs\.com$/.test(url.hostname)) {
    throw problem(502, badImage);
  }
  const response = await fetchImpl(url.href, { method: 'GET', redirect: 'error', signal });
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxOutput) {
    await response.body?.cancel();
    throw problem(502, badImage);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxOutput) throw problem(502, badImage);
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks, size);
  const info = inspect(bytes);
  if (!info?.width || !info.height || info.width * info.height > 2048 ** 2 ||
      Math.max(info.width, info.height) > Math.min(info.width, info.height) * 8) {
    throw problem(502, badImage);
  }
  return { bytes, ...info };
}

/** Single-user loopback service. A temporary key never touches disk or the status response. */
export function createPosterProvider({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  let temporary = '';
  const current = () => temporary || readKey(env.DASHSCOPE_API_KEY);
  const status = () => ({ configured: Boolean(current()), model: DEFAULT_MODEL, modelSelection: true });
  function configure(input) {
    const key = readKey(input?.apiKey);
    if (!key) throw problem(400, '请填写北京地域的百炼 API Key，暂不支持 Token Plan 密钥。');
    temporary = key;
    return status();
  }
  function clear() {
    temporary = '';
    return status();
  }
  async function generate({ model = LEGACY_MODEL, prompt, width, height, images = [], signal } = {}) {
    const key = current();
    if (!key) throw problem(503, '请先填写北京地域的百炼 API Key。');
    const url = endpoint(env.DASHSCOPE_WORKSPACE_ID);
    if (typeof prompt !== 'string' || !prompt.trim()) throw problem(400, '请描述需要生成或修改的海报。');
    if (!Array.isArray(images)) throw problem(400, '请检查参考图列表。');
    const plan = planPoster(model, width, height, images.length);
    const size = plan.width + '*' + plan.height;
    validateImages(images);
    const content = [...images.map(image => ({ image })), { text: prompt.trim() }];
    const body = {
      model: plan.model,
      input: { messages: [{ role: 'user', content }] },
      parameters: { size, n: 1 },
    };
    const cancelled = () => problem(499, '已取消本次海报请求。');
    if (signal?.aborted) throw cancelled();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, POSTER_GENERATION_TIMEOUT_MS);
    const authorization = 'Bearer ' + key;
    let taskId;
    try {
      const accepted = await withRequestTimeout(controller.signal, 60_000, async submitSignal => {
        const response = await fetchImpl(url + '/api/v1/services/aigc/image-generation/generation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: authorization, 'X-DashScope-Async': 'enable' },
          body: JSON.stringify(body),
          redirect: 'error',
          signal: submitSignal,
        });
        await requireSuccess(response);
        return response.json();
      });
      if (typeof accepted?.output?.task_id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(accepted.output.task_id)) {
        throw problem(502, '未取得百炼任务编号，请先检查调用记录再重试。');
      }
      taskId = accepted.output.task_id;
      const output = await pollImageTask(fetchImpl, url, authorization, taskId, controller.signal);
      const image = await downloadImage(fetchImpl, output, controller.signal);
      return { ...image, model: plan.model };
    } catch (error) {
      if (signal?.aborted) throw cancelled();
      if (taskId && controller.signal.aborted) {
        throw problem(504, '等待百炼图像任务超过 10 分钟。请先查询任务 ' + taskId + ' 的状态，避免重复计费。');
      }
      if (!taskId && (controller.signal.aborted || error?.name === 'TimeoutError')) {
        throw problem(504, '百炼提交结果未确认，请先检查调用记录，避免重复计费。');
      }
      if (Number.isInteger(error?.status)) throw error;
      if (taskId) throw problem(502, '未能取回图像，请先查询百炼任务 ' + taskId + '，避免重复计费。');
      throw problem(502, '未能确认百炼是否收到图像任务，请先检查调用记录再重试。');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }
  async function chat({ taskContext, message, history, images = [], selectedCount, signal }) {
    validateImages(images);
    return decidePosterTurn({ taskContext, message, history, images, selectedCount, signal, fetchImpl,
      key: current(), workspaceId: env.DASHSCOPE_WORKSPACE_ID });
  }
  return { status, configure, clear, generate, chat };
}
