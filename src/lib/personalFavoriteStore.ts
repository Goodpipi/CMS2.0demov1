import type { LibraryItem } from '@/types/library';
import { getMaterialPreview } from './materialContent';
import { isMaterialExpired, materialFormatLabel } from './libraryUtils';
import type { ImageStudioProduct } from './imageStudioMocks';
import type { TaskProduct } from './products';
import { posterBrandGuideline } from './posterBrandGuidelines';
import { encodePoster, posterFilename, posterPixels } from './posterBitmap';

// A favourite owns its copy independently of the originating task's temporary URL.
type StoredFavorite = { item: LibraryItem; image?: Blob };
const table = 'favorites';

async function request<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('cms-personal-favorites', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(table);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(table, mode);
      const result = action(tx.objectStore(table));
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

const itemKey = (item: LibraryItem) => item.posterProductId
  ? ['poster', item.posterTaskId!, item.posterProductId]
  : item.cms ? ['cms', item.brand || '', item.title] : ['local', item.id];

export async function saveFavorite(item: LibraryItem, image?: Blob) {
  await request('readwrite', store => store.put({ item, image } satisfies StoredFavorite, itemKey(item)));
}

export async function removeFavorite(item: LibraryItem) {
  await request('readwrite', store => store.delete(itemKey(item)));
}

export async function readFavorites(): Promise<LibraryItem[]> {
  const saved: StoredFavorite[] = await request('readonly', store => store.getAll());
  return saved.map(({ item, image }) => image ? { ...item, contentUrl: URL.createObjectURL(image) } : item);
}

export function posterFavoriteBrand(product: TaskProduct | null, fallback: string) {
  if (!product || product.id === 'other') return fallback;
  return posterBrandGuideline(product)?.product.name || product.name.trim() || fallback;
}

export async function addPosterFavorite(source: ImageStudioProduct, task: string, brand: string) {
  const { canvas } = await posterPixels(source.imageUrl, task);
  try {
    const image = await encodePoster(canvas);
    const now = Date.now();
    const item: LibraryItem = {
      id: now * 1000 + Math.floor(Math.random() * 1000), addedAt: now, title: source.title,
      brand, posterProductId: source.id, posterTaskId: task,
      cat: '参考知识', meta: '海报收藏 · PNG · ' + canvas.width + ' × ' + canvas.height,
      fileName: posterFilename(source.title, true), cms: false, def: false, referenced: false,
      contentType: 'image', mimeType: 'image/png',
    };
    await saveFavorite(item, image);
    return { ...item, contentUrl: URL.createObjectURL(image) };
  } finally { canvas.width = 0; }
}

// Only use media owned by the local library. A thumbnail must never replace a full image.
export function favoriteAttachmentKind(item: LibraryItem) {
  if (isMaterialExpired(item)) return 'expired';
  const format = materialFormatLabel(item);
  if (format === '图片') return item.contentUrl ? 'image' : 'unavailable';
  if (item.contentType === 'pdf' && !item.contentText) return 'unavailable';
  if (item.contentText?.startsWith('[Office 文档预览]')) {
    return format === 'PPT' && item.thumbnailUrl ? 'cover' : 'unavailable';
  }
  return 'text';
}

export async function favoriteAttachment(item: LibraryItem) {
  const kind = favoriteAttachmentKind(item);
  const title = item.fileName || item.title;
  if (kind === 'image' || kind === 'cover') {
    const url = kind === 'cover' ? item.thumbnailUrl : item.contentUrl;
    if (url && /^(blob:|data:image\/|\/image-templates\/[\w-]+\.(?:png|jpe?g|webp)$)/i.test(url)) {
      const response = await fetch(url);
      if (response.ok) {
        const blob = await response.blob();
        const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp'
          : /^image\/jpe?g$/i.test(blob.type) ? 'jpg' : '';
        if (ext) {
          const base = kind === 'cover' ? item.title + ' · 首页' : title.replace(/\.(png|jpe?g|webp)$/i, '');
          return { favoriteId: item.id, file: new File([blob], base + '.' + ext, { type: blob.type }) };
        }
      }
    }
  } else if (kind === 'text') {
    const preview = getMaterialPreview(item);
    const text = item.contentText?.trim() || (preview.kind === 'text' ? preview.text.trim() : '');
    if (text) {
      const name = title.replace(/\.(docx?|pptx?|pdf|txt)$/i, '') + '.txt';
      return { favoriteId: item.id, file: new File([text], name, { type: 'text/plain' }) };
    }
  }
  throw new Error('无法读取「' + title + '」，请重新选择。');
}
