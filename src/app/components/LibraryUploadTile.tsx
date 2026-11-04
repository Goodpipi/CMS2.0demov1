import { Plus } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';

export function LibraryUploadTile({
  label,
  onClick,
  media = false,
}: {
  label: string;
  onClick: () => void;
  media?: boolean;
}) {
  return (
    <button type="button" className={cn('library-upload-tile', media && 'is-media')} onClick={onClick}>
      <span className="meeting-session-add-icon" aria-hidden>
        <Plus className="h-4 w-4" strokeWidth={2.4} />
      </span>
      <strong>{label}</strong>
    </button>
  );
}
