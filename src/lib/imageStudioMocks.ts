import { cleanCanvasGroups, type PosterCanvasGroup } from './posterCanvasSelection';

export type ImageStudioMockKind =
  | 'kv'
  | 'kv-2'
  | 'kv-3'
  | 'kv-4'
  | 'countdown-3'
  | 'countdown-2'
  | 'countdown-1'
  | 'editable'
  | 'poster';

export type ImageStudioStatus = 'ready' | 'generating' | 'failed';
export type PosterPlacementBounds = { x: number; y: number; width: number; height: number };
export type PosterExpansion = { scale: number; x: number; y: number };
export type PosterMockOperation = { kind: 'resize' } | ({ kind: 'expand' } & PosterExpansion);

export interface ImageStudioProduct {
  id: string;
  kind: ImageStudioMockKind;
  title: string;
  imageUrl: string;
  prompt: string;
  createdAt: number;
  useCanva?: boolean;
  uploadFileName?: string;
  editable?: boolean;
  useBrandColors?: boolean;
  brandPalette?: readonly string[];
  brandElements?: ImageStudioInput[];
  brandElementPlacement?: PosterPlacementBounds;
  mockOperation?: PosterMockOperation;
  onCanvas?: boolean;
  x?: number;
  y?: number;
  displayWidth?: number;
  displayHeight?: number;
  naturalWidth?: number;
  naturalHeight?: number;
  status?: ImageStudioStatus;
  svgMarkup?: string;
  sourceProductId?: string;
  originKind?: 'generate' | 'edit' | 'manual' | 'regenerate';
  manualAction?: 'cutout';
  generationPrompt?: string;
  batch?: { index: number; total: number };
  layout?: 'image' | 'poster';
  allowText?: boolean;
  liveRequest?: import('./livePoster').PosterRequest;
  brandWarning?: boolean;
  failure?: string;
  creation?: {
    messageId:string; userPrompt:string; referenceIds:string[]; baseId?:string;
    region?:PosterPlacementBounds; skill?:string; brand?:string;
  };
}

export interface ImageStudioInput {
  id: string;
  favoriteId?: number;
  name: string;
  previewUrl?: string;
  width?: number;
  height?: number;
  kind?: 'brand-element';
  document?: boolean;
  text?: string;
  messageId?: string;
  summary?: string;
  used?: boolean;
}

export interface ImageStudioPendingAsk {
  id: string;
  text: string;
  reason: 'target' | 'date';
  snapshot?: ImageStudioTurnSnapshot;
}

export interface ImageStudioTurnSnapshot {
  text: string;
  posterModel?: import('../../shared/posterModels.js').PosterModelId;
  selectedIds: string[];
  activeTab: 'canvas' | string;
  roundInputIds: string[];
  roundInputs?: ImageStudioInput[];
  taskId?:string;
  referenceUrls?: string[];
  skill?:string;
  brand?:string;
  implicit?:boolean;
  useCanva: boolean;
  useBrandColors: boolean;
  brandPalette?: readonly string[];
  brandElements?: ImageStudioInput[];
  editableOutput: boolean;
  skillName: string | null;
  brushProductId: string | null;
  brushBounds?: PosterPlacementBounds;
}

export interface ImageStudioQueueItem {
  id: string;
  text: string;
  snapshot: ImageStudioTurnSnapshot;
  retryProductIds?: string[];
  placeholderProductIds?: string[];
}

export interface ImageStudioState {
  products: ImageStudioProduct[];
  canvasGroups?: PosterCanvasGroup[];
  nextCanvasGroup?: number;
  currentProductId: string | null;
  useCanva: boolean;
  uploadFileName?: string;
  inputs: ImageStudioInput[];
  roundInputIds: string[];
  openTabIds: string[];
  activeTab: 'canvas' | string;
  selectedIds: string[];
  useBrandColors: boolean;
  editableOutput: boolean;
  skillId: string | null;
  skillName: string | null;
  pendingAsk?: ImageStudioPendingAsk | null;
  pendingAsks: ImageStudioPendingAsk[];
  archive?: ImageStudioInput[];
  memory?:string;
  autoSelected?:boolean;
  lastOutput?:string[];
  conversation?: import('./livePoster').PosterHistory;
  locateProductId?: string | null;
  queue: ImageStudioQueueItem[];
  brushProductId: string | null;
  brushBounds?: PosterPlacementBounds;
  canvasView?: { panX: number; panY: number; zoom: number; width: number; height: number };
}

export interface PosterMockAsset {
  kind: ImageStudioMockKind;
  title: string;
  imageUrl: string;
  landscape: boolean;
  role: 'kv' | 'poster';
  triggers: RegExp;
}

