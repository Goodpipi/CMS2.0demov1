import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export function workspacePaneColumns({
  chatWidth,
  swapped,
  twoPane,
  contextOpen,
}: {
  chatWidth: number;
  swapped: boolean;
  twoPane: boolean;
  contextOpen: boolean;
}): string {
  const chat = `${Math.round(chatWidth)}px`;
  const preview = twoPane || !contextOpen ? 'minmax(280px, 1fr)' : 'minmax(280px, 55fr)';
  if (twoPane) return swapped ? `${chat} ${preview}` : `${preview} ${chat}`;
  const context = contextOpen ? 'minmax(180px, 18fr)' : '56px';
  return swapped ? `${context} ${chat} ${preview}` : `${context} ${preview} ${chat}`;
}

export function WorkspacePaneSplit({
  active,
  swapped,
  layoutKey,
  onSwap,
  onWidthChange,
}: {
  active: boolean;
  swapped: boolean;
  layoutKey: string;
  onSwap: () => void;
  onWidthChange: (width: number) => void;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (!active) {
      setLeft(null);
      return;
    }
    const shell = shellRef.current;
    const root = shell?.parentElement;
    if (!root) return;

    const measure = () => {
      const chat = root.querySelector(':scope > .wpanel.chat');
      const preview = root.querySelector(':scope > .wpanel.right');
      if (!(chat instanceof HTMLElement) || !(preview instanceof HTMLElement) || chat.classList.contains('collapsed')) {
        setLeft(null);
        return;
      }
      const rootBox = root.getBoundingClientRect();
      const chatBox = chat.getBoundingClientRect();
      const previewBox = preview.getBoundingClientRect();
      const seam = chatBox.left < previewBox.left
        ? (chatBox.right + previewBox.left) / 2
        : (previewBox.right + chatBox.left) / 2;
      setLeft(seam - rootBox.left);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.querySelectorAll(':scope > .wpanel, :scope > .context-sidebar').forEach((node) => observer.observe(node));
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [active, layoutKey]);

  if (!active) return null;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('.workspace-pane-split-swap')) return;
    const root = shellRef.current?.parentElement;
    const chat = root?.querySelector(':scope > .wpanel.chat');
    const preview = root?.querySelector(':scope > .wpanel.right');
    if (!root || !(chat instanceof HTMLElement) || !(preview instanceof HTMLElement)) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = chat.getBoundingClientRect().width;
    const chatOnLeft = chat.getBoundingClientRect().left < preview.getBoundingClientRect().left;
    const sidebar = root.querySelector(':scope > .context-sidebar');
    const twoPane = !sidebar;
    const contextOpen = Boolean(sidebar && !sidebar.classList.contains('collapsed'));
    let nextWidth = startWidth;
    root.classList.add('is-pane-resizing');
    shellRef.current?.setPointerCapture(event.pointerId);

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const styles = getComputedStyle(root);
      const padding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      const gap = parseFloat(styles.columnGap || '0') || 0;
      const gaps = (sidebar ? 2 : 1) * gap;
      const contextWidth = sidebar instanceof HTMLElement ? sidebar.getBoundingClientRect().width : 0;
      const minChat = 260;
      const minPreview = 300;
      const maxChat = Math.max(minChat, root.getBoundingClientRect().width - padding - contextWidth - gaps - minPreview);
      nextWidth = Math.round(Math.min(maxChat, Math.max(minChat, chatOnLeft ? startWidth + dx : startWidth - dx)));
      root.style.gridTemplateColumns = workspacePaneColumns({
        chatWidth: nextWidth,
        swapped: chatOnLeft,
        twoPane,
        contextOpen,
      });
    };
    const up = (ev: PointerEvent) => {
      if (shellRef.current?.hasPointerCapture(ev.pointerId)) {
        shellRef.current.releasePointerCapture(ev.pointerId);
      }
      root.classList.remove('is-pane-resizing');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (nextWidth !== startWidth) onWidthChange(nextWidth);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div
      ref={shellRef}
      className="workspace-pane-split"
      role="separator"
      aria-orientation="vertical"
      aria-label="调整预览与对话区域"
      style={{ left: left ?? 0, opacity: left == null ? 0 : 1 }}
      onPointerDown={onPointerDown}
    >
      <span className="workspace-pane-split-grip" aria-hidden>
        {Array.from({ length: 6 }, (_, index) => (
          <i key={index} />
        ))}
      </span>
      <button
        type="button"
        className="workspace-pane-split-swap"
        title={swapped ? '把对话区移到右侧' : '把对话区移到左侧'}
        aria-label={swapped ? '把对话区移到右侧' : '把对话区移到左侧'}
        onClick={onSwap}
      >
        <svg className={swapped ? 'is-right' : ''} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
    </div>
  );
}
