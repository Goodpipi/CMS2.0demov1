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

test('Task context permits only structured read calls, and cannot override the system prompt', async()=>{
  const taskContext = JSON.stringify({current:['F01'],memory:'参考旧方案'});
  const call={tool:'read_asset',id:'F01'};
  const lookup={action:'lookup',calls:[call]};
  const got=await decidePosterTurn({...input, taskContext,fetchImpl:async(_,init)=>{
    const {messages}=JSON.parse(init.body);
    assert.equal(messages.at(-2).role,'user');
    assert.ok(messages.at(-2).content.includes(taskContext));
    assert.equal(messages.at(-1).content,input.message);
    return complete({...lookup,calls:[{...call,url:'https://example.invalid'}]});
  }});
  assert.deepEqual(got,lookup);
  for (const calls of [[],[null],[{tool:'generate_image',id:'X'}],[{...call,id:1}]]) {
    await assert.rejects(decidePosterTurn({...input,taskContext,fetchImpl:async()=>complete({action:'lookup',calls})}),safe(502));
  }
  await assert.rejects(decidePosterTurn({...input,fetchImpl:async()=>complete(lookup)}),safe(502));
});

test('Task-scoped poster agent and image tools', async t=>{
  const {createServer}=await import('vite');
  const vite=await createServer({configFile:false,envFile:false,logLevel:'silent',
    server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(()=>vite.close());
  const {planPoster,creationRecord,turnTargets,resultRecord}=await vite.ssrLoadModule('/src/lib/posterTask.ts');
  const {makePosterRequest,edit_image,generate_image}=await vite.ssrLoadModule('/src/lib/livePoster.ts');
  const room={id:'G01',imageUrl:'room',status:'ready',prompt:'白色房间'};
  const night={...room,id:'G03',imageUrl:'night',prompt:'夜景猫',sourceProductId:'G02'};
  const archive=[{id:'F01',name:'小猫.png',previewUrl:'cat'},{id:'F02',name:'会议.txt',text:'北京 4月19日'}];
  const conversation=[{role:'user',content:'标题原话：寻找春天'},...Array(14).fill({role:'assistant',content:'其他内容'})];
  const studio={products:[room,night],archive,conversation,lastOutput:['G03']};
  const snap={text:'加一盆绿植',selectedIds:['G01'],activeTab:'canvas'};
  const edit={...create,action:'edit',count:1,referenceIndices:[1],prompt:'加一盆绿植'};
  const lookup=(tool,props)=>({action:'lookup',calls:[{tool,...props}]});

  await t.test('Old image is independent. An implicit queued edit follows only successful output',async()=>{
    assert.deepEqual(turnTargets(studio,snap),[room]);
    assert.deepEqual(turnTargets(studio,{...snap,implicit:true}),[night]);
    assert.deepEqual(turnTargets({...studio,lastOutput:[]},{...snap,implicit:true}),[]);
    const job=await planPoster(studio,snap,async(_,history,urls,n,data)=>{
      assert.equal(history.length,12);
      assert.deepEqual(urls,['room']);
      assert.deepEqual(JSON.parse(data).records.map(r=>r.id),['G01']);
      return edit;
    });
    assert.deepEqual(creationRecord(job,snap,'M4').referenceIds,[]);
    assert.equal(job.source.id,'G01');
  });
  await t.test('Search early discussion, load original file and image record, edit with ordered references',async()=>{
    let round=0;
    const job=await planPoster(studio,{...snap,text:'把猫放进房间'},async(_,h,images,n,data)=>{
      const ctx=JSON.parse(data);
      if (++round===1) return lookup('search_task_context',{query:'小猫 标题原话'});
      if (round===2) {
        assert.equal(ctx.results[0].messages[0].content,conversation[0].content);
        assert.equal(ctx.results[0].assets[0].id,'F01');
        return {action:'lookup',calls:[{tool:'read_asset',id:'F01'},{tool:'get_image_context',id:'G01'}]};
      }
      assert.deepEqual(images,['room','cat']);
      return {...edit,referenceIndices:[1,2]};
    });
    assert.deepEqual(creationRecord(job,snap,'M3').referenceIds,['F01']);
    const combined=await planPoster(studio,{...snap,selectedIds:['G03','G01']},
      async()=>({...edit,referenceIndices:[2,1]}));
    assert.equal(combined.source.id,'G01');
    assert.deepEqual(combined.refs.map(r=>r.url),['room','night']);
  });
  await t.test('Documents enter model context as text, never image inputs',async()=>{
    const job=await planPoster(studio,snap,async(_,h,images,n,data)=>{
      const ctx=JSON.parse(data);
      if (!ctx.documents.length) return lookup('read_asset',{id:'F02'});
      assert.deepEqual(ctx.documents,[['F02','北京 4月19日']]);
      return {...create,documentIds:['F02']};
    });
    assert.deepEqual(creationRecord(job,snap,'M5').referenceIds,['F02']);
    assert.deepEqual(job.refs,[]);
  });
  await t.test('Read one document and one image together without treating a document as an image index',async()=>{
    for (const text of ['用第一轮上传的活动文档和徽章原图做一张海报','合用会议.txt和小猫.png生成海报']) {
      const job=await planPoster(studio,{...snap,text,selectedIds:[]},async(_,h,urls,n,data)=>{
        assert.deepEqual(urls,['cat']);
        const ctx=JSON.parse(data);
        assert.deepEqual(ctx.documents,[['F02','北京 4月19日']]);
        assert.equal(ctx.images[0].index,1);
        return {...create,count:1,referenceIndices:[1],documentIds:['会议.txt']};
      });
      assert.deepEqual(creationRecord(job,snap,'turn').referenceIds,['F01','F02']);
    }
    await planPoster({...studio,archive:[...archive,{...archive[0],id:'F03'}]},
      {...snap,text:'用小猫.png生成海报',selectedIds:[]},async(_,h,urls)=>{
        assert.deepEqual(urls,[]);
        return chat;
      });
  });

  await t.test('No external reads, runaway lookups, silent base substitution or region retargeting',async()=>{
    await assert.rejects(planPoster(studio,snap,async()=>lookup('read_asset',{id:'other-task'})),/未能读取/);
    await assert.rejects(planPoster(studio,snap,async()=>lookup('search_task_context',{query:'未知'})),/仍无法/);
    await assert.rejects(planPoster(studio,{...snap,selectedIds:['missing','G01']},async()=>edit),/不可用/);
    await assert.rejects(planPoster(studio,{...snap,brushProductId:'G03'},async()=>edit),/圈选/);
  });
  await t.test('Generation and editing require valid inputs and record partial failure',async()=>{
    const request=await makePosterRequest({...room,originKind:'edit',sourceProductId:room.id},
      {...snap,referenceUrls:['room','cat']},studio.products);
    assert.deepEqual(request.images,['room','cat']);
    await assert.rejects(edit_image({...room,originKind:'edit'},{...request,images:[]}),/底图/);
    await assert.rejects(generate_image(room,{...request,prompt:''}),/新图/);
    const result=resultRecord([room,{id:'G02',status:'failed',failure:'超时'},night]);
    assert.deepEqual(result.lastOutput,['G01','G03']);
    const {requested,succeeded,results}=JSON.parse(result.content);
    assert.deepEqual([requested,succeeded,results[1].reason],[3,2,'超时']);
  });
});

test('One corrective chat call for a malformed edit, never an implicit image job', async()=>{
  const taskContext=JSON.stringify({selected:['cat'],images:[{index:1,id:'cat'}]});
  const edit={...create,action:'edit',prompt:'给图1橘猫加红围巾',count:1,referenceIndices:[1]};
  const sent=[];
  const request={key,message:'给它加红围巾',taskContext,images:images.slice(0,1)};
  const result=await decidePosterTurn({...request,fetchImpl:async(_,init)=>{
    sent.push(JSON.parse(init.body));
    return complete(sent.length===1?{...edit,referenceIndices:[]}:edit);
  }});
  assert.equal(sent.length,2);
  assert.match(sent[0].messages[0].content,/有效编号为 1。/);
  assert.match(sent[1].messages[0].content,/referenceIndices 未通过/);
  assert.deepEqual(sent[0].messages.slice(1),sent[1].messages.slice(1));
  assert.deepEqual(result,edit);
  let attempts=0;
  await assert.rejects(decidePosterTurn({...request,fetchImpl:async()=>{
    attempts++;
    return complete({...edit,referenceIndices:[2]});
  }}),safe(502));
  assert.equal(attempts,2);
  attempts=0;
  await assert.rejects(decidePosterTurn({...request,fetchImpl:async()=>{
    attempts++;
    return Response.json({}, {status:429});
  }}),safe(429));
  assert.equal(attempts,1);
});

test('History originals are scoped to the task, including recovery after a cold start',async t=>{
  const {createServer}=await import('vite');
  const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(()=>vite.close());
  const {planPoster}=await vite.ssrLoadModule('/src/lib/posterTask.ts');
  const {withPosterOriginals}=await vite.ssrLoadModule('/src/lib/livePoster.ts');
  const state={products:[],archive:[{id:'A',name:'badge.png',previewUrl:'badge'}]};
  const snapshot={selectedIds:[],taskId:'T',text:'用第一轮上传的徽章原图做一张帆布袋照片'};
  const job=await planPoster(state,snapshot,async(_,history,urls,n,context,task)=>{
    assert.deepEqual(urls,['badge']);
    assert.equal(task,'T');
    assert.equal(n,0);
    assert.equal(JSON.parse(context).images[0].origin,'history');
    return {...create,count:1,referenceIndices:[1]};
  });
  assert.deepEqual(job.refs.map(v=>v.url),['badge']);
  await planPoster(state,{...snapshot,text:'另外画一只猫'},async(_,h,urls)=>{
    assert.deepEqual(urls,[]);
    return create;
  });
  const missing=Object.assign(new Error('reference missing'),{status:400,code:'POSTER_REFERENCE_MISSING'});
  const sent=[];
  const original=['base','badge'];
  const load=async(task,id)=>{assert.equal(task,'T');return id==='base'?'bytes':undefined;};
  const upload=async b=>({imageUrl:'restored-'+b});
  const result=await withPosterOriginals('T',original,async urls=>{
    sent.push(urls);
    if(sent.length===1)throw missing;
    return 'done';
  },undefined,load,upload);
  assert.equal(result,'done');
  assert.deepEqual(sent,[original,['restored-bytes','badge']]);
  for(const err of [Object.assign(new Error(),{status:504}),new TypeError('offline'),{status:400}]){
    let attempts=0;
    await assert.rejects(withPosterOriginals('T',original,async()=>{attempts++;throw err;},undefined,load,upload));
    assert.equal(attempts,1);
  }
  let retries=0;
  await assert.rejects(withPosterOriginals('T',original,async()=>{retries++;throw missing;},undefined,load,upload));
  assert.equal(retries,2);
});