/** 系列海报同一套素材：1 张主 KV + 3 张成品海报，另附 3 张主 KV 候选。 */
export const POSTER_MOCK_ASSETS: PosterMockAsset[] = [
  {
    kind: 'kv',
    title: '2026 CUA 主KV',
    imageUrl: '/demo-assets/poster-studio/kv.png',
    landscape: true,
    role: 'kv',
    triggers: /主\s*KV|主视觉|生成\s*KV|\bKV\b/i,
  },
  {
    kind: 'kv-2',
    title: '主视觉方案 B',
    imageUrl: '/demo-assets/poster-studio/kv-2.png',
    landscape: true,
    role: 'kv',
    triggers: /方案\s*B|主视觉\s*B|KV\s*B/i,
  },
  {
    kind: 'kv-3',
    title: '主视觉方案 C',
    imageUrl: '/demo-assets/poster-studio/kv-3.png',
    landscape: true,
    role: 'kv',
    triggers: /方案\s*C|主视觉\s*C|KV\s*C/i,
  },
  {
    kind: 'kv-4',
    title: '主视觉方案 D',
    imageUrl: '/demo-assets/poster-studio/kv-4.png',
    landscape: true,
    role: 'kv',
    triggers: /方案\s*D|主视觉\s*D|KV\s*D/i,
  },
  {
    kind: 'countdown-3',
    title: '倒计时3天 · ARAMIS',
    imageUrl: '/demo-assets/poster-studio/countdown-3.png',
    landscape: false,
    role: 'poster',
    triggers: /倒计时\s*(3\s*天|三天)|3\s*天倒计时|三天倒计时|ARAMIS/i,
  },
  {
    kind: 'countdown-2',
    title: '倒计时2天 · ARASENS',
    imageUrl: '/demo-assets/poster-studio/countdown-2.png',
    landscape: false,
    role: 'poster',
    triggers: /倒计时\s*(2\s*天|两天|二天)|2\s*天倒计时|两天倒计时|ARASENS/i,
  },
  {
    kind: 'countdown-1',
    title: '倒计时1天 · ARANOTE',
    imageUrl: '/demo-assets/poster-studio/countdown-1.png',
    landscape: false,
    role: 'poster',
    triggers: /倒计时\s*(1\s*天|一天)|1\s*天倒计时|一天倒计时|ARANOTE/i,
  },
];

export const POSTER_SERIES_MAIN_KV = POSTER_MOCK_ASSETS[0];
export const POSTER_SERIES_FINISHED_POSTERS = POSTER_MOCK_ASSETS.filter((item) => item.role === 'poster');
export const POSTER_SERIES_KV_CANDIDATES = POSTER_MOCK_ASSETS.filter((item) => item.role === 'kv');

export const EDITABLE_POSTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 576" width="1024" height="576"><image data-edit-id="el-bg" data-edit-label="背景" href="/demo-assets/poster-studio/kv.png" xlink:href="/demo-assets/poster-studio/kv.png" x="0" y="0" width="1024" height="576" preserveAspectRatio="xMidYMid slice"/><rect data-edit-id="el-mask" data-edit-label="顶部遮罩" x="0" y="0" width="1024" height="250" fill="#041428" opacity="0.42"/><text data-edit-id="el-brand" data-edit-label="品牌名" x="72" y="78" fill="#7ec8ff" font-size="22" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-weight="700">诺倍戈 · NUBEQA</text><text data-edit-id="el-title" data-edit-label="主标题" x="72" y="148" fill="#ffffff" font-size="52" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-weight="700">2026 CUA 学术会议</text><text data-edit-id="el-subtitle" data-edit-label="副标题" x="72" y="196" fill="#d7e8ff" font-size="26" font-family="Microsoft YaHei, PingFang SC, sans-serif">可编辑主视觉 · 点击手动编辑即可改字</text><text data-edit-id="el-meta" data-edit-label="会议信息" x="72" y="246" fill="#9ec4ea" font-size="20" font-family="Microsoft YaHei, PingFang SC, sans-serif">2026.12.18  中国 · 学术会议主会场</text></svg>`;

export const POSTER_EDITABLE_MOCK: PosterMockAsset = {
  kind: 'editable',
  title: '可编辑主视觉',
  imageUrl: '/demo-assets/poster-studio/editable-poster.png',
  landscape: true,
  role: 'kv',
  triggers: /可编辑图片|生成可编辑/,
};

export const BUILTIN_POSTER_SKILL = {
  id: 'builtin-poster-generate',
  name: '海报生成',
  description: '根据描述直接生成图片，可指定张数和尺寸',
};

const DISPLAY_LANDSCAPE = { width: 300, height: 169 };
const DISPLAY_PORTRAIT = { width: 180, height: 320 };
const PLACE_ORIGIN = { x: 80, y: 88 };
const PLACE_GAP = 36;
const PLACE_COLS = 4;

