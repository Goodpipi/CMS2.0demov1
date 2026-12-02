import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { isBlankPptTemplate, type PptBuiltinTemplate } from '@/app/components/pptTemplates';

export function PptTemplateThumb({ template, showBlankLabel = true }: { template: PptBuiltinTemplate; showBlankLabel?: boolean }) {
  if (isBlankPptTemplate(template)) {
    return (
      <div className="ppt-template-preview ppt-template-preview-none">
        {showBlankLabel && <span className="ppt-template-none-label">BLANK</span>}
      </div>
    );
  }
  if (template.previewUrl) {
    return (
      <div className="ppt-template-preview">
        <img src={template.previewUrl} alt="" className="ppt-template-preview-img" />
      </div>
    );
  }
  return (
    <div className="ppt-template-preview" style={{ background: template.gradient }}>
      <span className="ppt-template-accent" style={{ background: template.accent }} />
    </div>
  );
}

export function PptTemplateCardContent({ template, showDetails }: { template: PptBuiltinTemplate; showDetails: boolean }) {
  return (
    <>
      <PptTemplateThumb template={template} showBlankLabel={showDetails} />
      <strong>{template.name}</strong>
      {showDetails && <>
        <div className="small">{template.styleTag}</div>
        <div className="small ppt-template-desc">{template.description}</div>
      </>}
    </>
  );
}

interface PptTemplatePickerModalProps {
  open: boolean;
  templates: PptBuiltinTemplate[];
  selectedId: string | null;
  onClose: () => void;
  onConfirm: (templateId: string) => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
  showTemplateDetails?: boolean;
  className?: string;
}

export function PptTemplatePickerModal({
  open,
  templates,
  selectedId,
  onClose,
  onConfirm,
  title = '选择更多模板',
  description = '',
  confirmLabel = '使用此模板',
  showTemplateDetails = true,
  className,
}: PptTemplatePickerModalProps) {
  const [pickedId, setPickedId] = useState<string | null>(selectedId);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) setPickedId(selectedId);
  }, [open, selectedId]);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  const picked = templates.find((item) => item.id === pickedId) ?? null;

  return (
    <div
      className="modal-bg show material-picker-bg"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={cn('modal ppt-more-template-modal', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ppt-more-template-title"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}
      >
        <div className="ppt-more-template-head">
          <div>
            <h3 id="ppt-more-template-title">{title}</h3>
            {description ? <p>{description}</p> : null}
          </div>
          <button ref={closeButton} data-action="quiet" data-icon-only title="关闭" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        <div className="ppt-more-template-grid">
          {templates.map((tpl) => {
            const active = pickedId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                className={cn('ppt-template-card', active && 'selected')}
                onClick={() => setPickedId(tpl.id)}
              >
                <PptTemplateCardContent template={tpl} showDetails={showTemplateDetails} />
              </button>
            );
          })}
        </div>

        <div className="ppt-more-template-foot">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            data-action="primary"
            type="button"
            className="btn primary"
            disabled={!picked}
            onClick={() => picked && onConfirm(picked.id)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
