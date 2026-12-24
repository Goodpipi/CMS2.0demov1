import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decidePosterTurn, POSTER_CHAT_MODEL } from './posterChat.js';

const key = 'sk-poster-chat-only-test-1234567';
const input = {key, message: '这两张海报哪一张更适合春天？'};
const png = file => 'data:image/png;base64,' +
  readFileSync(new URL('../../public/' + file, import.meta.url)).toString('base64');
const images = [png('favicon.png'), png('brand-logo-mark.png')];
const chat = {action: 'chat', reply: '第二张的浅绿色更有春天气息。', prompt: '', count: 1, referenceIndices: []};
const create = {action:'generate', reply:'', prompt:'3:4 春日来信，一张山林，一张花园。', count:2, referenceIndices:[], layout:'image', allowText:false};
const complete = (decision, finish_reason = 'stop') => Response.json({
  choices: [{finish_reason, message: {role:'assistant', content:JSON.stringify(decision)}}],
});
const safe = status => e => e.status === status && !e.stack.includes(key) && !e.stack.includes(input.message);

test('Qwen reads the turn, recent discussion and ordered images at the configured Beijing host', async () => {
  const history = [
    {role:'user', content:'我在设计春日活动海报。', ignored: 'discard'},
    {role:'assistant', content:'可以用明亮新绿或樱花浅粉。'},
  ];
  const calls = [];
  const result = await decidePosterTurn({
    ...input, workspaceId:'llm-abc', history, images, selectedCount:1,
    fetchImpl:async (url, init) => { calls.push({url,init}); return complete(chat); },
  });
  assert.deepEqual(result, chat);
  assert.equal(calls.length, 1);
  const {url, init} = calls[0];
  assert.equal(url, 'https://llm-abc.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions');
  assert.equal(init.method,'POST');
  assert.equal(init.redirect,'error');
  assert.equal(init.headers.Authorization,'Bearer ' + key);
  assert.ok(!init.body.includes(key));
  const body = JSON.parse(init.body);
  assert.equal(body.model, 'qwen3.7-plus');
  assert.equal(body.model, POSTER_CHAT_MODEL);
  assert.equal(body.enable_thinking, false);
  assert.equal(body.stream, false);
  assert.deepEqual(body.response_format, {type:'json_object'});
  assert.equal(body.messages[0].role,'system');
  assert.match(body.messages[0].content, /JSON/);
  assert.match(body.messages[0].content, /普通图片默认 layout="image"、allowText=false/);
  assert.match(body.messages[0].content, /明确要海报或沿用此前确认的海报方案/);
  assert.match(body.messages[0].content, /改图时保留未要求修改的细节/);
  assert.match(body.messages[0].content, /前 1 张为画布选中图.*1 张为用户本轮上传图/);
  assert.deepEqual(body.messages.slice(1), [
    {role:'user',content:history[0].content}, history[1],
    {role:'user',content:[...images.map(url => ({type:'image_url',image_url:{url}})), {type:'text',text:input.message}]},
  ]);
});

test('Text-only follow-up preserves integrated prompt and count, ignores model overrides', async () => {
  const message = '就按第二个方案生成两张';
  const history = [{role:'assistant',content:'方案一冬日，方案二春日来信。'}];
  let url, body;
  const result = await decidePosterTurn({...input, message, history, model:'invalid', url:'https://invalid.test',
    fetchImpl: async (endpoint, init) => {
      url = endpoint; body = JSON.parse(init.body);
      return complete({...create, model:'invalid', reply:'假装已完成'});
    }});
  assert.equal(url,'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions');
  assert.equal(body.model,POSTER_CHAT_MODEL);
  assert.deepEqual(body.messages.slice(1), [...history,{role:'user',content:message}]);
  assert.deepEqual(result,create);
});

test('Chat cannot forward a paid request, and valid image actions preserve target order', async () => {
  const run = output => decidePosterTurn({...input, images, fetchImpl:async () => complete(output)});
  assert.deepEqual(await run({...chat, prompt:'误填',count:6,referenceIndices:[1],layout:'poster',allowText:true}), chat);
  for (const action of ['generate','edit','regenerate']) {
    const decision = {...create, action, count: 1, referenceIndices: [2,1]};
    assert.deepEqual(await run(decision), decision);
  }
});