export function emptyImageStudio(): ImageStudioState {
  return {
    products: [],
    canvasGroups: [],
    nextCanvasGroup: 1,
    currentProductId: null,
    useCanva: false,
    inputs: [],
    roundInputIds: [],
    openTabIds: [],
    activeTab: 'canvas',
    selectedIds: [],
    useBrandColors: false,
    editableOutput: false,
    skillId: null,
    skillName: null,
    pendingAsk: null,
    pendingAsks: [],
    locateProductId: null,
    queue: [],
    brushProductId: null,
  };
}

export function isLandscapeProduct(product: Pick<ImageStudioProduct, 'kind' | 'naturalWidth' | 'naturalHeight'>): boolean {
  if (product.naturalWidth && product.naturalHeight) {
    return product.naturalWidth >= product.naturalHeight;
  }
  return (
    product.kind === 'kv' ||
    product.kind === 'kv-2' ||
    product.kind === 'kv-3' ||
    product.kind === 'kv-4' ||
    product.kind === 'editable'
  );
}

export function defaultDisplaySize(landscape: boolean): { width: number; height: number } {
  return landscape ? { ...DISPLAY_LANDSCAPE } : { ...DISPLAY_PORTRAIT };
}

export type PosterSizeId = '3:4' | '9:16' | '16:9' | '4:3' | '1:1';

export const POSTER_SIZE_PRESETS: Array<{
  id: PosterSizeId;
  label: string;
  naturalWidth: number;
  naturalHeight: number;
}> = [
  { id: '3:4', label: '竖版 3:4', naturalWidth: 768, naturalHeight: 1024 },
  { id: '9:16', label: '竖版 9:16', naturalWidth: 576, naturalHeight: 1024 },
  { id: '16:9', label: '横版 16:9', naturalWidth: 1024, naturalHeight: 576 },
  { id: '4:3', label: '横版 4:3', naturalWidth: 1024, naturalHeight: 768 },
  { id: '1:1', label: '方形 1:1', naturalWidth: 1024, naturalHeight: 1024 },
];

export function posterSizePreset(value: string) {
  return POSTER_SIZE_PRESETS.find((item) => item.id === value || item.label === value) ?? null;
}

export function posterProductSizeId(
  product: Pick<ImageStudioProduct, 'kind' | 'naturalWidth' | 'naturalHeight'>
): PosterSizeId {
  const width = product.naturalWidth || (isLandscapeProduct(product) ? 1024 : 576);
  const height = product.naturalHeight || (isLandscapeProduct(product) ? 576 : 1024);
  const ratio = width / height;
  if (Math.abs(ratio - 1) < 0.08) return '1:1';
  if (ratio > 1) return ratio >= 1.55 ? '16:9' : '4:3';
  return ratio <= 0.62 ? '9:16' : '3:4';
}

export function displaySizeForNatural(width: number, height: number): { width: number; height: number } {
  if (width === height) return { width: 220, height: 220 };
  if (width > height) {
    const displayWidth = 300;
    return { width: displayWidth, height: Math.max(120, Math.round((displayWidth * height) / width)) };
  }
  const displayHeight = 320;
  return { width: Math.max(120, Math.round((displayHeight * width) / height)), height: displayHeight };
}

export function posterSizeIdFromText(text: string): PosterSizeId | null {
  const pixel = text.match(/(\d{2,5})\s*[x×*]\s*(\d{2,5})/);
  if (pixel) {
    return posterProductSizeId({
      kind: 'poster',
      naturalWidth: Number(pixel[1]),
      naturalHeight: Number(pixel[2]),
    });
  }
  if (/方形|(?:^|\D)1\s*[:：]\s*1(?!\d)/.test(text)) return '1:1';
  if (/3\s*[:：]\s*4/.test(text)) return '3:4';
  if (/9\s*[:：]\s*16|1080\s*[x×*]\s*1920/.test(text)) return '9:16';
  if (/4\s*[:：]\s*3/.test(text)) return '4:3';
  if (/16\s*[:：]\s*9|1920\s*[x×*]\s*1080/.test(text)) return '16:9';
  if (/竖版|竖向|竖屏/.test(text)) return '3:4';
  if (/横版|横向|横屏/.test(text)) return '16:9';
  return null;
}

function posterProductDisplaySize(
  product: Pick<ImageStudioProduct, 'kind' | 'naturalWidth' | 'naturalHeight' | 'displayWidth' | 'displayHeight'>
): { width: number; height: number } {
  if (product.displayWidth && product.displayHeight) {
    return { width: product.displayWidth, height: product.displayHeight };
  }
  if (product.naturalWidth && product.naturalHeight) {
    return displaySizeForNatural(product.naturalWidth, product.naturalHeight);
  }
  return defaultDisplaySize(isLandscapeProduct(product));
}

