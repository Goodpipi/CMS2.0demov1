import {
  applyPosterMockBrandAppearance, displaySizeForNatural, type ImageStudioProduct,
  type ImageStudioTurnSnapshot
} from './imageStudioMocks';

import { DEFAULT_MODEL, POSTER_CHAT_MODEL, type PosterModelId } from '../../shared/posterModels.js';
import { keepPosterImage, localPosterImage } from './posterFiles';

export const posterRecharge = 'https://billing-cost.console.aliyun.com/fortune/fund-management/recharge';
export const posterKeyPage = 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key';
export type PosterConfig = {
  configured:boolean;
  model:string;
  modelSelection:boolean;
  chatModel?:string;
  app?:string;
  localOnly?:boolean;
  hosted?:boolean;
  accessRequired?:boolean;
  publicAccess?:boolean;
};
export type PosterLookup = {action:'lookup';calls:(
  {tool:'search_task_context';query:string} | {tool:'read_asset'|'get_image_context';id:string}
)[]};
export type PosterDecision = {
  memory?:string; documentIds?:string[];
  action:'chat'|'generate'|'edit'|'regenerate';
  reply:string; prompt:string; count:number; referenceIndices:number[];
  layout?:'image'|'poster'; allowText?:boolean; titles?:string[]; taskTitle?:string;
};
export type PosterHistory = {role:'user'|'assistant';content:string}[];
type Rendered = {imageUrl:string; width:number; height:number};
export type PosterRequest = {model?:PosterModelId; prompt:string; width:number; height:number; images:string[]};
export const safeChat = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');

