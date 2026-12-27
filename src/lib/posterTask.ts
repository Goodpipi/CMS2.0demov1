import { restoreDocument } from './posterFiles';
import type { ImageStudioState as Studio, ImageStudioProduct as Product, ImageStudioInput as Asset,
  ImageStudioTurnSnapshot as Snapshot } from './imageStudioMocks';
import type { askPosterAssistant } from './livePoster';

function get_image_context(p: Product) {
  return { id:p.id, title:p.title, source:p.sourceProductId, origin:p.originKind, ...p.creation,
    prompt:p.liveRequest?.prompt ?? p.prompt, model:p.liveRequest?.model, batch:p.batch,
    size:[p.naturalWidth,p.naturalHeight], status:p.status, reason:p.failure,
    elements:p.brandElements?.map(a=>a.name), placement:p.brandElementPlacement };
}

export function turnTargets(studio:Studio, snapshot:Snapshot) {
  const ids = snapshot.implicit && studio.lastOutput !== undefined ? studio.lastOutput : snapshot.selectedIds;
  return ids.map(id=>studio.products.find(p=>p.id===id))
    .filter((p):p is Product=>p?.status==='ready' && !!p.imageUrl);
}

export function resultRecord(products:Product[]) {
  const ready = products.filter(p=>p.status==='ready' && p.imageUrl);
  return {
    lastOutput:ready.map(p=>p.id),
    content:JSON.stringify({requested:products.length, succeeded:ready.length,
      results:products.map(p=>({id:p.id,title:p.title,index:p.batch?.index,status:p.status,
        reason:p.failure,brandWarning:p.brandWarning}))}),
  };
}

