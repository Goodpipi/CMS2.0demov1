// Read only the requested ZIP member, never extract files or follow external relationships.
export async function readMember(file:Blob, match:RegExp, max:number) {
  if (file.size > 10*1024*1024) throw new Error('文件过大，请使用 10 MB 以内的文件。');
  const buf=await file.arrayBuffer(), view=new DataView(buf);
  const word=(n:number)=>view.getUint16(n,true);
  const dword=(n:number)=>view.getUint32(n,true);
  const decode=(start:number,len:number)=>new TextDecoder().decode(new Uint8Array(buf,start,len));
  let end=buf.byteLength-22;
  while (end>=Math.max(0,buf.byteLength-65557) && dword(end)!==0x06054b50) end--;
  if (end<0 || dword(end)!==0x06054b50) throw new Error('请检查压缩文件格式。');
  let pos=dword(end+16);
  for (let i=0;i<word(end+10);i++) {
    if (dword(pos)!==0x02014b50) break;
    const length=word(pos+28), name=decode(pos+46,length);
    if (match.test(name) && !name.startsWith('__MACOSX/')) {
      const local=dword(pos+42), method=word(pos+10);
      if (dword(local)!==0x04034b50 || (word(pos+8)&1) || ![0,8].includes(method) || dword(pos+24)>max)
        throw new Error('文件正文过大或压缩格式不支持。');
      const offset=local+30+word(local+26)+word(local+28);
      const stream=file.slice(offset,offset+dword(pos+20)).stream();
      const reader=(method===8?stream.pipeThrough(new DecompressionStream('deflate-raw')):stream).getReader();
      const out=new Uint8Array(dword(pos+24));
      let size=0;
      while (true) {
        const chunk=await reader.read();
        if (chunk.done) break;
        if (size+chunk.value.length>out.length) {await reader.cancel();throw new Error('文件内容异常。');}
        out.set(chunk.value,size);
        size+=chunk.value.length;
      }
      if (size!==out.length) throw new Error('文件内容不完整。');
      return new TextDecoder('utf-8',{fatal:true}).decode(out);
    }
    pos+=46+length+word(pos+30)+word(pos+32);
  }
  throw new Error('未找到所需正文，请核对文件。');
}

export async function readDocument(file:File) {
  let text:string;
  if (/\.docx$/i.test(file.name)) {
    const xml=await readMember(file,/^word\/document\.xml$/,4000000);
    if (/<!DOCTYPE/i.test(xml)) throw new Error('文档格式不支持。');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Word 文档解析失败。');
    text=Array.from(doc.getElementsByTagNameNS('*','p'),p=>
      Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).join('\n');
  } else text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if (!text.trim() || text.includes('\0')) throw new Error('没有可读取的正文，请检查文档。');
  if (text.length>30000) throw new Error('请将文档拆分为每份 3 万字以内再上传。');
  return text.trim();
}

// Keep originals out of the JSON session and out of model prompts.
async function withFiles<T>(mode:IDBTransactionMode, run:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const open=indexedDB.open('cms-poster-documents',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('originals');
    open.onsuccess=()=>resolve(open.result);
    open.onerror=()=>reject(open.error);
  });
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('originals',mode);
      const request=run(tx.objectStore('originals'));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  } finally { db.close(); }
}

export function saveDocument(task:string,id:string,file:File) {
  return withFiles('readwrite',store=>store.put(file,[task,id]));
}
export function removeDocument(task:string,id?:string) {
  return withFiles('readwrite',store=>store.delete(id?[task,id]:IDBKeyRange.bound([task],[task,[]])));
}
export async function restoreDocument(task:string,id:string) {
  const file=await withFiles('readonly',store=>store.get([task,id]));
  if (!(file instanceof File)) throw new Error('文档原件不可用，请重新上传。');
  return readDocument(file);
}

// Hosted demo URLs expire with the server process. Keep bytes in the same
// per-task store as documents, never in chat history or in model metadata.
const storedImage = /^\/api\/posters\/[0-9a-f-]{36}\.(png|jpg|webp)$/;
export async function keepPosterImage(task:string|undefined,url:string,blob:Blob) {
  if (!task || !storedImage.test(url) || !/^image\/(png|jpeg|webp)$/.test(blob.type)) return;
  try { await withFiles('readwrite',s=>s.put(blob,[task,url])); }
  catch { /* Storage may be unavailable. The live result is still usable. */ }
}

export async function localPosterImage(task:string|undefined,url:string):Promise<Blob|undefined> {
  if (!task || !storedImage.test(url)) return;
  const image = await withFiles('readonly',s=>s.get([task,url])).catch(()=>null);
  if (image instanceof Blob && /^image\/(png|jpeg|webp)$/.test(image.type)) return image;
}

export function restorePosterPreviews(task:string) {
  const objectUrls = new Map<string,string>();
  let closed = false;
  async function restore(node:EventTarget|null) {
    if (!(node instanceof HTMLImageElement)) return;
    const path = node.getAttribute('src') ?? '';
    if (!storedImage.test(path)) return;
    const blob = await localPosterImage(task,path);
    if (!blob || closed || !node.isConnected || node.getAttribute('src')!==path) return;
    const src = objectUrls.get(path) ?? URL.createObjectURL(blob);
    objectUrls.set(path,src);
    node.src = src;
  }
  const onFailure = (event:Event) => void restore(event.target);
  document.addEventListener('error',onFailure,true);
  document.querySelectorAll<HTMLImageElement>('img[src^="/api/posters/"]').forEach(node=>{
    if (node.complete && !node.naturalWidth) void restore(node);
  });
  return ()=>{
    closed = true;
    document.removeEventListener('error',onFailure,true);
    objectUrls.forEach(url=>URL.revokeObjectURL(url));
  };
}
