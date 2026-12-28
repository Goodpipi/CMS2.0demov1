import { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, X } from 'lucide-react';
import type { PendingAttachment } from '@/lib/posterUploads';
import '@/styles/poster-attachments.css';

type Attachment = { id: string; name: string; previewUrl?: string };

function Thumbnail({ name, url, file }: { name: string; url?: string; file?: File }) {
  const [local, setLocal] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!file || !/\.(png|jpe?g|webp)$/i.test(name) || file.size > 10 * 1024 * 1024) return;
    const src = URL.createObjectURL(file);
    setLocal(src);
    return () => URL.revokeObjectURL(src);
  }, [name, file]);
  const source = url || local;
  return <span className="poster-file-thumb">
    {source ? <>
      <img src={source} alt={name} onLoad={() => setFailed(false)} onError={() => setFailed(true)}
        style={failed ? { display: 'none' } : undefined} />
      {failed && <ImageIcon size={20} aria-label="预览暂不可用" />}
    </> : <FileText size={20} aria-hidden />}
  </span>;
}

export function SentPosterAttachments({ items }: { items?: Attachment[] }) {
  if (!items?.length) return null;
  return <div className="poster-files-sent" aria-label="本条消息的附件">
    {items.map(item => <span key={item.id} title={item.name}
      className={'poster-file-sent' + (item.previewUrl ? ' is-image' : '')}>
      <Thumbnail name={item.name} url={item.previewUrl} />
      <span className="poster-file-name">{item.name}</span>
    </span>)}
  </div>;
}

export function PosterDraftAttachments({ items, pending, remove, cancel, retry }: {
  items: Attachment[];
  pending: PendingAttachment[];
  remove: (id: string) => void;
  cancel: (id: string) => void;
  retry: (id: string) => void;
}) {
  if (!items.length && !pending.length) return null;
  return <div className="poster-files-draft" aria-label="本轮附件" aria-live="polite">
    {items.map(item => <div className="poster-file-card" key={item.id} title={item.name}>
      <Thumbnail url={item.previewUrl} name={item.name} />
      <span className="poster-file-name">{item.name}</span>
      <button type="button" aria-label={'移除附件 ' + item.name} onClick={() => remove(item.id)}><X size={14} /></button>
    </div>)}
    {pending.map(({ id, file, status, error }) =>
      <div key={id} className={'poster-file-card is-' + status} title={file.name}>
        {status !== 'failed' && <span className="poster-file-cover" aria-hidden />}
        <Thumbnail file={file} name={file.name} />
        <span className="poster-file-info">
          <span className="poster-file-name">{file.name}</span>
          <span className="poster-file-status">{error || (status === 'waiting' ? '等待上传' : '上传中…')}</span>
        </span>
        {status === 'failed' && <button type="button" onClick={() => retry(id)} aria-label={'重试上传 ' + file.name}>重试</button>}
        <button type="button" aria-label={(status === 'failed' ? '移除附件 ' : '取消上传 ') + file.name}
          onClick={() => cancel(id)}><X size={14} /></button>
      </div>)}
  </div>;
}
