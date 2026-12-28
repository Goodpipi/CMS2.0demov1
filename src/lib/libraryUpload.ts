import { readZip, type ZipEntry } from '@/lib/zipRead';

export const LIBRARY_MAX_BYTES = 100 * 1024 * 1024;

export const LIBRARY_UPLOAD_ERRORS = {
  size: '不能超过 100M',
  parse: '上传文件无法解析，请重新上传',
  image: '图片资源引用失败，请检查后重新上传',
  directory: '上传文件目录不完整，请检查后重新上传',
  singleSlide: '请上传仅包含一页的 PPTX',
} as const;

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg)$/i;

export interface PackageAsset {
  name: string;
  description: string;
  ratio: string;
  previewUrl: string;
  slideUrls: string[];
}

function extension(name: string): string {
  return name.split('.').pop()?.toLowerCase() || '';
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '') || fileName;
}

export function assertUploadSize(file: File): string | null {
  if (file.size > LIBRARY_MAX_BYTES) return LIBRARY_UPLOAD_ERRORS.size;
  if (file.size <= 0) return LIBRARY_UPLOAD_ERRORS.parse;
  return null;
}

function isImage(name: string, data: Uint8Array): boolean {
  const ext = extension(name);
  if (!data.length) return false;
  if (ext === 'svg') {
    const text = new TextDecoder().decode(data.subarray(0, 240)).trim().toLowerCase();
    return text.startsWith('<svg') || text.startsWith('<?xml') || text.startsWith('<!doctype');
  }
  if (ext === 'png') return data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
  if (ext === 'jpg' || ext === 'jpeg') return data[0] === 0xff && data[1] === 0xd8;
  if (ext === 'gif') return data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46;
  if (ext === 'webp') {
    return data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46 && data.length > 12;
  }
  return false;
}

function mime(name: string): string {
  const ext = extension(name);
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  return 'application/octet-stream';
}

function blobUrl(name: string, data: Uint8Array): string {
  return URL.createObjectURL(new Blob([data], { type: mime(name) }));
}

function findEntry(entries: ZipEntry[], predicate: (name: string) => boolean): ZipEntry | undefined {
  return entries.find((entry) => predicate(entry.name.toLowerCase()));
}

function resolveEntry(entries: ZipEntry[], ref: string): ZipEntry | undefined {
  const target = ref.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '').toLowerCase();
  return (
    entries.find((entry) => entry.name.toLowerCase() === target) ||
    entries.find((entry) => entry.name.toLowerCase().endsWith(`/${target}`))
  );
}

function readManifest(entries: ZipEntry[]): { manifest?: Record<string, unknown>; error?: string } {
  const entry = entries
    .filter((item) => item.name.toLowerCase() === 'manifest.json' || item.name.toLowerCase().endsWith('/manifest.json'))
    .sort((a, b) => a.name.length - b.name.length)[0];
  if (!entry) return { error: LIBRARY_UPLOAD_ERRORS.directory };
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(entry.data).replace(/^\uFEFF/, ''));
  } catch {
    return { error: LIBRARY_UPLOAD_ERRORS.parse };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: LIBRARY_UPLOAD_ERRORS.parse };
  return { manifest: parsed as Record<string, unknown> };
}

function referencedImagePaths(manifest: Record<string, unknown>): string[] {
  const refs: string[] = [];
  if (typeof manifest.preview === 'string') refs.push(manifest.preview);
  if (typeof manifest.cover === 'string') refs.push(manifest.cover);
  if (Array.isArray(manifest.images)) {
    manifest.images.forEach((item) => {
      if (typeof item === 'string') refs.push(item);
    });
  }
  return refs.map((item) => item.trim()).filter(Boolean);
}

function checkReferences(entries: ZipEntry[], manifest: Record<string, unknown>): string | null {
  for (const ref of referencedImagePaths(manifest)) {
    const entry = resolveEntry(entries, ref);
    if (!entry || !IMAGE_EXT.test(entry.name) || !isImage(entry.name, entry.data)) return LIBRARY_UPLOAD_ERRORS.image;
  }
  return null;
}

function packageFrom(manifest: Record<string, unknown>, images: ZipEntry[], fallbackRatio: string): PackageAsset | string {
  const name = typeof manifest.name === 'string' ? manifest.name.trim() : '';
  if (!name) return LIBRARY_UPLOAD_ERRORS.directory;
  const urls = images.map((entry) => blobUrl(entry.name, entry.data));
  return {
    name,
    description: typeof manifest.description === 'string' && manifest.description.trim() ? manifest.description.trim() : '本地上传',
    ratio: typeof manifest.ratio === 'string' && manifest.ratio.trim() ? manifest.ratio.trim() : fallbackRatio,
    previewUrl: urls[0],
    slideUrls: urls,
  };
}

async function entriesOf(file: File): Promise<ZipEntry[] | string> {
  const sizeError = assertUploadSize(file);
  if (sizeError) return sizeError;
  if (!file.name.toLowerCase().endsWith('.zip')) return LIBRARY_UPLOAD_ERRORS.parse;
  try {
    return await readZip(await file.arrayBuffer());
  } catch {
    return LIBRARY_UPLOAD_ERRORS.parse;
  }
}