export function isHostedPosterPage() {
  return typeof location !== 'undefined' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

export class PosterOfflineError extends Error {
  constructor() {
    super(isHostedPosterPage()
      ? '线上海报服务暂时无法连接，请稍后重新检查。'
      : '本机 CMS 服务已断开，请在服务恢复后重新连接。');
  }
}

async function api<T>(path:string, payload?:unknown, signal?:AbortSignal):Promise<T> {
  const raw = payload instanceof Blob;
  const response = await fetch('/api/'+path,{
    method: payload ? 'POST':'GET', redirect:'error', cache:'no-store', signal,
    headers:payload ? {'Content-Type': raw ? payload.type : 'application/json', 'X-CMS-Local':'1'} : undefined,
    body:payload ? raw ? payload : JSON.stringify(payload) : undefined,
  }).catch(error=>{
    if (signal?.aborted) throw error;
    throw new PosterOfflineError();
  });
  const data = await response.json().catch(error=>{
    if (error instanceof TypeError && !signal?.aborted) throw new PosterOfflineError();
    return null;
  });
  if (!response.ok || !data?.ok) throw Object.assign(new Error(data?.error || '海报服务未正常响应。'),{status:response.status, code:data?.code});
  return data;
}
export async function readPosterConfig() {
  return api<PosterConfig>('portrait',undefined,AbortSignal.timeout(isHostedPosterPage()?30000:4000));
}
// This exact preflight response is sent before any provider call. Do not
// repeat timeouts, disconnected requests or any other generation failure.
export async function withPosterOriginals<T>(task:string|undefined,images:string[],
  send:(urls:string[])=>Promise<T>,signal?:AbortSignal,
  load=localPosterImage,upload=(blob:Blob)=>savePosterFile(blob)) {
  try { return await send(images); }
  catch (error) {
    const failure=error as {status?:number;code?:string};
    if (failure.status!==400 || failure.code!=='POSTER_REFERENCE_MISSING' ||
        !task || !images.length || signal?.aborted) throw error;
    const restored:string[]=[];
    for (const url of images) {
      if (signal?.aborted) throw error;
      const original=await load(task,url);
      restored.push(original ? (await upload(original)).imageUrl : url);
    }
    if (signal?.aborted || restored.every((url,i)=>url===images[i])) throw error;
    return send(restored);
  }
}

async function decodePoster(url:string,task?:string) {
  const image=new Image();
  image.src=url;
  try { await image.decode(); }
  catch (error) {
    const blob=await localPosterImage(task,url);
    if (!blob) throw error;
    const src=URL.createObjectURL(blob);
    try { image.src=src; await image.decode(); }
    finally { URL.revokeObjectURL(src); }
  }
  return image;
}

export async function askPosterAssistant(message:string, history:PosterHistory, images:string[], selectedCount:number, taskContext?:string,task?:string) {
  const submit = (refs:string[]) => api<PosterDecision|PosterLookup>('portrait/chat',{message,history,images:refs,selectedCount,taskContext});
  let turn:PosterDecision|PosterLookup;
  try {
    turn = await withPosterOriginals(task,images,submit);
  } catch (error) {
    // Only this local preflight rejection is safe to resubmit. Keep original URLs for rendering.
    const failure = error as {status?:number; code?:string};
    if (failure?.status !== 413 || failure.code !== 'CHAT_PREVIEWS_REQUIRED' || images.length < 2 ||
        !images.every(url => /^\/api\/posters\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(url))) throw error;
    const previews:string[] = [];
    const maxChars = Math.floor(10 * 1024 * 1024 / images.length / 3) * 4;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建对话预览，请减少本轮图片。');
    // Decode one original at a time, in the same order used by referenceIndices.
    for (const url of images) {
      const image = await decodePoster(url,task).catch(() => { throw new Error('无法读取对话图片，请重新选择。'); });
      const {naturalWidth:w, naturalHeight:h} = image;
      let scale = Math.min(1, 1536 / Math.max(w,h));
      let preview:string;
      do {
        canvas.width = Math.ceil(w * scale);
        canvas.height = Math.ceil(h * scale);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        preview = canvas.toDataURL('image/jpeg', 0.88);
        scale *= 0.75;
      } while (preview.length > maxChars && Math.max(canvas.width,canvas.height) > 256);
      if (!preview.startsWith('data:image/jpeg;base64,') || preview.length > maxChars) {
        throw new Error('无法生成对话预览，请减少本轮图片。');
      }
      previews.push(preview);
    }
    turn = await submit(previews);
  }
  if (turn.action === 'lookup') {
    if (taskContext && Array.isArray(turn.calls)) return turn;
    throw new Error('无效的素材查询请求。');
  }
  if (turn.action === 'chat' && typeof turn.reply === 'string' && turn.reply.trim()) return turn;
  if (!['generate','edit','regenerate'].includes(turn.action) || !Number.isInteger(turn.count) ||
      turn.count < 1 || turn.count > 6 || !turn.prompt?.trim() || !Array.isArray(turn.referenceIndices) ||
      turn.referenceIndices.some(i=>!Number.isInteger(i) || i < 1 || i > images.length) ||
      (turn.action !== 'generate' && !turn.referenceIndices.length)) {
    throw new Error('未能确认本轮操作，没有提交生图请求。');
  }
  return turn;
}
export async function unlockHostedPoster(accessCode:string) {
  return api<PosterConfig>('portrait/access',{accessCode},AbortSignal.timeout(10_000));
}

export async function configurePoster(apiKey:string|null) {
  if (isHostedPosterPage()) throw new Error('线上海报模型由服务端配置。');
  const status = await readPosterConfig();
  if (status.hosted) throw new Error('线上海报模型由服务端配置。');
  if (status.localOnly) throw new Error('当前仅可查看本地内容，无法连接百炼。无需重新填写密钥。');
  if (status.chatModel !== POSTER_CHAT_MODEL) throw new Error('请重启本机 CMS 服务后刷新页面。');
  return api<PosterConfig>('portrait/config',apiKey === null ? {clear:true} : {apiKey});
}
export async function savePosterFile(file:Blob,task?:string,signal?:AbortSignal) {
  const result=await api<Rendered>('posters/upload',file,signal ?? AbortSignal.timeout(60_000));
  signal?.throwIfAborted();
  // An optional local backup must never stall the file picker or the conversation.
  if (task) void keepPosterImage(task,result.imageUrl,file);
  return result;
}

export function cleanImageName(value:string) {
  const name = value.replace(/\.(?:png|jpe?g|webp)$/i,'').replace(/[\u0000-\u001f<>\\/:"|?*]/g,'')
    .replace(/\s+/g,' ').trim().replace(/^[.「“《]+|[.」”》。]+$/g,'');
  if (/^(?:图片|图像|海报|未命名|image|poster)\s*\d*$/i.test(name)) return '';
  return Array.from(name).slice(0,32).join('');
}

export function posterTitle(prompt:string, fallback='海报') {
  const fixed = prompt.match(/(?:标题|主题|主文案)(?:为|是|写|用|叫)?[：:\s]*[「“"《]?([^」”"》，。；\n]{1,24})/);
  const quoted = prompt.match(/[「“"《]([^」”"》\n]{1,24})[」”"》]/);
  const subject = prompt.replace(/^(?:请|帮我|给我|直接|再|生成|制作|画|设计|一幅|[一二两三四五六\d]+张|\s)+/,'')
    .split(/[，,。；\n]/)[0].replace(/(?:的)?图片$/,'');
  return cleanImageName(fixed?.[1] || quoted?.[1] || subject) || fallback;
}

export function posterTaskTitle(text:string, turn?:PosterDecision, product?:string) {
  const subject = cleanImageName(turn?.taskTitle ?? '') || cleanImageName(turn?.titles?.[0] ?? '') ||
    posterTitle(text, '图片创作');
  return product && !subject.includes(product) ? `${product}·${subject}` : subject;
}

export async function makePosterRequest(product:ImageStudioProduct, snapshot:ImageStudioTurnSnapshot, products:ImageStudioProduct[]):Promise<PosterRequest> {
  const source = products.find(p=>p.id===product.sourceProductId);
  // Regenerate uses the same inputs with the new choice. Retry reuses the stored request in App.
  const model = snapshot.posterModel ?? DEFAULT_MODEL;
  if (product.originKind === 'regenerate' && source?.liveRequest) return {...source.liveRequest, model};
  if (product.mockOperation?.kind === 'expand') {
    if (source?.status !== 'ready' || !source.imageUrl) throw new Error('原图不可用，请重新选择。');
    const { scale, x, y } = product.mockOperation;
    const { naturalWidth: width, naturalHeight: height } = product;
    if (!width || !height || ![scale, x, y].every(Number.isFinite) ||
        scale < 1 || scale > 2 || x < 0 || x > 1 || y < 0 || y > 1) {
      throw new Error('扩图尺寸或原图位置无效，请重新调整。');
    }

    // Work in the final, provider-normalized pixel grid, even when it has been downscaled.
    const original = await decodePoster(source.imageUrl,snapshot.taskId)
      .catch(() => { throw new Error('扩图原图无法打开，请重新选择。'); });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建扩图画布。');
    const w = Math.round(width / scale), h = Math.round(height / scale);
    const left = Math.round((width - w) * x), top = Math.round((height - h) * y);
    ctx.fillStyle = '#eeeeee';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(original, left, top, w, h);

    const encode = (type: string) => new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('无法导出扩图底图。')), type, 0.97)
    );
    const png = await encode('image/png');
    const base = await savePosterFile(png.size > 10 * 1024 * 1024 ? await encode('image/jpeg') : png,snapshot.taskId);
    const prompt = [
      '请对这张底图做无缝扩图，保持整幅画布的大小和比例。',
      `以画布左上角为原点，原图区域左边距 ${left} 像素、上边距 ${top} 像素，宽 ${w} 像素、高 ${h} 像素。`,
      '保持原图区域的位置、大小、主体、文字、颜色和全部细节不动，只填充区域外的浅灰色空白。',
      '顺着原图边缘自然延展场景，衔接原有透视、光影与纹理，不留灰边或接缝，不重复主体，不添加文字、标志、边框或水印。',
    ].join('\n');
    return { model, prompt, width, height, images: [base.imageUrl] };
  }
  const attachments = (snapshot.roundInputs || []).filter(a=>a.kind!=='brand-element' && !a.document && !a.text);
  if (attachments.some(a=>!a.previewUrl)) throw new Error('目前仅支持图片参考，请把文档中的文字粘贴到输入框。');
  const edit = product.originKind==='edit';
  const ids = edit && product.sourceProductId ? [product.sourceProductId] : [];
  const images = snapshot.referenceUrls ? [...snapshot.referenceUrls] : ids.map(id=>{
    const reference = products.find(p=>p.id===id);
    if (reference?.status!=='ready' || !reference.imageUrl) throw new Error('原图不可用，请重新选择。');
    return reference.imageUrl;
  });
  if (!snapshot.referenceUrls) for (const a of attachments) if (a.previewUrl && !images.includes(a.previewUrl)) images.push(a.previewUrl);
  const poster = product.layout === 'poster';
  const parts = [
    edit ? '以第一张图为原图，按用户要求修改，保留未提及的构图、文字和其他细节。'
      : poster ? '请设计一张完整海报，画面铺满，层次清晰，不展示样机或外框。'
      : '请按照描述生成一张独立完整的图片，忠实表现主体和环境。',
    product.prompt,
    product.allowText
      ? (poster ? '按要求排版文字并留足安全边距。' : '') + '只呈现指定的文字，不添加其他文案。'
      : edit ? '不要自行添加文字、水印或标志。' : '画面中不要出现文字、字母、数字、标语、水印或标志。',
  ];
  if (poster) parts.push('勿擅自增添品牌、临床数据、疗效主张、网址、日期或二维码。');
  if (product.batch) {
    const { index, total } = product.batch;
    parts.push(`本次只输出这组 ${total} 张中的第 ${index} 张。按对应要求绘制一张独立完整的画面，不拼图，不标注序号。若未指定各张的区别，请在同一主题下变化构图。`);
  }
  if (product.useBrandColors && product.brandPalette?.length) {
    parts.push('本轮明确指定的配色优先，未指定的主辅色遵循以下色卡，色号本身不要印在画面上。' + product.brandPalette.join('、'));
  }
  if (edit && snapshot.brushBounds && snapshot.brushProductId===source?.id) {
    const {x,y,width,height}=snapshot.brushBounds;
    parts.push('以左上角为原点，请优先编辑选区，左、上、宽、高依次为' +
      [x,y,width,height].map(v=>Math.round(v*100)+'%').join('、') + '。');
  }
  if (product.brandElements?.length) {
    const bounds = product.brandElementPlacement || {x:.68,y:.035,width:.285,height:.22};
    parts.push('品牌元素由系统另行添加，请勿自行绘制标志。请留出区域，左、上、宽、高依次为' +
      [bounds.x,bounds.y,bounds.width,bounds.height].map(v=>Math.round(v*100)+'%').join('、') + '。');
  }
  return {model,prompt:parts.join('\n'),images,width:product.naturalWidth||768,height:product.naturalHeight||1024};
}

