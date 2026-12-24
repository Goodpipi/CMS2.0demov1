import { DEFAULT_MODEL, POSTER_MODELS } from '../../shared/posterModels.js';

export function posterChoice(id?: string) {
  return POSTER_MODELS.find(option => option.id === id) ??
    POSTER_MODELS.find(option => option.id === DEFAULT_MODEL)!;
}



