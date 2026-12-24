// The model ID is part of the individual image request, never the shared credential.
export const POSTER_GENERATION_TIMEOUT_MS = 10 * 60_000;
export const POSTER_CHAT_MODEL = 'qwen3.7-plus';
export const POSTER_CHAT_LABEL = '千问 3.7 Plus';
export const DEFAULT_MODEL = 'qwen-image-3.0-pro';
export const LEGACY_MODEL = 'qwen-image-2.1-turbo';

export const POSTER_MODELS = [
  { id: LEGACY_MODEL, tier: '快速', name: '2.1 Turbo', maxImages: 10, price: '¥0.10 / 张', info: '输入图片免费' },
  { id: 'qwen-image-3.0', tier: '均衡', name: '3.0', maxImages: 3, price: '¥0.18 / 张', info: '1K、2K 同价' },
  { id: DEFAULT_MODEL, tier: '极致', name: '3.0 Pro', maxImages: 3, price: '1K ¥0.25 / 张', info: '2K ¥0.50 / 张' },
];

function invalid(message) { throw Object.assign(new Error(message), { status: 400 }); }

export function planPoster(model, width, height, imageCount) {
  const choice = POSTER_MODELS.find(option => option.id === model);
  if (!choice) invalid('未知的海报模型，请重新选择。');
  if (!Number.isSafeInteger(imageCount) || imageCount < 0 || imageCount > choice.maxImages) {
    invalid(choice.tier + '模式最多可输入 ' + choice.maxImages + ' 张图片（含编辑原图）。' +
      (choice.maxImages < 10 ? '请减少图片或改用快速模式。' : '请减少图片数量。'));
  }
  if (![width, height].every(n => Number.isSafeInteger(n) && n > 0)) {
    invalid('海报宽度和高度应为正整数。');
  }
  if (Math.max(width, height) > Math.min(width, height) * 8) {
    invalid('海报宽高比需在 1:8 到 8:1 之间。');
  }
  // Only enforce the provider's pixel and aspect ratio ranges. No cost cutoff.
  const area = width * height;
  const scale = Math.sqrt(Math.min(2048 ** 2, Math.max(512 ** 2, area)) / area);
  const round = scale > 1 ? Math.ceil : Math.floor;
  const w = round(width * scale);
  const h = round(height * scale);
  return { model, width: Math.min(w, h * 8), height: Math.min(h, w * 8) };
}

