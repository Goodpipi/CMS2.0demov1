import type { ImageStudioProduct, ImageStudioState } from './imageStudioMocks';

export interface PosterCanvasGroup {
  id: string;
  name: string;
  memberIds: string[];
}

export type CanvasPoint = { x: number; y: number };
type Box = { left: number; top: number; right: number; bottom: number };

export function posterBounds(items: ImageStudioProduct[]): Box {
  return {
    left: Math.min(...items.map(p => p.x ?? 0)),
    top: Math.min(...items.map(p => p.y ?? 0)),
    right: Math.max(...items.map(p => (p.x ?? 0) + (p.displayWidth ?? 180))),
    bottom: Math.max(...items.map(p => (p.y ?? 0) + (p.displayHeight ?? 180))),
  };
}

export function marqueeBounds(start: CanvasPoint, end: CanvasPoint): Box {
  return {
    left: Math.min(start.x, end.x), top: Math.min(start.y, end.y),
    right: Math.max(start.x, end.x), bottom: Math.max(start.y, end.y),
  };
}

// A poster belongs to at most one group. Invisible cards and singletons
// should never survive a remove, regroup, or restoration of an old task.
export function cleanCanvasGroups(groups: PosterCanvasGroup[] | undefined, products: ImageStudioProduct[]) {
  const available = new Set(products.filter(p => p.onCanvas !== false && p.status === 'ready').map(p => p.id));
  const result: PosterCanvasGroup[] = [];
  if (!Array.isArray(groups)) return result;
  for (const group of groups) {
    if (!group?.id || !Array.isArray(group.memberIds) || result.some(g => g.id === group.id)) continue;
    const memberIds = [...new Set(group.memberIds.filter(id => available.has(id)))];
    if (memberIds.length < 2) continue;
    memberIds.forEach(id => available.delete(id));
    result.push({ ...group, memberIds });
  }
  return result;
}

export function expandCanvasGroups(ids: string[], groups: PosterCanvasGroup[]) {
  const lookup = new Map<string, string[]>();
  for (const group of groups) {
    for (const id of group.memberIds) lookup.set(id, group.memberIds);
  }
  return [...new Set(ids.flatMap(id => lookup.get(id) ?? [id]))];
}

export function marqueeSelection(
  box: Box, products: ImageStudioProduct[], groups: PosterCanvasGroup[], keep: string[] = []
) {
  const hit = products.filter(p => {
    if (p.onCanvas === false || p.status !== 'ready') return false;
    const x = p.x ?? 0, y = p.y ?? 0;
    return x < box.right && x + (p.displayWidth ?? 180) > box.left &&
      y < box.bottom && y + (p.displayHeight ?? 180) > box.top;
  });
  return [...new Set([...keep, ...expandCanvasGroups(hit.map(p => p.id), groups)])];
}

export function toggleCanvasSelection(ids: string[], members: string[]) {
  return members.every(id => ids.includes(id))
    ? ids.filter(id => !members.includes(id))
    : [...new Set([...ids, ...members])];
}

export function groupCanvasSelection(state: ImageStudioState, groupId: string): ImageStudioState {
  const groups = cleanCanvasGroups(state.canvasGroups, state.products);
  const ready = new Set(state.products.filter(p => p.onCanvas !== false && p.status === 'ready').map(p => p.id));
  const memberIds = expandCanvasGroups(state.selectedIds.filter(id => ready.has(id)), groups);
  if (memberIds.length < 2) return state;
  const selected = new Set(memberIds);
  let number = state.nextCanvasGroup ?? 1;
  while (groups.some(g => g.name === '组合' + number)) number++;
  const group = { id: groupId, name: '组合' + number, memberIds };
  return {
    ...state, selectedIds: memberIds, autoSelected: false, nextCanvasGroup: number + 1,
    canvasGroups: [...groups.filter(g => !g.memberIds.some(id => selected.has(id))), group],
  };
}
