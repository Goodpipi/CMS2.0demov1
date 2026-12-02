import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export function workspacePaneColumns({
  chatWidth = null,
  contextWidth = null,
  swapped,
  twoPane,
  contextOpen,
  previewCollapsed = false,
  chatCollapsed = false,
}: {
  chatWidth?: number | null;
  contextWidth?: number | null;
  swapped: boolean;
  twoPane: boolean;
  contextOpen: boolean;
  previewCollapsed?: boolean;
  chatCollapsed?: boolean;
}): string {
  if (twoPane) {
    const preview = previewCollapsed ? '56px' : 'minmax(300px, 72fr)';
    const chat = chatCollapsed ? '56px' : chatWidth
      ? `min(${Math.round(chatWidth)}px, calc(100% - ${previewCollapsed ? 56 : 300}px - var(--wb-grid-gap)))`
      : 'minmax(260px, 28fr)';
    return swapped ? `${chat} ${preview}` : `${preview} ${chat}`;
  }

  const context = !contextOpen ? '56px' : contextWidth ? `min(${Math.round(contextWidth)}px, calc(100% - ${(previewCollapsed ? 56 : 300) + (chatCollapsed ? 56 : 260)}px - 2 * var(--wb-grid-gap)))` : 'minmax(180px, 18fr)';
  let preview: string;
  let chat: string;
  if (previewCollapsed && chatCollapsed) {
    preview = '56px';
    chat = '56px';
  } else if (previewCollapsed) {
    preview = '56px';
    chat = 'minmax(0, 27fr)';
  } else if (chatCollapsed) {
    preview = 'minmax(0, 55fr)';
    chat = '56px';
  } else if (chatWidth) {
    preview = 'minmax(300px, 55fr)';
    chat = `min(${Math.round(chatWidth)}px, calc(100% - 300px - 2 * var(--wb-grid-gap) - ${contextWidth || !contextOpen ? context : "180px"}))`;
  } else {
    preview = 'minmax(300px, 55fr)';
    chat = 'minmax(260px, 27fr)';
  }
  return swapped ? `${context} ${chat} ${preview}` : `${context} ${preview} ${chat}`;
}

type PaneSize = { left: number; width: number; min: number; max: number; direction: number };
type SplitProps = {
  active: boolean;
  layoutKey: string;
  swapped: boolean;
  onWidthChange: (width: number) => void;
  chatWidth?: number | null;
  contextWidth?: number | null;
  previewCollapsed?: boolean;
  chatCollapsed?: boolean;
  onSwap?: () => void;
};

function readPane(root: HTMLElement, isContext: boolean, manualChat: number | null): PaneSize | null {
  const context = root.querySelector(':scope > .context-sidebar');
  const chat = root.querySelector(':scope > .wpanel.chat');
  const preview = root.querySelector(':scope > .wpanel.right');
  if (!chat || !preview || (isContext && !context)) return null;

  const contextBox = context?.getBoundingClientRect();
  const chatBox = chat.getBoundingClientRect();
  const previewBox = preview.getBoundingClientRect();
  const pane = isContext ? contextBox : chatBox;
  if (!pane?.width || !previewBox.width || !chatBox.width) return null;
  const rootBox = root.getBoundingClientRect();
  const css = getComputedStyle(root);
  const gap = Number.parseFloat(css.columnGap) || 0;
  const usable = root.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - (context ? 2 : 1) * gap;
  const minPreview = preview.classList.contains('collapsed') ? 56 : 300;
  const minOther = isContext
    ? chat.classList.contains('collapsed') ? 56 : manualChat && minPreview !== 56 ? chatBox.width : 260
    : contextBox?.width ?? 0;
  const min = isContext ? 180 : 260;
  const direction = isContext || chatBox.left < previewBox.left ? 1 : -1;
  return {
    left: (direction === 1 ? pane.right + gap / 2 : pane.left - gap / 2) - rootBox.left,
    width: Math.round(pane.width), min, max: Math.max(min, Math.floor(usable - minPreview - minOther)), direction,
  };
}

