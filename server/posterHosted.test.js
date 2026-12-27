import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = 'https://poster-preview.onrender.com';
const host = new URL(origin).host;
const secret = 'sk-hosted-test-placeholder-key';
const code = 'example-poster-access-code-only-for-tests';
const png = await readFile(new URL('../public/favicon.png', import.meta.url));

process.env.DOTENV_CONFIG_PATH = 'server/.unused-hosted-test-config';
const { createPosterApp } = await import('./poster.js');

async function setup(t, override = {}) {
  let timestamp = 0;
  const calls = [];
  const env = {
    RENDER: 'true',
    RENDER_EXTERNAL_URL: origin,
    POSTER_ACCESS_CODE: code,
    DASHSCOPE_API_KEY: secret,
    ...override,
  };
  const directory = await mkdtemp(join(tmpdir(), 'cms-hosted-poster-test-'));
  const provider = {
    status: () => ({configured:true,modelSelection:true,model:'qwen-image-3.0-pro'}),
    configure: () => assert.fail('Public clients cannot mutate the provider'),
    clear: () => assert.fail('Public clients cannot clear the provider'),
    chat: async () => {
      calls.push('chat');
      return {action:'chat',reply:'Use cool colors'};
    },
    generate: async () => {
      calls.push('generate');
      return {bytes:png,mime:'image/png',width:256,height:256,model:'qwen-image-3.0-pro'};
    },
  };

  const server = createPosterApp({provider,env,directory,now:()=>timestamp}).listen(0,'127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    const publicDirectory = join(directory,'public-preview');
    const publicFiles = await readdir(publicDirectory).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (publicFiles) {
      for (const file of publicFiles) await unlink(join(publicDirectory,file));
      await rmdir(publicDirectory);
    }
    for (const file of await readdir(directory)) await unlink(join(directory, file));
    await rmdir(directory);
  });
  await once(server,'listening');

  function call(path, {body,headers={},method=body===undefined?'GET':'POST'}={}) {
    const data = Buffer.isBuffer(body) ? body : body === undefined ? undefined : JSON.stringify(body);
    return new Promise((resolve,reject)=>{
      const req = request({
        hostname:'127.0.0.1',
        port:server.address().port,
        path,
        method,
        headers:{
          Host:host,
          Origin:origin,
          'X-CMS-Local':'1',
          ...(data === undefined ? {} : {
            'Content-Type':Buffer.isBuffer(data)?'image/png':'application/json',
            'Content-Length':Buffer.byteLength(data),
          }),
          ...headers,
        },
      },res=>{
        const chunks = [];
        res.on('data',chunk=>chunks.push(chunk));
        res.on('end',()=>{
          const raw = Buffer.concat(chunks);
          const json = res.headers['content-type']?.includes('application/json') ? JSON.parse(raw.toString()) : null;
          resolve({status:res.statusCode,headers:res.headers,raw,json});
        });
      });
      req.on('error',reject);
      req.end(data);
    });
  }
  return {call,calls,provider,advance:ms=>{timestamp+=ms;}};
}

const portrait = '/api/portrait';
const unlock = portrait + '/access';
const requestImage = {prompt:'设计读书会海报',width:768,height:1024};