export function productOnCanvas(product: ImageStudioProduct): boolean {
  return product.onCanvas !== false;
}

function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function nextPosterTitle(base: string, products: ImageStudioProduct[]): string {
  const stem = base.trim() || '海报图片';
  const used = new Set(products.map((item) => item.title));
  if (!used.has(stem)) return stem;
  let index = 2;
  while (used.has(`${stem} ${index}`)) index += 1;
  return `${stem} ${index}`;
}

export function posterTitleStem(title: string): string {
  return title.replace(/\s+\d+$/, '').replace(/\s·\s(修改|新图)$/, '').trim() || title;
}

export function nextPosterPlacementNear(
  products: ImageStudioProduct[],
  landscape: boolean,
  source?: Pick<ImageStudioProduct, 'x' | 'y' | 'displayWidth' | 'displayHeight'> | null,
  sizeOverride?: { width: number; height: number }
): { x: number; y: number; displayWidth: number; displayHeight: number } {
  if (!source) return nextPosterPlacement(products, landscape, sizeOverride);
  const size = sizeOverride ?? defaultDisplaySize(landscape);
  const occupied = products
    .filter((item) => item.onCanvas !== false)
    .map((item) => {
      const box = posterProductDisplaySize(item);
      return {
        x: item.x ?? PLACE_ORIGIN.x,
        y: item.y ?? PLACE_ORIGIN.y,
        w: box.width,
        h: box.height,
      };
    });
  const candidates = [
    { x: (source.x ?? PLACE_ORIGIN.x) + (source.displayWidth ?? size.width) + PLACE_GAP, y: source.y ?? PLACE_ORIGIN.y },
    { x: source.x ?? PLACE_ORIGIN.x, y: (source.y ?? PLACE_ORIGIN.y) + (source.displayHeight ?? size.height) + PLACE_GAP },
  ];
  for (const candidate of candidates) {
    const box = { ...candidate, w: size.width, h: size.height };
    if (!occupied.some((item) => boxesOverlap(box, item))) {
      return { x: candidate.x, y: candidate.y, displayWidth: size.width, displayHeight: size.height };
    }
  }
  return nextPosterPlacement(products, landscape, sizeOverride);
}

export function nextPosterPlacement(
  products: ImageStudioProduct[],
  landscape: boolean,
  sizeOverride?: { width: number; height: number }
): { x: number; y: number; displayWidth: number; displayHeight: number } {
  const size = sizeOverride ?? defaultDisplaySize(landscape);
  const occupied = products
    .filter((item) => item.onCanvas !== false)
    .map((item) => {
      const box = posterProductDisplaySize(item);
      return {
        x: item.x ?? PLACE_ORIGIN.x,
        y: item.y ?? PLACE_ORIGIN.y,
        w: box.width,
        h: box.height,
      };
    });
  for (let index = 0; index < 80; index += 1) {
    const col = index % PLACE_COLS;
    const row = Math.floor(index / PLACE_COLS);
    const x = PLACE_ORIGIN.x + col * (DISPLAY_LANDSCAPE.width + PLACE_GAP);
    const y = PLACE_ORIGIN.y + row * (DISPLAY_PORTRAIT.height + PLACE_GAP);
    const box = { x, y, w: size.width, h: size.height };
    if (!occupied.some((item) => boxesOverlap(box, item))) {
      return { x, y, displayWidth: size.width, displayHeight: size.height };
    }
  }
  const fallbackIndex = occupied.length;
  return {
    x: PLACE_ORIGIN.x + (fallbackIndex % PLACE_COLS) * (DISPLAY_LANDSCAPE.width + PLACE_GAP),
    y: PLACE_ORIGIN.y + Math.floor(fallbackIndex / PLACE_COLS) * (DISPLAY_PORTRAIT.height + PLACE_GAP),
    displayWidth: size.width,
    displayHeight: size.height,
  };
}

export function withPosterPlacement(
  product: ImageStudioProduct,
  products: ImageStudioProduct[]
): ImageStudioProduct {
  const landscape = isLandscapeProduct(product);
  const display = posterProductDisplaySize(product);
  const placed = nextPosterPlacement(products, landscape, display);
  return {
    ...product,
    onCanvas: product.onCanvas !== false,
    status: product.status ?? 'ready',
    x: product.x ?? placed.x,
    y: product.y ?? placed.y,
    displayWidth: product.displayWidth ?? placed.displayWidth,
    displayHeight: product.displayHeight ?? placed.displayHeight,
    naturalWidth: product.naturalWidth ?? (landscape ? 1024 : 576),
    naturalHeight: product.naturalHeight ?? (landscape ? 576 : 1024),
  };
}

