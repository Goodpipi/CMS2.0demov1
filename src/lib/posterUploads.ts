import type { ImageStudioInput } from './imageStudioMocks';
import { readDocument, removeDocument, saveDocument } from './posterFiles';
import { savePosterFile } from './livePoster';

export type PendingAttachment = {
  id: string;
  file: File;
  favoriteId?: number;
  status: 'waiting' | 'uploading' | 'failed';
  error?: string;
};

export function messageAttachments(items: ImageStudioInput[] = []) {
  return items.filter(item => item.kind !== 'brand-element').map(({ id, name, previewUrl }) =>
    ({ id, name, previewUrl }));
}

async function prepare(task: string, id: string, file: File, signal: AbortSignal): Promise<ImageStudioInput> {
  const name = file.name;
  if (file.size > 10 * 1024 * 1024) throw new Error('附件超过 10 MB，请压缩后重选。');
  if (!file.size) throw new Error('文件为空，请重新选择。');
  if (/\.(txt|md|csv|docx)$/i.test(name)) {
    const text = await readDocument(file);
    signal.throwIfAborted();
    await saveDocument(task, id, file);
    if (signal.aborted) await removeDocument(task, id).catch(() => {});
    return { id, name, document: true, summary: text.slice(0, 160) };
  }
  const mime = /\.png$/i.test(name) ? 'image/png' : /\.jpe?g$/i.test(name) ? 'image/jpeg'
    : /\.webp$/i.test(name) ? 'image/webp' : '';
  if (!mime) throw new Error('请使用 PNG、JPG、WebP、DOCX、TXT、MD 或 CSV 文件。');
  // Some Windows file pickers leave the MIME type empty. The server still checks the bytes.
  const body = file.type === mime ? file : file.slice(0, file.size, mime);
  const { imageUrl, width, height } = await savePosterFile(body, task, signal);
  return { id, name, previewUrl: imageUrl, width, height };
}

// Only ready inputs enter the persisted task. A new selection always appends to
// the live list, even when a previous picker batch is still being processed.
export function createPosterUploads(task: string, ready: (input: ImageStudioInput) => void,
  onError: (error: unknown) => void, upload = prepare, timeoutMs = 60_000) {
  let rows: PendingAttachment[] = [];
  let active: AbortController | undefined;
  const listeners = new Set<() => void>();
  function update(next: PendingAttachment[]) {
    rows = next;
    listeners.forEach(notify => notify());
  }
  function run() {
    const row = rows.find(item => item.status === 'waiting');
    if (!row || active) return;
    const controller = new AbortController();
    active = controller;
    update(rows.map(item => item === row ? { ...row, status: 'uploading' } : item));
    function finish(error?: string) {
      clearTimeout(timer);
      active = undefined;
      update(error ? rows.map(item => item.id === row!.id ? { ...item, status: 'failed', error } : item)
        : rows.filter(item => item.id !== row!.id));
      run();
    }
    const timer = setTimeout(() => {
      controller.abort();
      finish('上传超时，请重试。');
    }, timeoutMs);
    upload(task, row.id, row.file, controller.signal).then(input => {
      if (controller.signal.aborted) return;
      ready(row.favoriteId == null ? input : { ...input, favoriteId: row.favoriteId });
      finish();
    }).catch(error => {
      if (controller.signal.aborted) return;
      finish(error instanceof Error && error.message ? error.message : '附件上传失败，请重试。');
      onError(error);
    });
    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  }
  return {
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    snapshot: () => rows,
    add(files: (File | { file: File; favoriteId: number })[]) {
      const additions = files.map(entry => ({
        id: 'input_' + crypto.randomUUID(), status: 'waiting' as const,
        ...('favoriteId' in entry ? entry : { file: entry }),
      }));
      update([...rows, ...additions]);
      run();
    },
    remove(id: string) {
      if (rows.some(item => item.id === id && item.status === 'uploading')) {
        active?.abort();
        active = undefined;
      }
      update(rows.filter(item => item.id !== id));
      run();
    },
    retry(id: string) {
      const item = rows.find(row => row.id === id && row.status === 'failed');
      if (!item) return;
      // A timed-out document write may still finish. Give the retry its own storage key.
      update(rows.map(row => row === item
        ? { ...item, id: 'input_' + crypto.randomUUID(), status: 'waiting', error: undefined } : row));
      run();
    },
    clear() {
      active?.abort();
      active = undefined;
      update([]);
    },
  };
}
