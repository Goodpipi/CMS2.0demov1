import { readZip, type ZipEntry } from './zipRead';

function xml(entry?: ZipEntry) {
  if (!entry || entry.data.length > 4_000_000) return;
  const text = new TextDecoder().decode(entry.data);
  if (/<!DOCTYPE/i.test(text)) return;
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (!doc.querySelector('parsererror')) return doc;
}

function first(node: Document | Element | undefined, name: string): Element | undefined {
  return node?.getElementsByTagNameNS('*', name)[0];
}

function child(node: Element | undefined, name: string) {
  return node && Array.from(node.children).find(element => element.localName === name);
}

function number(node: Element | undefined, name: string, fallback = 0) {
  const value = node?.getAttribute(name);
  return value && Number.isFinite(Number(value)) ? Number(value) : fallback;
}

// Resolve only parts of the uploaded package. External relationships are never fetched.
function relationships(files: Map<string, ZipEntry>, path: string) {
  const folder = path.slice(0, path.lastIndexOf('/') + 1);
  const rels = xml(files.get(folder + '_rels/' + path.slice(folder.length) + '.rels'));
  const parts = new Map<string, string>();
  if (!rels) return parts;
  for (const item of Array.from(rels.documentElement.children)) {
    const id = item.getAttribute('Id');
    const target = item.getAttribute('Target');
    if (!id || !target || item.getAttribute('TargetMode') === 'External' || /[:\\]/.test(target)) continue;
    const path = target.startsWith('/') ? target.slice(1) : folder + target;
    const partsOfPath: string[] = [];
    for (const part of path.split('/')) {
      if (part === '..') partsOfPath.pop();
      else if (part && part !== '.') partsOfPath.push(part);
    }
    parts.set(id, partsOfPath.join('/'));
  }
  return parts;
}

function fill(properties?: Element) {
  const color = child(child(properties, 'solidFill'), 'srgbClr');
  const hex = color?.getAttribute('val');
  if (!hex || !/^[\da-f]{6}$/i.test(hex)) return;
  const alpha = Math.round(Math.min(1, Math.max(0, number(child(color, 'alpha'), 'val', 100000) / 100000)) * 255);
  return '#' + hex + alpha.toString(16).padStart(2, '0');
}

function raster(entry?: ZipEntry) {
  if (!entry || entry.data.length > 16 * 1024 * 1024) return;
  const bytes = entry.data;
  const type = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    ? 'image/png' : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : '';
  if (type) return new Blob([new Uint8Array(bytes)], { type });
}