test('Hosted poster requires a same-origin secure session for paid routes and images', async t => {
  const {call,calls,advance} = await setup(t);
  const initial = await call(portrait);
  assert.deepEqual(initial.json, {
    ok:true,app:'cms-poster',chatModel:'qwen3.7-plus',model:'qwen-image-3.0-pro',modelSelection:true,
    hosted:true,configured:false,accessRequired:true,localOnly:false,
  });
  assert.match(initial.headers['cache-control'], /private, no-store/);
  assert.equal((await call(portrait,{headers:{Host:'localhost'}})).status,403);
  assert.equal((await call(unlock,{body:{accessCode:code},headers:{Origin:'https://example.invalid'}})).status,403);
  assert.equal((await call(unlock,{body:{accessCode:code},headers:{Origin:''}})).status,403);
  assert.equal((await call(unlock,{body:{accessCode:code},headers:{'X-CMS-Local':''}})).status,403);
  for (const [path, options] of [
    [portrait,{body:requestImage}],
    [portrait + '/chat',{body:{message:'海报配色'}}],
    ['/api/posters/upload',{body:png}],
    ['/api/posters/17d7d840-82b9-485b-a954-724d06bc88d2.png',{}],
  ]) {
    const rejected = await call(path,options);
    assert.equal(rejected.status,401);
    assert.equal(rejected.json.code,'POSTER_ACCESS_REQUIRED');
  }
  assert.deepEqual(calls,[]);

  const authorized = await call(unlock,{body:{accessCode:code}});
  assert.equal(authorized.status,200);
  assert.equal(authorized.json.configured,true);
  assert.equal(authorized.json.accessRequired,false);
  const serialized = authorized.headers['set-cookie']?.[0] ?? '';
  assert.match(serialized,/^__Secure-cms-poster=[a-f0-9]{64};/);
  for (const attribute of [/HttpOnly/i,/Secure/i,/SameSite=Strict/i,/Path=\/api/i,/Max-Age=7200/i]) {
    assert.match(serialized,attribute);
  }
  assert.equal(authorized.raw.includes(secret),false);
  assert.equal(authorized.raw.includes(code),false);
  assert.equal(serialized.includes(secret),false);
  assert.equal(serialized.includes(code),false);
  const headers = {Cookie:serialized.split(';')[0]};
  assert.equal((await call(portrait,{headers})).json.configured,true);
  assert.equal((await call(portrait + '/config',{body:{apiKey:'ignored'},headers})).status,403);
  assert.equal((await call(portrait + '/chat',{body:{message:'海报配色'},headers})).status,200);

  const uploaded = await call('/api/posters/upload',{body:png,headers});
  assert.equal(uploaded.status,200);
  assert.match(uploaded.json.imageUrl,/^\/api\/posters\/[a-f0-9-]{36}\.png$/);
  assert.equal((await call(uploaded.json.imageUrl)).status,401);
  assert.equal((await call(uploaded.json.imageUrl,{headers:{...headers,Origin:'https://evil.invalid'}})).status,403);
  assert.deepEqual((await call(uploaded.json.imageUrl,{headers})).raw,png);

  for (let index=0;index<5;index++) {
    const result = await call(portrait,{body:requestImage,headers});
    assert.equal(result.status,200);
    assert.match(result.json.imageUrl,/^\/api\/posters\/[a-f0-9-]{36}\.png$/);
  }
  assert.equal((await call(portrait,{body:requestImage,headers})).status,429);
  assert.deepEqual(calls,['chat',...Array(5).fill('generate')]);

  advance(2 * 60 * 60 * 1000);
  assert.equal((await call(portrait,{headers})).json.accessRequired,true);
  assert.equal((await call(uploaded.json.imageUrl,{headers})).status,401);
});

test('Hosted poster fails closed with incomplete settings and throttles unlock attempts', async t => {
  const missing = await setup(t,{POSTER_ACCESS_CODE:'too-short'});
  const disabled = await missing.call(portrait);
  assert.equal(disabled.json.hosted,true);
  assert.equal(disabled.json.localOnly,true);
  assert.equal(disabled.json.accessRequired,false);
  assert.equal((await missing.call(unlock,{body:{accessCode:code}})).status,503);
  assert.equal((await missing.call(portrait,{body:requestImage})).status,503);
  assert.deepEqual(missing.calls,[]);

  const limited = await setup(t,{POSTER_PUBLIC_ORIGIN:origin,RENDER_EXTERNAL_URL:'https://ignored.invalid'});
  for (let index=0;index<8;index++) {
    const response = await limited.call(unlock,{body:{accessCode:'wrong'}});
    assert.equal(response.status,401);
    assert.equal(response.headers['set-cookie'],undefined);
  }
  assert.equal((await limited.call(unlock,{body:{accessCode:'wrong'}})).status,429);
  limited.advance(60_000);
  assert.equal((await limited.call(unlock,{body:{accessCode:code}})).status,200);
});

