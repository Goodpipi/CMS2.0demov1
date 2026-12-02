import { useId, useLayoutEffect, useRef } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  preferredAction?: 'confirm' | 'cancel';
  onConfirm: () => void;
  onCancel: () => void;
  onDismiss?: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = '确定',
  cancelLabel = '取消',
  danger = false,
  preferredAction = 'confirm',
  onConfirm,
  onCancel,
  onDismiss,
}: ConfirmModalProps) {
  const titleId = useId();
  const firstButton = useRef<HTMLButtonElement>(null);
  const lastButton = useRef<HTMLButtonElement>(null);
  const preferCancel = preferredAction === 'cancel';
  const close = useRef(onDismiss ?? onCancel);
  close.current = onDismiss ?? onCancel;
  useLayoutEffect(() => {
    if (!open) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = firstButton.current;
    const last = lastButton.current;
    (preferCancel ? last : first)?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }
      if (event.key === 'Tab') {
        const target = event.shiftKey ? first : last;
        if (document.activeElement === target || !first?.parentElement?.contains(document.activeElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    };
    document.addEventListener('keydown', keydown, true);
    return () => {
      document.removeEventListener('keydown', keydown, true);
      if (trigger?.isConnected) trigger.focus({ preventScroll:true });
    };
  }, [open, preferCancel]);
  if (!open) return null;

  const cancel = {
    label: cancelLabel,
    action: preferCancel ? 'primary' : 'quiet',
    onClick: onCancel,
  };
  const confirm = {
    label: confirmLabel,
    action: danger ? 'danger' : preferCancel ? 'secondary' : 'primary',
    onClick: onConfirm,
  };
  const [first, last] = preferCancel ? [confirm, cancel] : [cancel, confirm];

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close.current();
      }}
    >
      <div className="modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={titleId + '-message'}>
        <h3 id={titleId}>{title}</h3>
        <p id={titleId + '-message'} className="confirm-modal-message">{message}</p>
        <div className="quick-row confirm-modal-actions">
          <button ref={firstButton} type="button" data-action={first.action} className="btn" onClick={first.onClick}>
            {first.label}
          </button>
          <button ref={lastButton} type="button" data-action={last.action} className="btn" onClick={last.onClick}>
            {last.label}
          </button>
        </div>
      </div>
    </div>
  );
}