function PaneSplit({ active, layoutKey, swapped, onWidthChange, onSwap, chatWidth = null, contextWidth = null, previewCollapsed, chatCollapsed }: SplitProps) {
  const handle = useRef<HTMLDivElement>(null);
  const isContext = !onSwap;
  const [pane, setPane] = useState<PaneSize | null>(null);
  const drag = useRef<{ id: number; startX: number; size: PaneSize; width: number; original: string; root: HTMLElement } | null>(null);

  useLayoutEffect(() => {
    const root = handle.current?.parentElement;
    if (!active || !root) return;
    const measure = () => setPane(readPane(root, isContext, chatWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.querySelectorAll(':scope > .wpanel').forEach(node => observer.observe(node));
    return () => {
      observer.disconnect();
      if (drag.current) {
        root.style.gridTemplateColumns = drag.current.original;
        root.classList.remove('is-pane-resizing');
        drag.current = null;
      }
    };
  }, [active, layoutKey, isContext, chatWidth]);

  function changeWidth(root: HTMLElement, width: number) {
    const sidebar = root.querySelector(':scope > .context-sidebar');
    root.style.gridTemplateColumns = workspacePaneColumns({
      contextWidth: isContext ? width : contextWidth,
      chatWidth: isContext ? chatWidth : width,
      swapped, twoPane: !sidebar, contextOpen: !!sidebar && !sidebar.classList.contains('collapsed'),
      previewCollapsed, chatCollapsed,
    });
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    const root = handle.current?.parentElement;
    if (!root || drag.current || event.button !== 0 || !event.isPrimary || (event.target as HTMLElement).closest('button')) return;
    const size = readPane(root, isContext, chatWidth);
    if (!size) return;
    event.preventDefault();
    handle.current?.querySelector<HTMLElement>('[role="separator"]')?.focus({ preventScroll: true });
    drag.current = { id: event.pointerId, startX: event.clientX, size, width: size.width, original: root.style.gridTemplateColumns, root };
    root.classList.add('is-pane-resizing');
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const entry = drag.current;
    if (!entry || entry.id !== event.pointerId) return;
    const width = entry.size.width + (event.clientX - entry.startX) * entry.size.direction;
    entry.width = Math.round(Math.min(entry.size.max, Math.max(entry.size.min, width)));
    changeWidth(entry.root, entry.width);
  }
  function finish(event: PointerEvent<HTMLDivElement>, commit: boolean) {
    const entry = drag.current;
    if (!entry || entry.id !== event.pointerId) return;
    drag.current = null;
    entry.root.classList.remove('is-pane-resizing');
    if (commit && entry.width !== entry.size.width) onWidthChange(entry.width);
    else entry.root.style.gridTemplateColumns = entry.original;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function onKey(event: KeyboardEvent<HTMLSpanElement>) {
    const root = handle.current?.parentElement;
    if (!root || !pane) return;
    const step = (event.shiftKey ? 48 : 16) * pane.direction;
    const keys: Record<string, number> = { ArrowLeft: pane.width - step, ArrowRight: pane.width + step, Home: pane.min, End: pane.max };
    if (!(event.key in keys)) return;
    event.preventDefault();
    onWidthChange(Math.max(pane.min, Math.min(pane.max, keys[event.key])));
  }

  if (!active) return null;
  const label = isContext ? '调整引用素材栏宽度' : '调整对话栏宽度';
  const swapLabel = swapped ? '把对话区移到右侧' : '把对话区移到左侧';
  return (
    <div ref={handle} className={`workspace-pane-split${isContext ? ' is-context' : ''}`}
      style={{ left: pane?.left ?? 0, visibility: pane ? undefined : 'hidden' }}
      onPointerDown={start} onPointerMove={move} onPointerUp={e => finish(e, true)}
      onPointerCancel={e => finish(e, false)} onLostPointerCapture={e => finish(e, false)}>
      <span tabIndex={0} className="workspace-pane-split-grip" role="separator" aria-orientation="vertical"
        aria-label={label} title={`${label}（左右方向键）`}
        aria-valuemin={pane?.min} aria-valuemax={pane?.max} aria-valuenow={pane?.width}
        aria-valuetext={pane ? `${pane.width} 像素` : undefined} onKeyDown={onKey}>
        {Array.from({length: 6}, (_, index) => <i key={index} aria-hidden="true" />)}
      </span>
      {onSwap && <button type="button" className="workspace-pane-split-swap" title={swapLabel} aria-label={swapLabel} onClick={onSwap}>
        <svg className={swapped ? 'is-right' : ''} aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>}
    </div>
  );
}

export function WorkspacePaneSplit(props: SplitProps & { onSwap: () => void }) {
  return <PaneSplit {...props} />;
}
export function WorkspaceContextResize(props: SplitProps) {
  return <PaneSplit {...props} />;
}
