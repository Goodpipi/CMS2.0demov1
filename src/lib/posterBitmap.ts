import { localPosterImage } from './posterFiles';
import type { ImageStudioProduct } from './imageStudioMocks';
import { zipStore } from '@/app/components/longImageUtils';

export async function loadPosterBitmap(url: string, task?: string): Promise<HTMLImageElement> {
  if (!url) throw new Error('原图不可用，请重新选择。');
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  try { await image.decode(); }
  catch {
    const blob = await localPosterImage(task, url);
    if (!blob) throw new Error('无法读取原图，请检查连接后重试。');
    const local = URL.createObjectURL(blob);
    try { image.src = local; await image.decode(); }
    finally { URL.revokeObjectURL(local); }
  }
  return image;
}

export async function posterPixels(url: string, task?: string) {
  const image = await loadPosterBitmap(url, task);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !canvas.width || !canvas.height) throw new Error('无法打开图片。');
  ctx.drawImage(image, 0, 0);
  return { canvas, ctx };
}

export function encodePoster(canvas: HTMLCanvasElement, type = 'image/png') {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片编码失败，请重试。')), type, .94));
}

export function hasPosterAlpha(data: Uint8ClampedArray) {
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return true;
  return false;
}

export function posterFilename(title: string, png: boolean, used = new Set<string>()) {
  const stem = (title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/\.(png|jpe?g|webp)$/i, '')
    .replace(/[. ]+$/g, '').trim() || '海报').slice(0, 90);
  const ext = png ? '.png' : '.jpg';
  let name = stem + ext, n = 1;
  while (used.has(name.toLowerCase())) name = stem + ' (' + (++n) + ')' + ext;
  used.add(name.toLowerCase());
  return name;
}

export async function exportPosters(products: ImageStudioProduct[], task?: string) {
  if (!products.length) throw new Error('请选择已完成的图片。');
  const files: { name: string; data: Uint8Array }[] = [], used = new Set<string>();
  let single: Blob | undefined;
  for (const product of products) {
    const { canvas, ctx } = await posterPixels(product.imageUrl, task);
    try {
      let alpha = false;
      for (let y = 0; y < canvas.height && !alpha; y += 128) {
        alpha = hasPosterAlpha(ctx.getImageData(0, y, canvas.width, Math.min(128, canvas.height - y)).data);
      }
      const blob = await encodePoster(canvas, alpha ? 'image/png' : 'image/jpeg');
      if (products.length === 1) single = blob;
      files.push({ name: posterFilename(product.title, alpha, used), data: new Uint8Array(await blob.arrayBuffer()) });
    } finally { canvas.width = 0; }
  }
  const anchor = document.createElement('a');
  const url = URL.createObjectURL(single ?? zipStore(files, 'application/zip'));
  anchor.href = url;
  anchor.download = single ? files[0].name : '海报图片.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