function dataUrl(blob: Blob) {
  return new Promise<string | undefined>(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = reader.onabort = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

// For decks saved without an Office thumbnail, draw first-slide geometry, images
// and text at preview resolution. No markup from a slide is inserted into the page.
async function renderFirstSlide(files: Map<string, ZipEntry>) {
  const presentation = xml(files.get('ppt/presentation.xml'));
  const firstId = first(presentation, 'sldId')?.getAttribute('r:id');
  const slidePath = firstId
    ? relationships(files, 'ppt/presentation.xml').get(firstId)
    : 'ppt/slides/slide1.xml';
  if (!slidePath || !/^ppt\/slides\/[^/]+\.xml$/i.test(slidePath)) return;
  const slide = xml(files.get(slidePath));
  const tree = first(slide, 'spTree');
  if (!tree) return;
  const rels = relationships(files, slidePath);
  const dims = first(presentation, 'sldSz');
  const width = number(dims, 'cx', 12192000);
  const height = number(dims, 'cy', 6858000);
  if (!(width > 0 && height > 0)) return;
  const scale = 840 / Math.max(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const background = first(slide, 'bgPr');
  ctx.fillStyle = fill(background) || '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  async function drawPicture(node: Element | undefined, x: number, y: number, w: number, h: number) {
    const id = first(node, 'blip')?.getAttribute('r:embed');
    if (!id) return false;
    const blob = raster(files.get(rels.get(id) || ''));
    if (!blob || typeof createImageBitmap === 'undefined') return false;
    const image = await createImageBitmap(blob).catch(() => undefined);
    if (!image) return false;
    try {
      ctx!.drawImage(image, x, y, w, h);
      return true;
    } finally {
      image.close();
    }
  }

  let drawn = await drawPicture(background, 0, 0, canvas.width, canvas.height);
  const shapes = Array.from(tree.getElementsByTagNameNS('*', '*'))
    .filter(shape => ['sp', 'pic'].includes(shape.localName)).slice(0, 400);
  let line = 0;
  for (const shape of shapes) {
    const props = child(shape, 'spPr');
    const transform = child(props, 'xfrm');
    const offset = child(transform, 'off');
    const extent = child(transform, 'ext');
    const placeholder = first(shape, 'ph')?.getAttribute('type');
    const title = placeholder === 'title' || placeholder === 'ctrTitle';
    const x = number(offset, 'x', width * .08) * scale;
    const y = number(offset, 'y', height * (.32 + .18 * line)) * scale;
    const w = number(extent, 'cx', width * .84) * scale;
    const h = number(extent, 'cy', height * .17) * scale;
    if (!(w > 0 && h > 0)) continue;
    if (shape.localName === 'pic') {
      if (await drawPicture(shape, x, y, w, h)) drawn = true;
      continue;
    }
    const color = fill(props);
    if (color) {
      ctx.fillStyle = color;
      if (child(props, 'prstGeom')?.getAttribute('prst') === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(x, y, w, h);
      drawn = true;
    }
    const body = child(shape, 'txBody');
    if (!body) continue;
    const paragraphs = Array.from(body.getElementsByTagNameNS('*', 'p')).slice(0, 60);
    const rows = paragraphs.map(p => {
      const text = Array.from(p.getElementsByTagNameNS('*', 't'), t => t.textContent).join('').trim().slice(0, 500);
      const style = first(p, 'rPr') || first(p, 'defRPr');
      const font = Math.min(h / paragraphs.length, number(style, 'sz', title ? 4000 : 2200) * 127 * scale);
      return { text, style, font, align: first(p, 'pPr')?.getAttribute('algn') };
    }).filter(row => row.text);
    if (!rows.length) continue;
    if (!offset) line++;
    const center = child(body, 'bodyPr')?.getAttribute('anchor') === 'ctr' || !offset;
    let top = center ? y + (h - rows.reduce((n, row) => n + row.font, 0)) / 2 : y;
    for (const row of rows) {
      const weight = row.style?.getAttribute('b') === '1' || title ? 700 : 400;
      ctx.font = weight + ' ' + row.font + 'px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = fill(row.style) || '#172432';
      ctx.textBaseline = 'middle';
      ctx.textAlign = row.align === 'ctr' || !offset ? 'center' : row.align === 'r' ? 'right' : 'left';
      const left = ctx.textAlign === 'center' ? x + w / 2 : ctx.textAlign === 'right' ? x + w : x;
      ctx.fillText(row.text, left, top + row.font / 2, w);
      top += row.font;
      drawn = true;
    }
  }
  return drawn ? canvas.toDataURL('image/jpeg', .87) : undefined;
}

// Keep the readable text alongside the preview so a saved deck can be used as a reference.
export function presentationText(entries: ZipEntry[]) {
  const slides = entries.filter(entry => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  return slides.map(slide => {
    const doc = xml(slide);
    if (!doc) return '';
    return Array.from(doc.getElementsByTagNameNS('*', 'p'), p =>
      Array.from(p.getElementsByTagNameNS('*', 't'), t => t.textContent).join('').trim()
    ).filter(Boolean).join('\n');
  }).filter(Boolean).join('\n\n');
}

export async function presentationCover(file: File, entries?: ZipEntry[]): Promise<string | undefined> {
  if (!/\.pptx$/i.test(file.name) || file.size > 100 * 1024 * 1024) return;
  try {
    const parts = entries || await readZip(await file.arrayBuffer());
    const embedded = raster(parts.find(part => /^docProps\/thumbnail\.(jpe?g|png)$/i.test(part.name)));
    if (embedded && embedded.size <= 1024 * 1024) {
      const cover = await dataUrl(embedded);
      if (cover) return cover;
    }
    return await renderFirstSlide(new Map(parts.map(part => [part.name, part])));
  } catch {
    // A missing or unsupported preview must not prevent adding the file.
    return undefined;
  }
}
