import { useEffect, useState } from 'react';

interface LibraryUploadDialogProps<T> {
  open: boolean;
  title: string;
  hint: string;
  accept: string;
  requireName?: boolean;
  onClose: () => void;
  validate: (file: File) => Promise<T | string>;
  onCommit: (result: T, name: string) => void;
}

export function LibraryUploadDialog<T extends { defaultName?: string }>({
  open,
  title,
  hint,
  accept,
  requireName = false,
  onClose,
  validate,
  onCommit,
}: LibraryUploadDialogProps<T>) {
  const [fileName, setFileName] = useState('');
  const [name, setName] = useState('');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFileName('');
    setName('');
    setResult(null);
    setError('');
    setChecking(false);
  }, [open]);

  if (!open) return null;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setChecking(true);
    setError('');
    setResult(null);
    setFileName(file.name);
    const next = await validate(file);
    setChecking(false);
    if (typeof next === 'string') {
      setError(next);
      setName('');
      return;
    }
    setResult(next);
    setName(next.defaultName || file.name.replace(/\.[^.]+$/, ''));
    if (!requireName) onCommit(next, next.defaultName || file.name.replace(/\.[^.]+$/, ''));
  };

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal confirm-modal library-upload-modal" role="dialog" aria-modal="true" aria-labelledby="library-upload-title">
        <h3 id="library-upload-title">{title}</h3>
        <p className="confirm-modal-message">{hint}</p>
        <label className="library-upload-file">
          <span>{fileName || '选择文件'}</span>
          <input
            type="file"
            accept={accept}
            aria-label={title}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void onFile(file);
            }}
          />
        </label>
        {checking ? <p className="library-upload-status">正在校验…</p> : null}
        {error ? (
          <p className="library-upload-error" role="alert">
            {error}
          </p>
        ) : null}
        {requireName && result ? (
          <label className="library-upload-name">
            <span>幻灯页名称</span>
            <input
              className="input"
              value={name}
              aria-label="幻灯页名称"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        ) : null}
        <div className="quick-row confirm-modal-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          {requireName ? (
            <button
              data-action="primary"
              type="button"
              className="btn primary"
              disabled={!result || checking}
              onClick={() => {
                if (!result) return;
                onCommit(result, name.trim() || result.defaultName || fileName.replace(/\.[^.]+$/, ''));
              }}
            >
              确认上传
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
