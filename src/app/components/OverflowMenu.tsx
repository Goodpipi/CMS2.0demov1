import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

export type OverflowMenuItem =
  | { type: 'separator'; key: string }
  | { type?: 'item'; key: string; label: string; onSelect: () => void; disabled?: boolean; danger?: boolean };

interface OverflowMenuProps {
  items: OverflowMenuItem[];
  /** 触发按钮的可访问名称与悬浮提示 */
  label?: string;
  visibleLabel?: string;
  /** 菜单对齐触发按钮的哪一侧 */
  align?: 'start' | 'end';
  className?: string;
}

const MENU_WIDTH = 188;
const ITEM_HEIGHT = 36;
const SEPARATOR_HEIGHT = 9;
const MENU_PADDING = 12;
const GAP = 6;

/**
 * 工作台通用「三点」更多操作菜单。
 * 外观沿用大纲页已有的 ppt-page-more 菜单，保证全站只有一种三点菜单。
 */
export function OverflowMenu({ items, label = '更多操作', visibleLabel, align = 'end', className }: OverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const actionable = items.filter((item) => item.type !== 'separator');
  const menuHeight =
    MENU_PADDING +
    actionable.length * ITEM_HEIGHT +
    (items.length - actionable.length) * SEPARATOR_HEIGHT;

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;

    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom - GAP;
      const spaceAbove = rect.top - GAP;
      const openUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;
      const top = openUp ? rect.top - menuHeight - GAP : rect.bottom + GAP;
      const left = align === 'end' ? rect.right - MENU_WIDTH : rect.left;
      setBox({
        top: Math.max(8, Math.min(top, window.innerHeight - menuHeight - 8)),
        left: Math.max(8, Math.min(left, window.innerWidth - MENU_WIDTH - 8)),
      });
    };
    place();

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, menuHeight, align, close]);

  // 打开后把焦点交给第一个可用菜单项，保证键盘用户可直接操作
  useEffect(() => {
    if (!open || !box) return;
    const first = menuRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)');
    first?.focus();
    // 只在菜单首次出现时聚焦
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, box === null]);

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? []
    );
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      buttons[(index + 1) % buttons.length].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(index - 1 + buttons.length) % buttons.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttons[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      buttons[buttons.length - 1].focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close();
    }
  };

  return (
    <div className={`ppt-page-more overflow-menu${className ? ` ${className}` : ''}`}>
      <button
        data-action="quiet"
        data-icon-only={visibleLabel ? undefined : true}
        ref={triggerRef}
        type="button"
        className={`ppt-page-more-btn overflow-menu-trigger${open ? ' is-open' : ''}`}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {visibleLabel ? <>{visibleLabel}<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="m6 9 6 6 6-6"/></svg></> : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>}
      </button>
      {open && box
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className="ppt-page-more-menu overflow-menu-list"
              role="menu"
              aria-label={label}
              style={{ top: box.top, left: box.left, width: MENU_WIDTH }}
              onKeyDown={onMenuKeyDown}
            >
              {items.map((item) =>
                item.type === 'separator' ? (
                  <div key={item.key} className="ppt-page-more-sep" role="separator" />
                ) : (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    data-action={item.danger ? 'danger' : 'quiet'}
                    disabled={item.disabled}
                    onClick={() => {
                      close();
                      item.onSelect();
                    }}
                  >
                    {item.label}
                  </button>
                )
              )}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
