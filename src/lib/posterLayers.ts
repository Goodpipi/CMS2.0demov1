export type PosterTool = 'image' | 'brand' | 'text';
export type PosterSize = { width: number; height: number };
type LayerBox = PosterSize & { id: string; x: number; y: number };
export type PosterLayer = LayerBox & (
  | { kind: 'image' | 'brand'; name: string; bitmap: HTMLImageElement }
  | { kind: 'text'; text: string; size: number; color: string; bold: boolean }
);

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const textValue = (value: string) => value.trim() ? value : '输入文字';
const font = (size: number, bold: boolean) =>
  `${bold ? 700 : 400} ${size}px "Microsoft YaHei", "PingFang SC", Arial, sans-serif`;
const lineHeight = 1.32;

export function moveLayer(layer: PosterLayer, frame: PosterSize, x: number, y: number): PosterLayer {
  return { ...layer, x: clamp(x, 0, frame.width - layer.width), y: clamp(y, 0, frame.height - layer.height) };
}

// Remember the frame on which each element was last edited. Switching previews
// never rewrites its coordinates or accumulates rounding and clipping errors.
export interface LayerPlacement { layer: PosterLayer; frame: PosterSize }

export function layersForFrame(placements: LayerPlacement[], target: PosterSize) {
  return placements.map(({ layer, frame }) => {
    if (frame.width === target.width && frame.height === target.height) return layer;
    const centerX = (layer.x + layer.width / 2) / frame.width * target.width;
    const centerY = (layer.y + layer.height / 2) / frame.height * target.height;
    const ratio = Math.min(
      Math.min(target.width, target.height) / Math.min(frame.width, frame.height),
      target.width / layer.width, target.height / layer.height,
    );
    const width = layer.width * ratio, height = layer.height * ratio;
    const resized = layer.kind === 'text' ? { ...layer, size: layer.size * ratio } : layer;
    return moveLayer({ ...resized, width, height }, target, centerX - width / 2, centerY - height / 2);
  });
}

// Work in source pixels. The editor and the saved PNG share the same text metrics and drawing code.
export function fitLayer(layer: PosterLayer, frame: PosterSize, measure: CanvasRenderingContext2D) {
  let next: PosterLayer;
  if (layer.kind === 'text') {
    const lines = textValue(layer.text).split('\n');
    measure.font = font(100, layer.bold);
    const units = Math.max(0.4, ...lines.map(line => measure.measureText(line).width / 100)) + 0.12;
    const limit = Math.min(frame.width / units, frame.height / (lineHeight * lines.length));
    const size = Math.min(Math.max(1, Math.round(layer.size)), limit);
    next = { ...layer, size, width: units * size, height: lineHeight * lines.length * size };
  } else {
    const ratio = layer.bitmap.naturalHeight / layer.bitmap.naturalWidth;
    const max = Math.min(frame.width, frame.height / ratio);
    const width = clamp(layer.width, Math.min(8, max), max);
    next = { ...layer, width, height: width * ratio };
  }
  return moveLayer(next, frame, layer.x, layer.y);
}

export function drawPosterLayers(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement, layers: PosterLayer[], frame: PosterSize,
) {
  ctx.save();
  ctx.setTransform(ctx.canvas.width / frame.width, 0, 0, ctx.canvas.height / frame.height, 0, 0);
  ctx.clearRect(0, 0, frame.width, frame.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, frame.width, frame.height);
  for (const layer of layers) {
    if (layer.kind === 'text') {
      ctx.font = font(layer.size, layer.bold);
      ctx.fillStyle = layer.color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      textValue(layer.text).split('\n').forEach((line, i) => {
        ctx.fillText(line, layer.x + 0.06 * layer.size, layer.y + (i + 0.5) * lineHeight * layer.size);
      });
    } else {
      ctx.drawImage(layer.bitmap, layer.x, layer.y, layer.width, layer.height);
    }
  }
  ctx.restore();
}
