export const POSTER_GENERATION_TIMEOUT_MS: number;
export const POSTER_CHAT_MODEL: string;
export const POSTER_CHAT_LABEL: string;
export const DEFAULT_MODEL: 'qwen-image-3.0-pro';
export const LEGACY_MODEL: 'qwen-image-2.1-turbo';
export type PosterModelId = typeof DEFAULT_MODEL | 'qwen-image-3.0' | typeof LEGACY_MODEL;
export type PosterModel = {
  id: PosterModelId;
  tier: '快速' | '均衡' | '极致';
  name: string;
  maxImages: number;
  price: string;
  info: string;
};
export const POSTER_MODELS: readonly PosterModel[];
export function planPoster(model: PosterModelId, width: number, height: number, imageCount: number): {
  model: PosterModelId; width: number; height: number;
};