// Both tools use the same isolated poster service. An edit must have a usable
// base in slot one. Regeneration replays the original, already ordered inputs.
export async function generate_image(...args:Parameters<typeof renderPoster>) {
  const [product,request]=args;
  if (!request.prompt.trim() || product.originKind==='edit') throw new Error('缺少有效的新图要求。');
  return renderPoster(...args);
}

export async function edit_image(...args:Parameters<typeof renderPoster>) {
  const [product,request]=args;
  if (!request.images[0] || !request.prompt.trim() || product.originKind!=='edit')
    throw new Error('缺少有效底图或修改要求，请重新选择。');
  return renderPoster(...args);
}

export async function renderPoster(
  product:ImageStudioProduct, request:PosterRequest, signal:AbortSignal, onImageSaved?: () => void, task?:string
) {
  const result = await withPosterOriginals(task,request.images,
    images=>api<Rendered>('portrait',{...request,images},signal),signal);
  if (!/^\/api\/posters\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(result.imageUrl)) throw new Error('未取得有效的本地图片。');
  onImageSaved?.();
  const img = await decodePoster(result.imageUrl).catch(()=>{throw new Error('图片已生成，但暂时无法加载，请检查连接。');});
  const width = img.naturalWidth, height = img.naturalHeight;
  const output:ImageStudioProduct = {
    ...product, liveRequest:request, status:'ready', imageUrl:result.imageUrl, svgMarkup:undefined,
    editable:false,naturalWidth:width,naturalHeight:height,...displaySizeForNatural(width,height)
  };
  if (product.brandElements?.length) {
    // Keep original brand art out of the model request and place it locally.
    const withBrand = await applyPosterMockBrandAppearance({...output,useBrandColors:false,brandPalette:undefined,mockOperation:undefined});
    if (withBrand !== output.imageUrl) {
      const blob = await (await fetch(withBrand)).blob();
      output.imageUrl = (await savePosterFile(blob,task)).imageUrl;
    } else output.brandWarning = true;
  }
  if (task && output.imageUrl===result.imageUrl) {
    try {
      const copy=await fetch(output.imageUrl,{signal:AbortSignal.timeout(8000)});
      if (copy.ok) await keepPosterImage(task,output.imageUrl,await copy.blob());
    } catch { /* A backup failure must not turn a completed job into a retry. */ }
  }
  return output;
}