export function normalizeImageStudio(raw?: Partial<ImageStudioState> | null): ImageStudioState {
  const base = emptyImageStudio();
  const placed: ImageStudioProduct[] = [];

  for (const product of raw?.products ?? []) {
    // Re-opening history must never submit another billable request.
    const restored = product.status === 'generating' ? {...product, status:'failed' as const} : product;
    placed.push(withPosterPlacement(restored, placed));
  }
  return {
    ...base,
    ...raw,
    products: placed,
    canvasGroups: cleanCanvasGroups(raw?.canvasGroups, placed),
    nextCanvasGroup: Number.isSafeInteger(raw?.nextCanvasGroup) && (raw?.nextCanvasGroup ?? 0) > 0 ? raw!.nextCanvasGroup : 1,
    currentProductId: raw?.currentProductId ?? null,
    useCanva: Boolean(raw?.useCanva),
    uploadFileName: raw?.uploadFileName,
    inputs: raw?.inputs ?? [],
    roundInputIds: (raw?.roundInputIds ?? []).filter((id) => (raw?.inputs ?? []).some((item) => item.id === id)),
    openTabIds: (raw?.openTabIds ?? []).filter((id) => (raw?.products ?? []).some((item) => item.id === id)),
    activeTab: raw?.activeTab && raw.activeTab !== 'canvas' && (raw?.openTabIds ?? []).includes(raw.activeTab)
      ? raw.activeTab
      : 'canvas',
    selectedIds: (raw?.selectedIds ?? []).filter((id) =>
      (raw?.products ?? []).some((item) => item.id === id && item.onCanvas !== false)
    ),
    useBrandColors: Boolean(raw?.useBrandColors),
    editableOutput: Boolean(raw?.editableOutput),
    skillId: raw?.skillId ?? null,
    skillName: raw?.skillName ?? null,
    // Legacy prompts must never submit a paid request after restoring a session.
    pendingAsk: null,
    pendingAsks: [],
    locateProductId: raw?.locateProductId ?? null,
    queue: [],
    brushProductId: raw?.brushProductId ?? null,
    canvasView: raw?.canvasView,
  };
}

export function matchPosterMockAssets(text: string): PosterMockAsset[] {
  const specificKv = POSTER_SERIES_KV_CANDIDATES.filter(
    (item) => item.kind !== 'kv' && item.triggers.test(text)
  );
  if (specificKv.length) return specificKv;
  const posters = POSTER_SERIES_FINISHED_POSTERS.filter((item) => item.triggers.test(text));
  if (posters.length) return posters;
  if (POSTER_SERIES_MAIN_KV.triggers.test(text) || /主视觉方案\s*A|方案\s*A/.test(text)) {
    return [POSTER_SERIES_MAIN_KV];
  }
  if (/系列海报|全套成品|成品海报套图|倒计时套图|三张成品/.test(text)) {
    return [...POSTER_SERIES_FINISHED_POSTERS];
  }
  return [];
}

export function posterMockImpliesSize(text: string): boolean {
  return (
    matchPosterMockAssets(text).length > 0 ||
    /系列海报|成品海报|倒计时|可编辑图片|生成可编辑/.test(text)
  );
}

export function matchImageStudioMock(text: string): ImageStudioProduct | null {
  const matched = matchPosterMockAssets(text)[0];
  if (!matched) return null;
  return {
    kind: matched.kind,
    title: matched.title,
    imageUrl: matched.imageUrl,
    id: `image_studio_${matched.kind}_${Date.now()}`,
    prompt: text,
    createdAt: Date.now(),
  };
}

export function createImageStudioProduct(
  text: string,
  options?: { useCanva?: boolean; uploadFileName?: string }
): ImageStudioProduct | null {
  const product = matchImageStudioMock(text);
  if (!product) return null;
  return {
    ...product,
    useCanva: Boolean(options?.useCanva),
    uploadFileName: options?.uploadFileName,
  };
}

export function posterTextHasSize(text: string): boolean {
  return /(\d+\s*[xX×*]\s*\d+)|竖版|竖向|竖屏|横版|横向|横屏|方形|尺寸|比例|\d+\s*[:：]\s*\d+|1080|1920|A4|像素/.test(
    text
  );
}

export function posterTextHasDate(text: string): boolean {
  return /\d+\s*日/.test(text);
}

export function isPosterFollowUpEdit(text: string): boolean {
  return /^(再|继续|然后|接着)|再把|再改|再放大|再调整/.test(text.trim());
}

export function posterRefIndex(text: string): number | null {
  const matched = text.match(/图\s*([1-6])(?!\d|\s*[:：])/);
  return matched ? Number(matched[1]) - 1 : null;
}

