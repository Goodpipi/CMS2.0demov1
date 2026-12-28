import { encodePoster, posterPixels } from './posterBitmap';

// Estimate the background from the perimeter. Only erase colours connected to
// that perimeter: enclosed whites (e.g. type or a label) stay on the subject.
export function removeOuterBackground(data: Uint8ClampedArray, width: number, height: number) {
  const area = width * height;
  if (area < 4 || area * 4 !== data.length) throw new Error('图片尺寸无效。');
  const edge: number[] = [];
  for (let x = 0; x < width; x++) edge.push(x, area - width + x);
  for (let y = 1; y < height - 1; y++) edge.push(y * width, (y + 1) * width - 1);
  const dist = (a: number, b: number) => {
    const r = data[a*4] - data[b*4], g = data[a*4+1] - data[b*4+1], b1 = data[a*4+2] - data[b*4+2];
    return r*r + g*g + b1*b1;
  };
  const samples = edge.filter(p => data[4*p+3] > 240);
  if (samples.length < edge.length * .18) throw new Error('图片已有透明背景。');

  // Use a few representatives to accommodate soft gradients and studio shadows.
  let pool = samples.filter((_, i) => i % Math.max(1, Math.ceil(samples.length / 400)) === 0);
  const count = pool.length;
  const palette: number[] = [];
  while (pool.length && palette.length < 6) {
    let best = pool[0], most = 0;
    for (const p of pool) {
      let n = 0;
      for (const q of pool) if (dist(p, q) <= 30*30) n++;
      if (n > most) { best = p; most = n; }
    }
    if (palette.length && most < count * .06) break;
    palette.push(best);
    pool = pool.filter(p => dist(p, best) > 42*42);
  }
  const mask = new Uint8Array(area);
  const queue = new Uint32Array(area);
  let head = 0, tail = 0;
  function visit(p: number, from: number) {
    if (mask[p]) return;
    if (data[4*p+3] > 12) {
      let d = Infinity;
      for (let k = 0; k < palette.length; k++) d = Math.min(d, dist(p, palette[k]));
      // A soft shadow can lead into the subject through tiny colour changes.
      // Bound the total drift from the edge as well as the local gradient.
      if (d > 72*72) return;
      if (from < 0 ? d > 44*44 : d > 23*23 && dist(p, from) > 26*26) return;
    }
    mask[p] = 1;
    queue[tail++] = p;
  }
  for (const i of edge) visit(i, -1);
  while (head < tail) {
    const i = queue[head++], x = i % width;
    if (x) visit(i - 1, i);
    if (x + 1 < width) visit(i + 1, i);
    if (i >= width) visit(i - width, i);
    if (i + width < area) visit(i + width, i);
  }
  if (tail >= area * .999 || tail < area * .003) {
    throw new Error('背景与主体区分不明显，未修改原图。');
  }
  // Reduce colour spill on antialiased boundaries without blurring the entire image.
  for (let i = 0; i < tail; i++) {
    const p = queue[i];
    data[p*4+3] = 0;
    if (p % width) soften(p - 1, p);
    if (p % width < width-1) soften(p + 1, p);
    if (p >= width) soften(p-width, p);
    if (p + width < area) soften(p+width, p);
  }
  function soften(p: number, bg: number) {
    if (mask[p]) return;
    const fg = p + (p - bg);
    if (fg < 0 || fg >= area || mask[fg] || Math.abs(fg % width - p % width) > 1) return;
    const contrast = dist(fg, bg);
    if (contrast < 60*60 || dist(p, fg) > contrast) return;
    const opacity = Math.sqrt(dist(p, bg) / contrast);
    if (opacity < .05 || opacity > .97) return;
    data[4*p+3] = Math.min(data[4*p+3], Math.round(opacity * 255));
    for (let c = 0; c < 3; c++) data[4*p+c] = data[4*fg+c];
  }
  return tail;
}

export async function cutoutPoster(url: string, task?: string) {
  const { canvas, ctx } = await posterPixels(url, task);
  try {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    removeOuterBackground(pixels.data, canvas.width, canvas.height);
    ctx.putImageData(pixels, 0, 0);
    return await encodePoster(canvas);
  } finally { canvas.width = 0; }
}
