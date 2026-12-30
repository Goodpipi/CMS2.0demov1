import { useState, type ReactNode } from 'react';
import { POSTER_INPUT_DRAG, POSTER_PRODUCT_DRAG } from './PosterStudioWorkbench';
import { getLang } from '@/lib/i18n';

function transferFiles(data: DataTransfer): File[] {
  // Some clipboard implementations expose screenshots only through items.
  if (data.files.length) return Array.from(data.files);
  return Array.from(data.items)
    .filter(item => item.kind === 'file')
    .map(item => item.getAsFile())
    .filter((file): file is File => file !== null);
}

type Props = {
  children: ReactNode;
  listening: boolean;
  onFiles: (files: File[]) => void;
  onPosterDrop?: (productId: string, inputId: string) => void;
};

export function ComposerShell({ children, listening, onFiles, onPosterDrop }: Props) {
  const [draggingFiles, setDraggingFiles] = useState(false);
  const isPosterDrag = (data: DataTransfer) => onPosterDrop &&
    (data.types.includes(POSTER_PRODUCT_DRAG) || data.types.includes(POSTER_INPUT_DRAG));

  return (
    <div
      className={`compose-shell${listening ? ' is-listening' : ''}`}
      onDragOver={event => {
        const data = event.dataTransfer;
        if (isPosterDrag(data)) {
          event.preventDefault();
          return;
        }
        if (!data.types.includes('Files')) return;
        event.preventDefault();
        data.dropEffect = 'copy';
        setDraggingFiles(true);
      }}
      onDragLeave={event => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDraggingFiles(false);
      }}
      onDrop={event => {
        setDraggingFiles(false);
        const data = event.dataTransfer;
        if (isPosterDrag(data)) {
          event.preventDefault();
          onPosterDrop?.(data.getData(POSTER_PRODUCT_DRAG), data.getData(POSTER_INPUT_DRAG));
          return;
        }
        const files = transferFiles(data);
        if (!files.length && !data.types.includes('Files')) return;
        event.preventDefault();
        if (!files.length) return;
        onFiles(files);
        event.currentTarget.querySelector('textarea')?.focus({ preventScroll: true });
      }}
      onPaste={event => {
        const files = transferFiles(event.clipboardData);
        if (!files.length) return;
        event.preventDefault();
        onFiles(files);
      }}
    >
      {children}
      {draggingFiles && (
        <div className="compose-drop-hint">
          {getLang() === 'en' ? 'Drop to attach files' : '松开即可添加附件'}
        </div>
      )}
    </div>
  );
}
