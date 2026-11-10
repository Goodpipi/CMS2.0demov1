import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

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
    const preview = previewCollapsed ? '56px' : 'minmax(280px, 1fr)';
    const chat = chatCollapsed ? '56px' : chatWidth ? `${Math.round(chatWidth)}px` : 'minmax(300px, 28fr)';
    return swapped ? `${chat} ${preview}` : `${preview} ${chat}`;
  }

  const context = !contextOpen ? '56px' : contextWidth ? `${Math.round(contextWidth)}px` : 'minmax(180px, 18fr)';
  let preview: string;
  let chat: string;
  if (previewCollapsed && chatCollapsed) {
    preview = '56px';
    chat = '56px';
  } else if (previewCollapsed) {
    preview = '56px';
    chat = 'minmax(0, 1fr)';
  } else if (chatCollapsed) {
    preview = 'minmax(0, 1fr)';
    chat = '56px';
  } else if (chatWidth) {
    preview = 'minmax(280px, 1fr)';
    chat = `${Math.round(chatWidth)}px`;
  } else {
    preview = 'minmax(280px, 55fr)';
    chat = 'minmax(260px, 27fr)';
  }
  return swapped ? `${context} ${chat} ${preview}` : `${context} ${preview} ${chat}`;
}

export function WorkspacePaneSplit({
  active,
  swapped,
  layoutKey,
  contextWidth = null,
  onSwap,
  onWidthChange,
}: {
  active: boolean;
  swapped: boolean;
  layoutKey: string;
  contextWidth?: number | null;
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
      if (
        !(chat instanceof HTMLElement) ||
        !(preview instanceof HTMLElement) ||
        chat.classList.contains('collapsed') ||
        preview.classList.contains('collapsed')
      ) {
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
        contextWidth,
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

export function WorkspaceContextResize({
  active,
  layoutKey,
  chatWidth = null,
  swapped,
  previewCollapsed,
  chatCollapsed,
  onWidthChange,
}: {
  active: boolean;
  layoutKey: string;
  chatWidth?: number | null;
  swapped: boolean;
  previewCollapsed: boolean;
  chatCollapsed: boolean;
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
      const sidebar = root.querySelector(':scope > .context-sidebar');
      if (!(sidebar instanceof HTMLElement) || sidebar.classList.contains('collapsed')) {
        setLeft(null);
        return;
      }
      const rootBox = root.getBoundingClientRect();
      const sidebarBox = sidebar.getBoundingClientRect();
      const neighbors = [root.querySelector(':scope > .wpanel.right'), root.querySelector(':scope > .wpanel.chat')]
        .filter((node): node is HTMLElement => node instanceof HTMLElement)
        .map((node) => node.getBoundingClientRect())
        .filter((box) => box.left >= sidebarBox.right - 4)
        .sort((a, b) => a.left - b.left);
      const seam = neighbors[0] ? (sidebarBox.right + neighbors[0].left) / 2 : sidebarBox.right;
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
    const root = shellRef.current?.parentElement;
    const sidebar = root?.querySelector(':scope > .context-sidebar');
    if (!root || !(sidebar instanceof HTMLElement) || sidebar.classList.contains('collapsed')) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebar.getBoundingClientRect().width;
    let nextWidth = startWidth;
    root.classList.add('is-pane-resizing');
    shellRef.current?.setPointerCapture(event.pointerId);

    const move = (ev: PointerEvent) => {
      const styles = getComputedStyle(root);
      const padding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      const gap = parseFloat(styles.columnGap || '0') || 0;
      const preview = root.querySelector(':scope > .wpanel.right');
      const chat = root.querySelector(':scope > .wpanel.chat');
      const previewIsCollapsed = preview instanceof HTMLElement && preview.classList.contains('collapsed');
      const chatIsCollapsed = chat instanceof HTMLElement && chat.classList.contains('collapsed');
      const minPreview = previewIsCollapsed ? 56 : 300;
      const minChat = chatIsCollapsed ? 56 : chatWidth && !previewIsCollapsed ? Math.max(260, chatWidth) : 260;
      const maxWidth = Math.max(
        180,
        root.getBoundingClientRect().width - padding - gap * 2 - minPreview - minChat
      );
      nextWidth = Math.round(Math.min(maxWidth, Math.max(180, startWidth + ev.clientX - startX)));
      root.style.gridTemplateColumns = workspacePaneColumns({
        chatWidth,
        contextWidth: nextWidth,
        swapped,
        twoPane: false,
        contextOpen: true,
        previewCollapsed: previewIsCollapsed,
        chatCollapsed: chatIsCollapsed,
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
      className="workspace-pane-split is-context"
      role="separator"
      aria-orientation="vertical"
      aria-label="调整引用素材栏宽度"
      title="拖拽调整引用素材栏宽度"
      style={{ left: left ?? 0, opacity: left == null ? 0 : 1 }}
      onPointerDown={onPointerDown}
    >
      <span className="workspace-pane-split-grip" aria-hidden>
        {Array.from({ length: 6 }, (_, index) => (
          <i key={index} />
        ))}
      </span>
    </div>
  );
}
