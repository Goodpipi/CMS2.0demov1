import { WorkbenchDialog } from './WorkbenchDialog';
import type { LibraryItem } from '@/types/library';
import { MaterialContentPreview } from '@/app/components/MaterialContentPreview';

interface MaterialDetailModalProps {
  item: LibraryItem | null;
  onClose: () => void;
}

export function MaterialDetailModal({ item, onClose }: MaterialDetailModalProps) {
  if (!item) return null;

  return (
    <WorkbenchDialog label={item.title} className="modal-bg show material-detail-bg" onClose={onClose}>
      <div className="modal material-detail-modal" onClick={(e) => e.stopPropagation()}>
        <div className="material-detail-head">
          <div className={`material-detail-icon ${item.cms ? 'is-cms' : 'is-file'}`}>
            {item.cms ? 'C' : 'F'}
          </div>
          <div className="material-detail-head-text">
            <h3>{item.title}</h3>
          </div>
          <button data-action="quiet" data-icon-only title="关闭" type="button" className="material-detail-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        <div className="material-detail-preview">
          <MaterialContentPreview item={item} />
        </div>
      </div>
    </WorkbenchDialog>
  );
}