test('Public preview bootstraps an anonymous browser and isolates its temporary files', async t => {
  const {call,calls,advance} = await setup(t,{POSTER_PUBLIC_ACCESS:'1',POSTER_ACCESS_CODE:''});
  const response = await call(portrait);
  assert.deepEqual(response.json, {
    ok:true,app:'cms-poster',chatModel:'qwen3.7-plus',model:'qwen-image-3.0-pro',modelSelection:true,
    hosted:true,publicAccess:true,configured:true,accessRequired:false,localOnly:false,
  });
  assert.equal(response.raw.includes(secret),false);
  assert.equal(response.raw.includes(code),false);
  const serialized = response.headers['set-cookie']?.[0] ?? '';
  assert.match(serialized,/^__Secure-cms-poster-browser=[a-f0-9]{40}\.\d+\.[a-f0-9]{64};/);
  for (const attribute of [/HttpOnly/i,/Secure/i,/SameSite=Strict/i,/Path=\/api/i,/Max-Age=7200/i]) {
    assert.match(serialized,attribute);
  }
  const headers = {Cookie:serialized.split(';')[0]};
  const second = await call(portrait);
  const otherBrowser = {Cookie:second.headers['set-cookie'][0].split(';')[0]};
  assert.notEqual(otherBrowser.Cookie,headers.Cookie);
  assert.equal((await call(portrait,{headers})).headers['set-cookie'],undefined);
  assert.equal((await call(portrait,{headers:{Host:'localhost'}})).status,403);
  assert.equal((await call(portrait,{body:requestImage,headers:{Origin:'https://evil.invalid'}})).status,403);
  assert.equal((await call(portrait,{body:requestImage,headers:{Origin:''}})).status,403);
  assert.equal((await call(portrait,{body:requestImage,headers:{'X-CMS-Local':''}})).status,403);
  assert.equal((await call(unlock,{body:{accessCode:code}})).status,404);
  assert.equal((await call(portrait + '/config',{body:{apiKey:'ignored'}})).status,403);

  const uploaded = await call('/api/posters/upload',{body:png,headers});
  assert.equal(uploaded.status,200);
  const image = uploaded.json.imageUrl;
  assert.deepEqual((await call(image,{headers})).raw,png);
  assert.equal((await call(image)).status,404);
  assert.equal((await call(image,{headers:otherBrowser})).status,404);
  const last = headers.Cookie.at(-1);
  const forgedBrowser = {Cookie:headers.Cookie.slice(0,-1) + (last === 'a' ? 'b' : 'a')};
  assert.equal((await call(image,{headers:forgedBrowser})).status,404);
  assert.equal((await call(portrait,{body:{...requestImage,images:[image]},headers:otherBrowser})).status,400);
  assert.equal((await call(portrait + '/chat',{body:{message:'用这张图',images:[image]},headers:otherBrowser})).status,400);
  assert.deepEqual(calls,[]);

  const generated = await call(portrait,{body:{...requestImage,images:[image]},headers});
  assert.equal(generated.status,200);
  assert.deepEqual((await call(generated.json.imageUrl,{headers})).raw,png);
  assert.equal((await call(generated.json.imageUrl,{headers:otherBrowser})).status,404);
  assert.equal((await call(portrait + '/chat',{body:{message:'用这张图',images:[image]},headers})).status,200);

  const anonymousWrite = await call(portrait,{body:requestImage});
  assert.equal(anonymousWrite.status,200);
  const thirdBrowser = {Cookie:anonymousWrite.headers['set-cookie'][0].split(';')[0]};
  assert.deepEqual((await call(anonymousWrite.json.imageUrl,{headers:thirdBrowser})).raw,png);
  for (let index=0;index<3;index++) {
    assert.equal((await call(portrait,{body:requestImage,headers:otherBrowser})).status,200);
  }
  assert.equal((await call(portrait,{body:requestImage,headers})).status,429);
  assert.deepEqual(calls,['generate','chat',...Array(4).fill('generate')]);

  advance(2 * 60 * 60 * 1000);
  assert.equal((await call(image,{headers})).status,404);
  assert.ok((await call(portrait,{headers})).headers['set-cookie']);
});

test('Public preview fails closed when the server provider key is missing', async t => {
  const {call,calls} = await setup(t,{POSTER_PUBLIC_ACCESS:'1',DASHSCOPE_API_KEY:''});
  const status = await call(portrait);
  assert.equal(status.json.hosted,true);
  assert.equal(status.json.publicAccess,true);
  assert.equal(status.json.configured,false);
  assert.equal(status.json.accessRequired,false);
  assert.equal(status.headers['set-cookie'],undefined);
  assert.equal((await call(portrait,{body:requestImage})).status,503);
  assert.deepEqual(calls,[]);
});

test('Hosted preview serializes simultaneous visitors and rejects missing references before billing',async t=>{
  const {call,calls,provider}=await setup(t,{POSTER_PUBLIC_ACCESS:'1'});
  const old='/api/posters/17d7d840-82b9-485b-a954-724d06bc88d2.png';
  for (const route of [portrait,portrait+'/chat']) {
    const res=await call(route,{body:{...requestImage,message:'改日期',images:[old]}});
    assert.equal(res.status,400);
    assert.equal(res.json.code,'POSTER_REFERENCE_MISSING');
  }
  assert.deepEqual(calls,[]);
  let running=0,peak=0;
  const generate=provider.generate;
  provider.generate=async input=>{
    peak=Math.max(peak,++running);
    await new Promise(resolve=>setTimeout(resolve,25));
    running--;
    return generate(input);
  };
  const pair=await Promise.all([call(portrait,{body:requestImage}),call(portrait,{body:requestImage})]);
  assert.deepEqual(pair.map(x=>x.status),[200,200]);
  assert.equal(peak,1);
  assert.deepEqual(calls,['generate','generate']);
});