// Each invocation closes over exactly one workspace. Model-supplied IDs never become URLs.
export async function planPoster(studio:Studio, snapshot:Snapshot, ask:typeof askPosterAssistant) {
  const selected = turnTargets(studio,snapshot);
  if (!snapshot.implicit && selected.length!==snapshot.selectedIds.length)
    throw new Error('选中的图片尚未成功生成或不可用，请重新选择。');
  const inputs = (snapshot.roundInputs ?? []).filter(a=>a.kind!=='brand-element');
  const history = studio.conversation ?? [];
  const visual = selected.map(p=>({id:p.id,url:p.imageUrl,width:p.naturalWidth,height:p.naturalHeight}));
  const documents = new Map<string,string>();
  const records = new Map(selected.map(p=>[p.id,get_image_context(p)]));
  const sources = [...inputs,...(studio.archive ?? [])];
  const describe = (a:Asset)=>({id:a.id,name:a.name,kind:a.document||a.text?'document':'image',
    messageId:a.messageId,summary:a.summary ?? a.text?.slice(0,120)});
  const catalog = [
    ...(studio.archive ?? []).map(describe),
    ...studio.products.filter(p=>p.status==='ready').map(p=>({id:p.id,name:p.title,
      messageId:p.creation?.messageId,summary:p.creation?.userPrompt?.slice(0,120)}))
  ];
  const results:unknown[] = [];
  function search_task_context(query:string) {
    const terms=query.toLowerCase().split(/[\s,，、]+/).filter(Boolean);
    const matches=(s:string)=>terms.some(t=>s.toLowerCase().includes(t));
    return {query, assets:catalog.filter(a=>matches(a.name+' '+(a.summary||'')) ||
      matches(sources.find(s=>s.id===a.id)?.text??'')).slice(-16),
      messages:history.filter(m=>matches(m.content)).slice(-8)};
  }
  async function read_asset(id:string) {
    const a=sources.find(a=>a.id===id);
    const p=studio.products.find(p=>p.id===id && p.status==='ready');
    if (a?.document && snapshot.taskId) {
      documents.set(id,await restoreDocument(snapshot.taskId,id));
      return;
    }
    if (a?.text) { documents.set(id,a.text); return; }
    const url=a?.previewUrl || p?.imageUrl;
    if (!url) throw new Error('未能读取指定素材，请重新指定本任务中的附件或图片。');
    if (!visual.some(v=>v.id===id)) visual.push({id,url,width:a?.width??p?.naturalWidth,height:a?.height??p?.naturalHeight});
  }
  for (const a of inputs) await read_asset(a.id);
  // Resolve unambiguous mentions of an original, without forwarding every
  // previous upload to the image model. Selection of the actual refs stays
  // with the planner. Multiple candidates are handled by lookup/clarification.
  const archive=studio.archive??[];
  const lower=snapshot.text.toLowerCase();
  const named=archive.filter(a=>a.name && lower.includes(a.name.toLowerCase()) &&
    archive.filter(b=>b.name.toLowerCase()===a.name.toLowerCase()).length===1)
    .sort((a,b)=>lower.indexOf(a.name.toLowerCase())-lower.indexOf(b.name.toLowerCase()));
  const requestedOriginal=/(上传过|上传的|之前上传|原附件|附件[中里上]|(?:之前|上次|上面|前面|刚才|第一轮|上轮)的?(?:附件|文件|文档|图片|素材|原图|徽章)|previous(?:ly)? upload)/i.test(snapshot.text);
  const originals=new Set(named);
  if (requestedOriginal && !inputs.length) {
    const docs=archive.filter(a=>a.document||a.text);
    const pics=archive.filter(a=>a.previewUrl);
    if (archive.length===1) originals.add(archive[0]);
    if (docs.length===1 && /文档|文件|资料|文案|内容|信息|文字|时间|地点|brief|docx|txt|csv/i.test(lower)) originals.add(docs[0]);
    if (pics.length===1 && /图片|参考图|照片|徽章|原图|图标|标志|图案|素材图|logo|image|photo/i.test(lower)) originals.add(pics[0]);
  }
  for (const a of originals) if (!inputs.some(b=>b.id===a.id)) await read_asset(a.id);
  const seen=new Set<string>();
  for (let step=0;step<5;step++) {
    const context=JSON.stringify({
      page:snapshot.activeTab, model:snapshot.posterModel, skill:snapshot.skill, brand:snapshot.brand,
      elements:snapshot.brandElements?.map(a=>a.name), region:snapshot.brushBounds, regionOwner:snapshot.brushProductId,
      selection:snapshot.implicit?'自动候选，非用户指定':'按发送时选图顺序',
      selected:selected.map(p=>p.id), lastSuccess:studio.lastOutput,
      images:visual.map((v,i)=>({index:i+1,id:v.id,
        name:sources.find(a=>a.id===v.id)?.name ?? studio.products.find(p=>p.id===v.id)?.title,
        origin:i<selected.length?'canvas':inputs.some(a=>a.id===v.id)?'upload':'history'})), current:inputs.map(describe),
      documents:[...documents], records:[...records.values()], memory:studio.memory,
      historicalCatalog:catalog.slice(-40), results,
    });
    if (visual.length>10) throw new Error('当前参考图片超过 10 张，请减少引用后再试。');
    const turn=await ask(snapshot.text,history.slice(-12),visual.map(v=>v.url),selected.length,context,snapshot.taskId);
    if (turn.action!=='lookup') {
      const refs=turn.referenceIndices.map(i=>visual[i-1]);
      const docs=Array.from(new Set((turn.documentIds??[]).map(id=>{
        if (documents.has(id)) return id;
        const matches=sources.filter(a=>a.name===id && documents.has(a.id));
        return matches.length===1?matches[0].id:id;
      })));
      if (refs.some(v=>!v) || docs.some(id=>!documents.has(id))) throw new Error('无法确认引用的素材，请重新指定。');
      const base=turn.action==='edit'||turn.action==='regenerate' ? refs[0] : undefined;
      if (snapshot.brushProductId && turn.action==='edit' && base?.id!==snapshot.brushProductId)
        throw new Error('底图与圈选不一致，请确认要修改的图片。');
      const source=studio.products.find(p=>p.id===base?.id);
      if (turn.action==='regenerate' && !source?.liveRequest) throw new Error('未找到原始出图请求，请说明要如何制作。');
      return {turn,base,source,refs,docs};
    }
    let advanced=false;
    for (const call of turn.calls) {
      const key=JSON.stringify(call);
      if (seen.has(key)) continue;
      advanced=true;
      seen.add(key);
      if (call.tool==='search_task_context') results.push(search_task_context(call.query));
      else if (call.tool==='read_asset') await read_asset(call.id);
      else {
        const product=studio.products.find(p=>p.id===call.id);
        if (!product) throw new Error('本任务中未找到对应图片。');
        records.set(product.id,get_image_context(product));
      }
    }
    if (!advanced) throw new Error('仍无法确认所需素材，请指定图片或附件。');
  }
  throw new Error('仍无法定位素材，请指定要使用的图片或附件。');
}

type Job = Awaited<ReturnType<typeof planPoster>>;
export function creationRecord(job:Job, snapshot:Snapshot, messageId:string):Product['creation'] {
  const {base,source,refs,docs,turn}=job;
  if (turn.action==='regenerate' && source?.creation) return {...source.creation,messageId,userPrompt:snapshot.text};
  return {messageId,userPrompt:snapshot.text,baseId:base?.id,
    referenceIds:[...refs.filter(v=>v!==base).map(v=>v.id),...docs],
    region:base && base.id===snapshot.brushProductId?snapshot.brushBounds:undefined,
    skill:snapshot.skill,brand:snapshot.brand};
}