function slideImages(entries: ZipEntry[]): ZipEntry[] {
  return entries
    .filter((entry) => /(^|\/)slides\/[^/]+$/i.test(entry.name) && IMAGE_EXT.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function infographicImages(entries: ZipEntry[]): ZipEntry[] {
  const nested = entries.filter((entry) => /(^|\/)images\/[^/]+$/i.test(entry.name) && IMAGE_EXT.test(entry.name));
  const preview = entries.filter((entry) => /(^|\/)preview\.(png|jpe?g|webp|svg)$/i.test(entry.name));
  return [...preview, ...nested].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export async function validatePptTemplatePackage(file: File): Promise<PackageAsset | string> {
  const entries = await entriesOf(file);
  if (typeof entries === 'string') return entries;
  const manifestResult = readManifest(entries);
  if (manifestResult.error || !manifestResult.manifest) return manifestResult.error || LIBRARY_UPLOAD_ERRORS.parse;
  const refError = checkReferences(entries, manifestResult.manifest);
  if (refError) return refError;
  const images = slideImages(entries);
  if (!images.length || images.some((entry) => !isImage(entry.name, entry.data))) {
    return images.length ? LIBRARY_UPLOAD_ERRORS.image : LIBRARY_UPLOAD_ERRORS.directory;
  }
  return packageFrom(manifestResult.manifest, images, '16:9');
}

export async function validateInfographicTemplatePackage(file: File): Promise<PackageAsset | string> {
  const entries = await entriesOf(file);
  if (typeof entries === 'string') return entries;
  const manifestResult = readManifest(entries);
  if (manifestResult.error || !manifestResult.manifest) return manifestResult.error || LIBRARY_UPLOAD_ERRORS.parse;
  const refError = checkReferences(entries, manifestResult.manifest);
  if (refError) return refError;
  const images = infographicImages(entries);
  if (!images.length || images.some((entry) => !isImage(entry.name, entry.data))) {
    return images.length ? LIBRARY_UPLOAD_ERRORS.image : LIBRARY_UPLOAD_ERRORS.directory;
  }
  return packageFrom(manifestResult.manifest, images, '一图读懂');
}

export async function validateImageFile(file: File, allowSvg: boolean): Promise<{ title: string; previewUrl: string; format: string } | string> {
  const sizeError = assertUploadSize(file);
  if (sizeError) return sizeError;
  const ext = extension(file.name);
  const allowed = allowSvg ? ['png', 'jpg', 'jpeg', 'webp', 'svg'] : ['png', 'jpg', 'jpeg', 'webp'];
  if (!allowed.includes(ext)) return LIBRARY_UPLOAD_ERRORS.parse;
  const data = new Uint8Array(await file.arrayBuffer());
  if (!isImage(file.name, data)) return LIBRARY_UPLOAD_ERRORS.parse;
  return {
    title: baseName(file.name),
    previewUrl: blobUrl(file.name, data),
    format: ext.toUpperCase(),
  };
}

export async function validateSingleSlidePptx(file: File): Promise<{ defaultName: string } | string> {
  const sizeError = assertUploadSize(file);
  if (sizeError) return sizeError;
  if (!file.name.toLowerCase().endsWith('.pptx')) return LIBRARY_UPLOAD_ERRORS.parse;
  let entries: ZipEntry[];
  try {
    entries = await readZip(await file.arrayBuffer());
  } catch {
    return LIBRARY_UPLOAD_ERRORS.parse;
  }
  const slides = entries.filter((entry) => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.name));
  if (slides.length === 0) return LIBRARY_UPLOAD_ERRORS.parse;
  if (slides.length !== 1) return LIBRARY_UPLOAD_ERRORS.singleSlide;
  return { defaultName: baseName(file.name) };
}

export type KnowledgeUploadKind = 'strategy' | 'literature' | 'knowledge' | 'personal';

const KNOWLEDGE_ACCEPT: Record<KnowledgeUploadKind, string[]> = {
  strategy: ['pdf', 'ppt', 'pptx', 'docx'],
  literature: ['pdf'],
  knowledge: ['pdf', 'docx', 'pptx', 'png', 'jpg', 'jpeg'],
  personal: ['pdf', 'docx', 'pptx', 'png', 'jpg', 'jpeg'],
};

export function knowledgeAccept(category: KnowledgeUploadKind): string {
  return KNOWLEDGE_ACCEPT[category].map((ext) => `.${ext}`).join(',');
}

export async function validateKnowledgeFile(
  file: File,
  category: KnowledgeUploadKind
): Promise<{ title: string; format: string; pptxEntries?: ZipEntry[] } | string> {
  const sizeError = assertUploadSize(file);
  if (sizeError) return sizeError;
  const ext = extension(file.name);
  if (!KNOWLEDGE_ACCEPT[category].includes(ext)) return LIBRARY_UPLOAD_ERRORS.parse;
  const data = new Uint8Array(await file.arrayBuffer());
  if (ext === 'pdf') {
    const head = new TextDecoder().decode(data.subarray(0, 5));
    if (!head.startsWith('%PDF')) return LIBRARY_UPLOAD_ERRORS.parse;
  } else if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
    if (!isImage(file.name, data)) return LIBRARY_UPLOAD_ERRORS.parse;
  } else if (ext === 'pptx' || ext === 'docx' || ext === 'ppt') {
    if (ext === 'ppt') return { title: baseName(file.name), format: 'PPT' };
    try {
      const entries = await readZip(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
      if (!findEntry(entries, (name) => name === '[content_types].xml')) return LIBRARY_UPLOAD_ERRORS.parse;
      if (ext === 'pptx' && category === 'personal') {
        return { title: baseName(file.name), format: 'PPTX', pptxEntries: entries };
      }
    } catch {
      return LIBRARY_UPLOAD_ERRORS.parse;
    }
  }
  const format = ext === 'jpeg' ? 'JPG' : ext.toUpperCase();
  return { title: baseName(file.name), format };
}
