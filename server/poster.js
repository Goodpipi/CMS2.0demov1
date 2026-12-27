import 'dotenv/config';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { POSTER_CHAT_MODEL } from './lib/posterChat.js';
import { createPosterAccess } from './lib/posterAccess.js';
import { LEGACY_MODEL } from '../shared/posterModels.js';
import { createPosterProvider, inspectImage } from './lib/posterProvider.js';

const localPath = fileURLToPath(new URL('../poster-images/',import.meta.url));
const storedImage = /^\/api\/posters\/[a-f0-9-]{36}\.(png|jpg|webp)$/;
const extensions = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const fail = (status,message) => {throw Object.assign(new Error(message), {status});};
const handle = fn => (req,res,next) => Promise.resolve().then(()=>fn(req,res)).catch(next);

export function createPosterApp({env=process.env, provider=createPosterProvider({env}), directory=localPath, now=Date.now}={}) {
  const access = createPosterAccess(env, now);
  const publicImages = access?.publicAccess ? new Map() : null;
  const imageDirectory = publicImages ? path.join(directory,'public-preview') : directory;
  let publicBytes = 0;
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const host = req.get('host') || '';
    const loopback = ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const trustedHost = access
      ? access.origin?.host === host.toLowerCase()
      : loopback && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host);
    if (!trustedHost) return res.sendStatus(403);
    res.set({'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Cross-Origin-Resource-Policy':'same-origin'});
    next();
  });
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','private, no-store');
    const origin = req.get('origin');
    const write = req.method !== 'GET' && req.method !== 'HEAD';
    const expectedOrigin = access ? access.origin?.origin : 'http://' + req.get('host');
    if ((write && (req.get('x-cms-local') !== '1' || (access && origin !== expectedOrigin))) ||
        (origin && origin !== expectedOrigin)) {
      return res.status(403).json({ok:false,error:'请从当前站点的海报页面发送请求。'});
    }
    next();
  });
  function canReadImage(req, name) {
    if (!publicImages) return true;
    const image = publicImages.get(name);
    return Boolean(image?.ready && image.owner === req.posterBrowser?.id && image.expiresAt > now());
  }

  async function reservePublicImage(name, browser, size) {
    for (const [file, image] of publicImages) {
      if (!image.ready || image.removing || image.expiresAt > now()) continue;
      image.removing = true;
      try {
        await unlink(path.join(imageDirectory,file));
      } catch (error) {
        if (error.code !== 'ENOENT') {
          image.removing = false;
          continue;
        }
      }
      publicImages.delete(file);
      publicBytes -= image.size;
    }
    if (publicImages.size >= 256 || publicBytes + size > 128 * 1024 * 1024) {
      fail(507,'线上预览的图片存储已满，请稍后再试。');
    }
    const image = {owner:browser.id,expiresAt:browser.expiresAt,size,ready:false};
    publicImages.set(name,image);
    publicBytes += size;
    return image;
  }

  const save = async (req, {bytes,mime,width,height}) => {
    const ext = extensions[mime];
    if (!ext) fail(400,'请使用 PNG、JPG 或 WebP 图片。');
    const name = randomUUID() + '.' + ext;
    const publicImage = publicImages
      ? await reservePublicImage(name,req.posterBrowser,bytes.length)
      : null;
    try {
      await mkdir(imageDirectory,{recursive:true});
      await writeFile(path.join(imageDirectory,name),bytes,{flag:'wx'});
      if (publicImage) publicImage.ready = true;
    } catch {
      if (publicImage) {
        publicImages.delete(name);
        publicBytes -= publicImage.size;
      }
      fail(507,'图片保存失败，请检查本机磁盘空间和写入权限。');
    }
    return {ok:true,imageUrl:'/api/posters/' + name,width,height};
  };
  const references = async (req, items = [], forChat = false) => {
    if (!Array.isArray(items) || items.length > 10) fail(400,'每次最多使用 10 张参考图。');
    let total = 0;
    const images = [];
    for (const url of items) {
      if (typeof url !== 'string') fail(400,'参考图无效，请重新上传。');
      if (/^data:image\/(jpeg|png|webp);base64,/.test(url)) {
        images.push(url);
        total += Buffer.byteLength(url.slice(url.indexOf(',')+1),'base64');
      } else {
        if (!storedImage.test(url)) fail(400,'只接受已存到本机的参考图。');
        const name = path.basename(url);
        const unavailable = () => { throw Object.assign(new Error('原图暂时无法读取，请重新上传。'),
          { status:400, code:'POSTER_REFERENCE_MISSING' }); };
        if (!canReadImage(req,name)) unavailable();
        const bytes = await readFile(path.join(imageDirectory,name)).catch(unavailable);
        total += bytes.length;
        images.push('data:' + inspectImage(bytes).mime + ';base64,' + bytes.toString('base64'));
      }
      if (total > 10*1024*1024) {
        if (forChat && items.length > 1) return null;
        fail(400,'本轮参考图合计超过 10 MB，请精简后再试。');
      }
    }
    return images;
  };
  const hostedEnabled = () => access.enabled && provider.status().configured;
  const status = (req, unlocked = false) => {
    const poster = {ok:true,app:'cms-poster',chatModel:POSTER_CHAT_MODEL,...provider.status()};
    if (!access) return poster;
    const enabled = access.enabled && poster.configured;
    if (access.publicAccess) {
      return {...poster,hosted:true,publicAccess:true,configured:enabled,accessRequired:false,localOnly:!enabled};
    }
    const signedIn = enabled && (unlocked || access.authorized(req));
    return {...poster,hosted:true,configured:signedIn,accessRequired:enabled && !signedIn,localOnly:!enabled};
  };
  app.get(['/api/health','/api/portrait'],(req,res)=>{
    if (access?.publicAccess && hostedEnabled()) access.browserSession(req,res);
    res.json(status(req));
  });
  if (access) {
    app.post('/api/portrait/access',express.json({limit:'2kb'}),(req,res)=>{
      if (access.publicAccess) return res.status(404).json({ok:false,error:'此海报预览可直接使用。'});
      if (!hostedEnabled()) {
        return res.status(503).json({ok:false,error:'线上海报服务暂未配置。'});
      }
      const result = access.unlock(req.body?.accessCode, res);
      if (result !== 200) return res.status(result).json({
        ok:false,code:'POSTER_ACCESS_REQUIRED',
        error:result === 429 ? '尝试次数过多，请稍后重试。' : '海报访问码不正确。',
      });
      res.json(status(req, true));
    });
    app.post('/api/portrait/config',(_req,res)=>res.status(403).json({ok:false,error:'线上模型凭据由服务端管理。'}));
    app.use('/api',(req,res,next)=>{
      if (!hostedEnabled()) {
        return res.status(503).json({ok:false,error:'线上海报服务暂未配置。'});
      }
      if (access.publicAccess) {
        const write = req.method !== 'GET' && req.method !== 'HEAD';
        req.posterBrowser = access.browserSession(req,write ? res : undefined);
        return next();
      }
      if (!access.authorized(req)) return res.status(401).json({
        ok:false,code:'POSTER_ACCESS_REQUIRED',error:'请先输入海报访问码。',
      });
      next();
    });
  }
  app.post('/api/portrait/config',express.json({limit:'2kb'}),(req,res)=>{
    const status = req.body.clear === true ? provider.clear() : provider.configure({apiKey:req.body.apiKey});
    res.json({ok:true,chatModel:POSTER_CHAT_MODEL,...status});
  });
  app.post('/api/posters/upload',express.raw({limit:'10mb',type:['image/png','image/jpeg','image/webp']}),handle(async(req,res)=>{
    if (!Buffer.isBuffer(req.body)) fail(400,'仅支持 JPG、PNG 或 WebP 图片。');
    if (access && !access.allowUpload()) fail(429,'上传过于频繁，请稍后再试。');
    res.json(await save(req,{bytes:req.body,...inspectImage(req.body)}));
  }));
  app.get('/api/posters/:file',(req,res)=>{
    if (!storedImage.test(req.path) || !canReadImage(req,req.params.file)) return res.sendStatus(404);
    res.sendFile(req.params.file,{root:imageDirectory,dotfiles:'deny',cacheControl:false},err=>{
      if (err && !res.headersSent) res.sendStatus(404);
    });
  });
  app.post('/api/portrait/chat',express.json({limit:'16mb'}),handle(async(req,res)=>{
    if (!provider.status().configured) fail(503,'请先在「连接模型」中填写北京地域的百炼 API Key。');
    const controller = new AbortController();
    res.on('close',()=>{ if (!res.writableEnded) controller.abort(); });
    const {message, history, selectedCount} = req.body;
    const images = await references(req,req.body.images, true);
    // Local preflight only. No billable call has been made when requesting smaller previews.
    if (!images) return res.status(413).json({ok:false,code:'CHAT_PREVIEWS_REQUIRED',error:'多张图片合计超过 10 MB，请使用预览图。'});
    if (access && !access.allowChat()) fail(429,'海报对话请求过于频繁，请稍后再试。');
    const decision = await provider.chat({message, history, images, selectedCount, ...(req.body.taskContext ? {taskContext:req.body.taskContext} : {}), signal:controller.signal});
    res.json({ok:true, model:POSTER_CHAT_MODEL, ...decision});
  }));
  // Serialize jobs across browsers as well as across tabs. Waiting requests
  // hold no provider slot and are dropped if the caller disconnects.
  let busy = false;
  const pending = [];
  function acquire(signal) {
    if (!busy) { busy = true; return Promise.resolve(); }
    if (pending.length >= 5) fail(429,'当前等待出图的人较多，请稍后重试。');
    return new Promise((resolve,reject)=>{
      const cancel = () => {
        const index = pending.indexOf(start);
        if (index >= 0) pending.splice(index,1);
        reject(Object.assign(new Error('已取消等待。'),{status:499}));
      };
      const start = () => {
        signal.removeEventListener('abort',cancel);
        resolve();
      };
      pending.push(start);
      signal.addEventListener('abort', cancel, { once:true });
    });
  }
  app.post('/api/portrait',express.json({limit:'16mb'}),handle(async(req,res)=>{
    if (!provider.status().configured) fail(503,'请先在「连接模型」中填写阿里云百炼北京地域的 API Key。');
    const controller = new AbortController();
    res.on('close',()=>{ if (!res.writableEnded) controller.abort(); });
    await acquire(controller.signal);
    try {
      if (controller.signal.aborted || res.destroyed) return;
      // Older clients have no model picker. Keep their original Turbo price.
      const {width,height,prompt,model = LEGACY_MODEL} = req.body;
      const images = await references(req,req.body.images);
      if (controller.signal.aborted) return;
      if (access && !access.allowGeneration()) fail(429,'出图请求已达线上限额，请稍后再试。');
      const result = await provider.generate({model,prompt,width,height,images,signal:controller.signal});
      const stored = await save(req,result);
      res.json({...stored,model:result.model});
    } finally {
      const next = pending.shift();
      if (next) next();
      else busy = false;
    }
  }));
  app.use('/api',(_req,res)=>res.status(404).json({ok:false,error:'未找到对应的海报接口。'}));
  app.use((err,_req,res,_next)=>{
    if (res.destroyed || res.headersSent) return;
    const publicError = !err.type && Number.isInteger(err.status) && err.status>=400 && err.status<600;
    const msg = err.type ? '上传内容过大或格式不正确。' : '本地生成服务异常，请稍后重试。';
    res.status(publicError ? err.status : err.type ? 400 : 500).json({ok:false,error:publicError ? err.message : msg,
      ...(publicError && err.code==='POSTER_REFERENCE_MISSING' ? {code:err.code} : {})});
  });
  return app;
}

// Keep the host application's /api/health, content routes and SPA untouched.
// Connect (Vite) and Express both preserve the original URL for these endpoints.
export function createPosterMiddleware() {
  const poster = createPosterApp();
  return (req, res, next) => {
    if (!/^\/api\/(?:portrait|posters)(?:[/?]|$)/.test(req.url)) return next();
    return poster(req, res, next);
  };
}
