import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, History } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import type { VersionTimelineItem } from './VersionFisheyeTimeline';

export type VersionMenuItem = Omit<VersionTimelineItem, 'kind'> & {
  kind: VersionTimelineItem['kind'] | 'design';
  selected?: boolean;
  disabled?: boolean;
  cover?: string;
  /** 菜单内第二行说明：大版本的时间、页面版本的修改要求 */
  meta?: string;
};

interface VersionMenuProps {
  items: VersionMenuItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
}

const MENU_WIDTH = 288;
const MENU_MAX_HEIGHT = 420;
const GAP = 6;
const EDGE = 8;
const ITEM_SELECTOR = 'button[role="menuitemradio"]:not(:disabled)';

type MenuBox = { top: number; left: number; width: number; maxHeight: number };

/**
 * 版本切换菜单：把大版本与本页版本收进一个下拉，选中逻辑与版本时间轴一致。
 */
export function VersionMenu({ items, activeId, onSelect, ariaLabel = '版本' }: VersionMenuProps) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<MenuBox | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const menuId = `${baseId}-menu`;

  const majors = items.filter((item) => item.kind === 'major');
  const minors = items.filter((item) => item.kind === 'minor');
  const designs = items.filter((item) => item.kind === 'design');

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setBox(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(MENU_WIDTH, window.innerWidth - EDGE * 2);
    const natural = menu.scrollHeight;
    const below = window.innerHeight - rect.bottom - GAP - EDGE;
    const above = rect.top - GAP - EDGE;
    const openUp = natural > below && above > below;
    const maxHeight = Math.min(MENU_MAX_HEIGHT, Math.max(160, openUp ? above : below));
    const height = Math.min(natural, maxHeight);
    setBox({
      top: openUp ? rect.top - GAP - height : rect.bottom + GAP,
      left: Math.max(EDGE, Math.min(rect.right - width, window.innerWidth - width - EDGE)),
      width,
      maxHeight,
    });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place, items.length]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, place, close]);

  // 打开后聚焦当前选中的版本，键盘用户可直接上下切换
  useEffect(() => {
    if (!open || !box) return;
    const menu = menuRef.current;
    if (!menu || menu.contains(document.activeElement)) return;
    const target =
      menu.querySelector<HTMLButtonElement>(`${ITEM_SELECTOR}[aria-checked="true"]`) ??
      menu.querySelector<HTMLButtonElement>(ITEM_SELECTOR);
    target?.focus();
    target?.scrollIntoView({ block: 'nearest' });
  }, [open, box]);

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>(ITEM_SELECTOR) ?? []);
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (next: number) => buttons[(next + buttons.length) % buttons.length].focus();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusAt(index < 0 ? buttons.length - 1 : index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusAt(buttons.length - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close();
    }
  };

  const renderItem = (item: VersionMenuItem) => {
    const checked = item.kind === 'design' ? Boolean(item.selected) : item.id === activeId;
    return (
      <button
        key={item.id}
        type="button"
        role="menuitemradio"
        aria-checked={checked}
        disabled={item.disabled}
        className={`version-menu-item${checked ? ' is-active' : ''}`}
        title={item.title}
        onClick={() => {
          close(true);
          if (!checked) onSelect(item.id);
        }}
      >
        <span className="version-menu-check" aria-hidden>
          {checked ? <Check className="h-4 w-4" strokeWidth={2.4} /> : null}
        </span>
        {item.cover && <img className="ppt-version-menu-cover" src={item.cover} alt="" />}
        <span className="version-menu-text">
          <span className="version-menu-label">{item.label}</span>
          {item.meta ? <span className="version-menu-meta">{item.meta}</span> : null}
        </span>
      </button>
    );
  };

  return (
    <div className="version-menu">
      <Tooltip delayDuration={240} disableHoverableContent>
        <TooltipTrigger asChild>
          <button
            data-action="quiet"
            data-icon-only
            ref={triggerRef}
            type="button"
            className="version-menu-trigger ppt-toolbar-icon"
            aria-label="历史版本"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => (open ? close() : setOpen(true))}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && !open) {
                event.preventDefault();
                setOpen(true);
              }
            }}
          >
            <History size={16} strokeWidth={1.85} aria-hidden />
          </button>
        </TooltipTrigger>
        {!open && <TooltipContent side="bottom" sideOffset={5}>{designs.length ? '历史版本与设计方案' : '历史版本'}</TooltipContent>}
      </Tooltip>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className="ppt-page-more-menu overflow-menu-list version-menu-list"
              role="menu"
              aria-label={ariaLabel}
              style={{
                top: box?.top ?? 0,
                left: box?.left ?? 0,
                width: box?.width ?? MENU_WIDTH,
                maxHeight: box?.maxHeight,
                visibility: box ? 'visible' : 'hidden',
              }}
              onKeyDown={onMenuKeyDown}
            >
              {majors.length ? (
                <div role="group" aria-labelledby={`${baseId}-major`}>
                  <div id={`${baseId}-major`} className="version-menu-group-label">
                    大版本
                  </div>
                  {majors.map(renderItem)}
                </div>
              ) : null}
              {majors.length && minors.length ? <div className="ppt-page-more-sep" role="separator" /> : null}
              {minors.length ? (
                <div role="group" aria-labelledby={`${baseId}-minor`}>
                  <div id={`${baseId}-minor`} className="version-menu-group-label">
                    页面版本
                  </div>
                  {minors.map(renderItem)}
                </div>
              ) : null}
              {designs.length > 0 && (
                <>
                  {(majors.length > 0 || minors.length > 0) && <div className="ppt-page-more-sep" role="separator" />}
                  <div role="group" aria-labelledby={`${baseId}-design`}>
                    <div id={`${baseId}-design`} className="version-menu-group-label">设计方案</div>
                    {designs.map(renderItem)}
                  </div>
                </>
              )}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