// Honor explicit output counts. Leave indirect wording and input references to Qwen.
export function posterRequestedCount(text: string, proposed = 1): number {
  const match = text.normalize('NFKC').match(/(?:生成|制作|给我|来|画|出|做|输出|出图)\s*([1-6一二两三四五六])\s*张(?!参考图|原图|素材)/);
  if (!match) return proposed;
  const numbers: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
  return numbers[match[1]] ?? Number(match[1]);
}

export function posterPrefersLandscape(text: string): boolean | null {
  const matched = matchPosterMockAssets(text);
  if (matched.length === 1) return matched[0].landscape;
  if (matched.length > 1 && matched.every((item) => item.landscape === matched[0].landscape)) {
    return matched[0].landscape;
  }
  if (/竖版|9\s*[:：]\s*16|3\s*[:：]\s*4|1080\s*[x×*]\s*1920|成品海报|倒计时/.test(text)) return false;
  if (/横版|16\s*[:：]\s*9|4\s*[:：]\s*3|主\s*KV|主视觉|1920\s*[x×*]\s*1080/.test(text)) return true;
  if (/方形|(?:^|\D)1\s*[:：]\s*1(?!\d)/.test(text)) return true;
  return null;
}

export function pickPosterMockAsset(
  text: string,
  index: number,
  existingCount: number,
  editable = false
): PosterMockAsset {
  if (editable) return POSTER_EDITABLE_MOCK;
  const matched = matchPosterMockAssets(text);
  if (matched.length) return matched[index % matched.length];
  const landscapePref = posterPrefersLandscape(text);
  const pool =
    landscapePref === true
      ? POSTER_SERIES_KV_CANDIDATES
      : landscapePref === false
        ? POSTER_SERIES_FINISHED_POSTERS
        : POSTER_MOCK_ASSETS;
  const usable = pool.length ? pool : POSTER_MOCK_ASSETS;
  return usable[(existingCount + index) % usable.length];
}