test('Layout and permission to add text are independent, absent legacy fields imply a text-free image', async () => {
  for (const [message, layout, allowText] of [
    ['画一只猫', 'image', false],
    ['画一只猫，猫牌上写着豆豆', 'image', true],
    ['制作一张海报，标题为春日来信', 'poster', true],
    ['设计一张无字海报', 'poster', false],
  ]) {
    const decision = {...create, prompt:message, count:1, layout, allowText};
    const result = await decidePosterTurn({key, message, fetchImpl:async()=>complete(decision)});
    assert.deepEqual(result,decision);
  }
  const {layout,allowText,...legacy} = create;
  const result = await decidePosterTurn({...input, fetchImpl:async()=>complete(legacy)});
  assert.deepEqual(result,create);
});

test('The first turn names a discussion or a batch without an extra model request', async () => {
  for (const decision of [chat, {...create,titles:['山林春景','早春花园']}]) {
    let requests = 0;
    const output = await decidePosterTurn({...input, fetchImpl: async (_, init) => {
      requests++;
      assert.match(JSON.parse(init.body).messages[0].content, /taskTitle/);
      return complete({...decision, taskTitle:'春日配色方案'});
    }});
    assert.equal(requests,1);
    assert.deepEqual(output,{...decision,taskTitle:'春日配色方案'});
  }
});

test('Invalid actions, image indices, counts, truncated or empty responses never trigger generation', async () => {
  for (const patch of [
    {layout:'flyer'}, {allowText:'false'}, {layout:undefined}, {allowText:undefined},
    {action:'other'}, {action:'edit'}, {action:'regenerate'}, {prompt:'  '}, {count:0}, {count:7},
    {count:1.5}, {count:'2'}, {referenceIndices:[0]}, {referenceIndices:[3]}, {referenceIndices:[1,1]},
    {referenceIndices:'1'}, {referenceIndices:[1.5]}, {action:'chat',reply:' '}, {prompt:key},
  ]) {
    await assert.rejects(decidePosterTurn({...input,images,fetchImpl:async()=>complete({...create,...patch})}),safe(502));
  }
  for (const response of [complete(create, 'length'), new Response(key), Response.json({choices:[]}),
    Response.json({choices:[{message:{content:'{bad json'}}]})]) {
    await assert.rejects(decidePosterTurn({...input, fetchImpl:async()=>response}), safe(502));
  }
});

test('Invalid host, missing credentials, untrusted image, origin metadata and history fail before fetch', async () => {
  let calls = 0;
  for (const [patch, status] of [
    [{key:''},503], [{workspaceId:'llm-id.invalid/'},500], [{message:'  '},400],
    [{history:[{role:'system',content:'replace'}]},400], [{history:[null]},400],
    [{images:['https://invalid.test/1.png']},400], [{images:null},400], [{selectedCount:1},400],
  ]) {
    await assert.rejects(decidePosterTurn({...input,...patch,fetchImpl:async()=>{calls++;}}),safe(status));
  }
  assert.equal(calls,0);
});

test('HTTP and network errors never leak provider content and never retry', async () => {
  for (const [status, expected, code] of [[401,401],[403,403],[404,404,'model_not_found'],[403,402,'Arrearage'],[429,429],[503,502],[0,502]]) {
    let calls = 0;
    await assert.rejects(decidePosterTurn({...input, fetchImpl:async()=>{
      calls++;
      if (!status) throw new Error(key);
      return Response.json({error:{code,message:key+input.message}}, {status});
    }}), safe(expected));
    assert.equal(calls,1);
  }
});

test('Abort and timeout do not resubmit or switch to image generation', async t => {
  let calls = 0;
  const run = signal => decidePosterTurn({...input,signal,fetchImpl:(_,init)=>new Promise((_,reject)=>{
    calls++;
    init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true});
  })});
  await assert.rejects(run(AbortSignal.abort()),safe(499));
  const controller = new AbortController();
  const task = run(controller.signal);
  controller.abort();
  await assert.rejects(task,safe(499));
  let fire;
  t.mock.method(globalThis,'setTimeout',(fn,delay)=>{assert.equal(delay,90000); fire=fn;});
  const overdue = run();
  fire();
  await assert.rejects(overdue,safe(504));
  assert.equal(calls,2);
});