export function escapePosterXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function imageProductSvg(product: ImageStudioProduct): string {
  if (product.svgMarkup?.trim()) return product.svgMarkup;
  if (product.editable || product.kind === 'editable') return EDITABLE_POSTER_SVG;
  const landscape = isLandscapeProduct(product);
  const width = product.naturalWidth || (landscape ? 1024 : 576);
  const height = product.naturalHeight || (landscape ? 576 : 1024);
  const href = escapePosterXml(product.imageUrl);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><image data-edit-id="el-product-image" data-edit-label="海报画面" href="${href}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet"/></svg>`;
}

export function createPosterProducts(options: {
  text: string;
  count: number;
  existing: ImageStudioProduct[];
  useCanva?: boolean;
  editable?: boolean;
  useBrandColors?: boolean;
  brandPalette?: readonly string[];
  brandElements?: ImageStudioInput[];
  brandElementPlacement?: PosterPlacementBounds;
  mockOperation?: PosterMockOperation;
  sourceProductId?: string;
  titlePrefix?: string;
  titles?: string[];
  layout?: ImageStudioProduct['layout'];
  allowText?: boolean;
  originKind?: ImageStudioProduct['originKind'];
  nearProductId?: string;
  landscape?: boolean;
  sizeId?: PosterSizeId;
  dimensions?: { width: number; height: number };
}): ImageStudioProduct[] {
  const created: ImageStudioProduct[] = [];
  const now = Date.now();
  const near = options.nearProductId
    ? options.existing.find((item) => item.id === options.nearProductId)
    : undefined;
  for (let index = 0; index < options.count; index += 1) {
    const asset = {kind:'poster' as const, landscape:false, title:'海报', imageUrl:''};
    const preset = options.dimensions ? { naturalWidth: options.dimensions.width, naturalHeight: options.dimensions.height } : options.sizeId ? posterSizePreset(options.sizeId) : null;
    const landscape =
      preset
        ? preset.naturalWidth >= preset.naturalHeight
        : options.landscape ??
          (options.editable ? asset.landscape : posterPrefersLandscape(options.text) ?? asset.landscape);
    const naturalWidth = preset?.naturalWidth ?? (landscape ? 1024 : 576);
    const naturalHeight = preset?.naturalHeight ?? (landscape ? 576 : 1024);
    const display = displaySizeForNatural(naturalWidth, naturalHeight);
    const titleBase = options.titles?.[index] || options.titles?.[0] || options.titlePrefix || asset.title;
    const title = nextPosterTitle(titleBase, [...options.existing, ...created]);
    const placed = nextPosterPlacementNear(
      [...options.existing, ...created],
      landscape,
      index === 0 ? near : created[index - 1],
      display
    );
    const draft: ImageStudioProduct = {
      id: `image_studio_${asset.kind}_${now}_${index}_${Math.random().toString(36).slice(2, 7)}`,
      kind: asset.kind,
      title,
      imageUrl: asset.imageUrl,
      svgMarkup: undefined,
      prompt: options.text,
      generationPrompt: options.text,
      layout: options.layout,
      allowText: options.allowText,
      batch: options.count > 1 ? { index: index + 1, total: options.count } : undefined,
      createdAt: now + index,
      useCanva: Boolean(options.useCanva),
      editable: Boolean(options.editable),
      useBrandColors: Boolean(options.useBrandColors),
      brandPalette: options.useBrandColors && options.brandPalette?.length
        ? [...options.brandPalette]
        : undefined,
      brandElements: options.brandElements?.length
        ? options.brandElements.map((element) => ({ ...element }))
        : undefined,
      brandElementPlacement: options.brandElementPlacement,
      mockOperation: options.mockOperation,
      onCanvas: true,
      status: 'generating',
      sourceProductId: options.sourceProductId,
      originKind: options.originKind ?? (options.sourceProductId ? 'edit' : 'generate'),
      naturalWidth,
      naturalHeight,
      ...placed,
      displayWidth: display.width,
      displayHeight: display.height,
    };
    created.push(draft);
  }
  return created;
}

type PosterRgb = readonly [number, number, number];

function posterRgbFromHex(hex: string): PosterRgb | null {
  const value = /^#?([\da-f]{6})$/i.exec(hex)?.[1];
  if (!value) return null;
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function loadPosterMockImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = window.setTimeout(() => reject(new Error('Poster image timed out')), 4000);
    image.onload = () => {
      window.clearTimeout(timeout);
      resolve(image);
    };
    image.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('Poster image could not load'));
    };
    if (/^https?:\/\//i.test(src)) image.crossOrigin = 'anonymous';
    image.src = src;
  });
}

const posterLuma = (r: number, g: number, b: number) => r * 0.2126 + g * 0.7152 + b * 0.0722;

/** Local demo approximation only: harmonize saturated illustration colors, keeping
 * white text, dark areas and neutral details legible. Brand rules and image
 * synthesis proper belong to the generation service. */
function harmonizePosterMockPalette(pixels: ImageData, palette: PosterRgb[]) {
  // The demo cards put grey second for Kerendia and third for the other brands.
  const [primary, second = primary, third = second, accent = third] = palette;
  const greySecond = Math.max(...second) - Math.min(...second) < 28;
  const neutral = greySecond ? second : third;
  const secondary = greySecond ? third : second;
  const colors = [primary, secondary, neutral, accent];
  const lumas = colors.map((color) => posterLuma(...color));
  const darkSecondary = lumas[1] < lumas[0];
  const data = pixels.data;
  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] === 0) continue;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const luma = posterLuma(r, g, b);
    if (luma < 2 || luma > 244) continue;

    // Tint the blue sample's shadows and highlights separately. Keep its warm
    // details in the fourth colour and its low-saturation details in brand grey.
    const detail = darkSecondary ? (58 - luma) / 34 : (luma - 62) / 65;
    const blend = Math.max(0, Math.min(1, detail));
    const index = chroma < 20 ? 2 : r > b + 16 ? 3 : 0;
    const mix = index === 0 ? blend : 0;
    const colorLuma = lumas[index] * (1 - mix) + lumas[1] * mix;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = colors[index][channel] * (1 - mix) + secondary[channel] * mix;
      data[offset + channel] = luma <= colorLuma
        ? value * luma / Math.max(1, colorLuma)
        : value + (255 - value) * (luma - colorLuma) / Math.max(1, 255 - colorLuma);
    }
  }
}

/** Resolve a user-specified brand-element placement; the brush has priority. */
export function posterBrandPlacement(text: string, brush?: PosterPlacementBounds): PosterPlacementBounds | undefined {
  if (brush && brush.width > 0 && brush.height > 0) return brush;
  const w = .27, h = .17;
  if (/左上|左上角|top.?left/i.test(text)) return {x:.035,y:.035,width:w,height:h};
  if (/右上|右上角|top.?right/i.test(text)) return {x:1-w-.035,y:.035,width:w,height:h};
  if (/左下|左下角|bottom.?left/i.test(text)) return {x:.035,y:1-h-.035,width:w,height:h};
  if (/右下|右下角|bottom.?right/i.test(text)) return {x:1-w-.035,y:1-h-.035,width:w,height:h};
  if (/左侧|左边|left side/i.test(text)) return {x:.035,y:(1-h)/2,width:w,height:h};
  if (/右侧|右边|right side/i.test(text)) return {x:1-w-.035,y:(1-h)/2,width:w,height:h};
  if (/居中|中央|中间|center/i.test(text)) return {x:(1-w)/2,y:(1-h)/2,width:w,height:h};
  if (/底部|下方|bottom/i.test(text)) return {x:(1-w)/2,y:1-h-.035,width:w,height:h};
  if (/顶部|上方|top/i.test(text)) return {x:(1-w)/2,y:.035,width:w,height:h};
  return undefined;
}

export function posterExactDimensions(text: string): { width: number; height: number } | undefined {
  const m=text.match(/(\d{1,5})\s*[x×*]\s*(\d{1,5})/i);
  if (!m) return /A4/i.test(text) ? (/横/.test(text) ? { width: 1680, height: 1188 } : { width: 1188, height: 1680 }) : undefined;
  const width=Number(m[1]), height=Number(m[2]);
  return width>=1&&height>=1&&width<=4096&&height<=4096 ? {width,height} : undefined;
}

/** Render only the selected generation options into a local mock raster. */
export async function applyPosterMockBrandAppearance(product: ImageStudioProduct, source?: ImageStudioProduct): Promise<string> {
  if (product.editable || product.svgMarkup) return product.imageUrl;
  const palette = product.useBrandColors && !product.mockOperation
    ? (product.brandPalette ?? []).map(posterRgbFromHex).filter((color): color is PosterRgb => Boolean(color))
    : [];
  const elements = (product.brandElements ?? []).filter((element) => Boolean(element.previewUrl));
  const operation = product.mockOperation;
  if (!palette.length && !elements.length && !operation) return product.imageUrl;

  try {
    const original = await loadPosterMockImage((operation || elements.length) && source ? source.imageUrl : product.imageUrl);
    const canvas = document.createElement('canvas');
    canvas.width = product.naturalWidth || original.naturalWidth;
    canvas.height = product.naturalHeight || original.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return product.imageUrl;
    // Preserve the whole illustration, including its text, and the output size.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (operation && source) {
      const sw=source.naturalWidth || original.naturalWidth, sh=source.naturalHeight || original.naturalHeight;
      const w=canvas.width, h=canvas.height;
      // A local demonstration of content-aware sizing/expansion, using a soft
      // continuation of the original artwork rather than synthesizing new content.
      const cover=Math.max(w/original.naturalWidth,h/original.naturalHeight);
      const bw=original.naturalWidth*cover, bh=original.naturalHeight*cover;
      ctx.save(); ctx.filter='blur(12px)';
      ctx.drawImage(original,(w-bw)/2,(h-bh)/2,bw,bh); ctx.restore();
      if (operation.kind==='expand') {
        const scaledW=w/operation.scale, scaledH=h/operation.scale;
        ctx.drawImage(original,(w-scaledW)*operation.x,(h-scaledH)*operation.y,scaledW,scaledH);
      } else {
        const scale=Math.min(w/sw,h/sh), dw=sw*scale,dh=sh*scale;
        ctx.drawImage(original,(w-dw)/2,(h-dh)/2,dw,dh);
      }
    } else {
      ctx.drawImage(original, 0, 0, canvas.width, canvas.height);
    }

    if (palette.length && !(elements.length && source?.brandElements?.length)) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      harmonizePosterMockPalette(pixels, palette);
      ctx.putImageData(pixels, 0, 0);
    }

    // Brand assets are independent of brand-color selection. Draw them after
    // palette treatment so a logo or official image keeps its original colors.
    const loaded = (await Promise.all(elements.map(async (element) => {
      try {
        return await loadPosterMockImage(element.previewUrl!);
      } catch {
        return null;
      }
    }))).filter((image): image is HTMLImageElement => image !== null);
    if (loaded.length) {
      const area = product.brandElementPlacement || { x: .68, y: .035, width: .285, height: .22 };
      const aw=Math.max(1,Math.min(1-area.x,area.width)*canvas.width);
      const ah=Math.max(1,Math.min(1-area.y,area.height)*canvas.height);
      const cols=Math.min(loaded.length,4), rows=Math.ceil(loaded.length/cols);
      const gap=Math.min(aw,ah)*.035;
      const tileWidth=(aw-gap*(cols-1))/cols, tileHeight=(ah-gap*(rows-1))/rows;
      loaded.forEach((image,index)=>{
        const size=Math.min(tileWidth/image.naturalWidth,tileHeight/image.naturalHeight);
        const width=image.naturalWidth*size,height=image.naturalHeight*size;
        const x=area.x*canvas.width+(index%cols)*(tileWidth+gap)+(tileWidth-width)/2;
        const y=area.y*canvas.height+Math.floor(index/cols)*(tileHeight+gap)+(tileHeight-height)/2;
        // Keep the original image pixels/colors and aspect ratio; no tint, warp or crop.
        ctx.drawImage(image,x,y,width,height);
      });
    }

    if (!palette.length && !loaded.length && !operation) return product.imageUrl;
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    return product.imageUrl;
  }
}
