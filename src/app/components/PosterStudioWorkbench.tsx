import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  Download,
  Eraser,
  Expand,
  Focus,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Paintbrush,
  Pencil,
  Ratio,
  RefreshCw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import {
  SelectableSvgPreview,
  type SelectableSvgPreviewHandle,
  type SelectableSvgBrushBounds,
  type SelectableSvgToolState,
} from '@/app/components/SelectableSvgPreview';
import {
  ImagePreviewZoomControls,
  ImagePreviewZoomViewport,
  useImagePreviewZoom,
} from '@/app/components/ImagePreviewZoom';
import { exportImageAsJpg } from '@/app/components/longImageUtils';
import {
  imageProductSvg,
  isLandscapeProduct,
  nextPosterPlacement,
  POSTER_SIZE_PRESETS,
  posterProductSizeId,
  type ImageStudioInput,
  type ImageStudioProduct,
  type PosterExpansion,
  type ImageStudioState,
  type PosterSizeId,
} from '@/lib/imageStudioMocks';
import { snapPosterCanvasMovement } from '@/lib/posterCanvasSnap';
import { PosterExpandPreview } from './PosterExpandPreview';
import '@/styles/poster-canvas-tools.css';

export const POSTER_PRODUCT_DRAG = 'application/x-poster-product-id';
export const POSTER_INPUT_DRAG = 'application/x-poster-input-id';

export type PosterResizeTarget = PosterSizeId | { width: number; height: number };
type PosterCanvasToolMenu = 'size' | 'expand' | null;

const POSTER_CANVAS_SNAP_PIXELS = 7;
const POSTER_CUSTOM_SIZE_LIMIT = 4096;

const CANVAS_MIN_ZOOM = 0.2;
const CANVAS_MAX_ZOOM = 3;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function canvasItems(state: ImageStudioState): ImageStudioProduct[] {
  return state.products.filter((item) => item.onCanvas !== false);
}

export function PosterStudioIoList({
  state,
  onPreviewInput,
  onPreviewOutput,
  onRestoreOutput,
}: {
  state: ImageStudioState;
  onPreviewInput: (item: ImageStudioInput) => void;
  onPreviewOutput: (product: ImageStudioProduct) => void;
  onRestoreOutput?: (product: ImageStudioProduct) => void;
}) {
  const [inputOpen, setInputOpen] = useState(true);
  const [outputOpen, setOutputOpen] = useState(true);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current != null) window.clearTimeout(clickTimerRef.current);
    };
  }, []);

  const schedulePreview = (product: ImageStudioProduct) => {
    if (clickTimerRef.current != null) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      onPreviewOutput(product);
    }, 220);
  };

  const restoreOrPreview = (product: ImageStudioProduct) => {
    if (clickTimerRef.current != null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    if (product.status === 'ready' && product.onCanvas === false) {
      onRestoreOutput?.(product);
      return;
    }
    onPreviewOutput(product);
  };

  return (
    <div className="poster-io-list">
      <section className="poster-io-section">
        <button
          type="button"
          className="poster-io-section-head"
          aria-expanded={inputOpen}
          onClick={() => setInputOpen((open) => !open)}
        >
          <span>输入</span>
          <small>{state.inputs.length}</small>
        </button>
        {inputOpen ? (
          state.inputs.length ? (
            <ul className="poster-io-items">
              {state.inputs.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="poster-io-item"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(POSTER_INPUT_DRAG, item.id);
                      event.dataTransfer.setData('text/plain', item.name);
                      event.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => onPreviewInput(item)}
                  >
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt="" />
                    ) : (
                      <span className="poster-io-file">{item.name.slice(0, 1)}</span>
                    )}
                    <span>{item.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="poster-io-empty">暂无上传或引入的材料</p>
          )
        ) : null}
      </section>
      <section className="poster-io-section">
        <button
          type="button"
          className="poster-io-section-head"
          aria-expanded={outputOpen}
          onClick={() => setOutputOpen((open) => !open)}
        >
          <span>输出</span>
          <small>{state.products.length}</small>
        </button>
        {outputOpen ? (
          state.products.length ? (
            <ul className="poster-io-items">
              {state.products.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    className="poster-io-item"
                    draggable={product.status === 'ready'}
                    onDragStart={(event) => {
                      event.dataTransfer.setData(POSTER_PRODUCT_DRAG, product.id);
                      event.dataTransfer.setData('text/plain', product.title);
                      event.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => schedulePreview(product)}
                    onDoubleClick={() => restoreOrPreview(product)}
                  >
                    <span className="poster-io-thumb">
                      {product.status === 'ready' ? (
                        <img src={product.imageUrl} alt="" />
                      ) : (
                        <span className="poster-io-file">{product.status === 'failed' ? '!' : '…'}</span>
                      )}
                      {product.onCanvas !== false ? (
                        <span className="poster-io-on-canvas" title="已在画布中" aria-label="已在画布中">
                          <LayoutGrid className="h-2.5 w-2.5" />
                        </span>
                      ) : null}
                    </span>
                    <span className="poster-io-item-title">
                      {product.title}
                      {product.onCanvas === false ? ' · 已移出画布' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="poster-io-empty">生成后的图片会出现在这里</p>
          )
        ) : null}
      </section>
    </div>
  );
}

function PosterRenameField({
  value,
  editing,
  className,
  inputClassName,
  onStartEdit,
  onCommit,
  onCancel,
}: {
  value: string;
  editing: boolean;
  className?: string;
  inputClassName?: string;
  onStartEdit: () => void;
  onCommit: (next: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  if (!editing) {
    return (
      <span
        className={className}
        title="双击修改名称"
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {value}
      </span>
    );
  }

  return (
    <input
      ref={inputRef}
      className={inputClassName || 'image-studio-tab-rename'}
      value={draft}
      aria-label="图片名称"
      onChange={(event) => setDraft(event.target.value)}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onBlur={() => onCommit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          onCommit(draft);
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          onCancel();
        }
      }}
    />
  );
}

export function PosterStudioTabs({
  state,
  onSelectCanvas,
  onSelectTab,
  onCloseTab,
  onRename,
}: {
  state: ImageStudioState;
  onSelectCanvas: () => void;
  onSelectTab: (productId: string) => void;
  onCloseTab: (productId: string) => void;
  onRename?: (productId: string, title: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  return (
    <div className="image-studio-tabs" role="tablist" aria-label="海报工作台">
      <div className={`image-studio-tab poster-canvas-tab ${state.activeTab === 'canvas' ? 'active' : ''}`}>
        <button
          type="button"
          role="tab"
          aria-selected={state.activeTab === 'canvas'}
          onClick={onSelectCanvas}
        >
          <LayoutGrid className="image-studio-tab-icon" aria-hidden />
          <span>画布</span>
        </button>
      </div>
      {state.openTabIds.map((productId) => {
        const product = state.products.find((item) => item.id === productId);
        if (!product) return null;
        return (
          <div
            key={product.id}
            className={`image-studio-tab ${state.activeTab === product.id ? 'active' : ''}`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={state.activeTab === product.id}
              onClick={() => onSelectTab(product.id)}
            >
              <ImageIcon className="image-studio-tab-icon" aria-hidden />
              <PosterRenameField
                value={product.title}
                editing={editingId === product.id}
                onStartEdit={() => {
                  onSelectTab(product.id);
                  setEditingId(product.id);
                }}
                onCommit={(next) => {
                  setEditingId(null);
                  onRename?.(product.id, next);
                }}
                onCancel={() => setEditingId(null)}
              />
            </button>
            <button
              data-action="quiet"
              data-icon-only
              type="button"
              className="image-studio-tab-close"
              aria-label={`关闭 ${product.title}`}
              onClick={() => onCloseTab(product.id)}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function PosterSizeMenu({
  currentSizeId,
  naturalWidth,
  naturalHeight,
  onPick,
  opensDown,
  maxHeight,
}: {
  currentSizeId: PosterSizeId;
  naturalWidth: number;
  naturalHeight: number;
  onPick: (size: PosterResizeTarget) => void;
  opensDown: boolean;
  maxHeight: number;
}) {
  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState(String(naturalWidth));
  const [height, setHeight] = useState(String(naturalHeight));
  const validDimension = (value: string) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= POSTER_CUSTOM_SIZE_LIMIT;
  const valid = validDimension(width) && validDimension(height);
  const menuClass = `poster-canvas-size-menu poster-tool-menu${opensDown ? ' opens-down' : ''}`;
  return (
    <div className={menuClass} style={{ maxHeight }} role={custom ? 'dialog' : 'menu'} aria-label="调整尺寸">
      {custom ? (
        <form
          className="poster-canvas-custom-size"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) onPick({ width: Number(width), height: Number(height) });
          }}
        >
          <div className="poster-canvas-custom-head">
            <strong>自定义宽高</strong>
            <button type="button" onClick={() => setCustom(false)}>返回</button>
          </div>
          <div className="poster-canvas-size-fields">
            <label>
              <span>宽度（px）</span>
              <input type="text" inputMode="numeric" aria-label="自定义宽度" value={width} onChange={(event) => setWidth(event.target.value)} />
            </label>
            <label>
              <span>高度（px）</span>
              <input type="text" inputMode="numeric" aria-label="自定义高度" value={height} onChange={(event) => setHeight(event.target.value)} />
            </label>
          </div>
          {!valid ? <small className="poster-canvas-size-error">请输入 1–4096 的整数像素值</small> : null}
          <button type="submit" className="poster-canvas-size-confirm" disabled={!valid}>调整尺寸</button>
        </form>
      ) : (
        <>
          {POSTER_SIZE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              role="menuitem"
              className={preset.id === currentSizeId ? 'is-active' : ''}
              onClick={() => onPick(preset.id)}
            >
              <span>{preset.label}</span>
              {preset.naturalWidth === naturalWidth && preset.naturalHeight === naturalHeight ? <small>当前</small> : null}
            </button>
          ))}
          <button type="button" role="menuitem" className="poster-canvas-custom-option" onClick={() => setCustom(true)}>
            自定义宽高
          </button>
        </>
      )}
    </div>
  );
}

function PosterCanvasToolbar({
  multi,
  canRegenerate,
  menuOpen,
  opensDown,
  menuMaxHeight,
  currentSizeId,
  naturalWidth,
  naturalHeight,
  onEdit,
  onRegenerate,
  onToggleMenu,
  onPickSize,
  onDownload,
  onDelete,
}: {
  multi: boolean;
  canRegenerate: boolean;
  menuOpen: PosterCanvasToolMenu;
  opensDown: boolean;
  menuMaxHeight: number;
  currentSizeId: PosterSizeId;
  naturalWidth: number;
  naturalHeight: number;
  onEdit: () => void;
  onRegenerate: () => void;
  onToggleMenu: (menu: Exclude<PosterCanvasToolMenu, null>) => void;
  onPickSize: (size: PosterResizeTarget) => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="poster-canvas-floatbar" role="toolbar" aria-label="图片操作">
      {multi ? null : (
        <button type="button" title="编辑" aria-label="编辑" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {!multi && canRegenerate ? (
        <button type="button" title="重新生成" aria-label="重新生成" onClick={onRegenerate}>
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {multi ? null : (
        <>
          <div className="poster-canvas-size-wrap">
            <button
              type="button"
              title="调整尺寸"
              aria-label="调整尺寸"
              aria-expanded={menuOpen === 'size'}
              className={menuOpen === 'size' ? 'is-active' : ''}
              onClick={() => onToggleMenu('size')}
            >
              <Ratio className="h-3.5 w-3.5" />
            </button>
            {menuOpen === 'size' ? <PosterSizeMenu currentSizeId={currentSizeId} naturalWidth={naturalWidth} naturalHeight={naturalHeight} opensDown={opensDown} maxHeight={menuMaxHeight} onPick={onPickSize} /> : null}
          </div>
          <div className="poster-canvas-size-wrap">
            <button
              type="button"
              title="扩图"
              aria-label="扩图"
              aria-expanded={menuOpen === 'expand'}
              className={menuOpen === 'expand' ? 'is-active' : ''}
              onClick={() => onToggleMenu('expand')}
            >
              <Expand className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
      <button type="button" title={multi ? '批量下载' : '下载'} aria-label={multi ? '批量下载' : '下载'} onClick={onDownload}>
        <Download className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="从画布移除" aria-label="从画布移除" onClick={onDelete}>
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function PosterStudioCanvas({
  state,
  onChange,
  onOpenEditor,
  onRegenerate,
  onResize,
  onExpand,
  onRetry,
  onDropProduct,
  onToast,
  onRename,
  onBeforeRemove,
}: {
  state: ImageStudioState;
  onChange: (updater: (prev: ImageStudioState) => ImageStudioState) => void;
  onOpenEditor: (productId: string) => void;
  onRegenerate: (productId: string) => void;
  onResize?: (productId: string, size: PosterResizeTarget) => void;
  onExpand?: (productId: string, expansion: PosterExpansion) => void;
  onRetry: (productId: string) => void;
  onDropProduct: (productId: string, world: { x: number; y: number }) => void;
  onToast: (message: string) => void;
  onRename?: (productId: string, title: string) => void;
  onBeforeRemove?: (productIds: string[]) => boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [toolMenuOpen, setToolMenuOpen] = useState<PosterCanvasToolMenu>(null);
  const [snapGuides, setSnapGuides] = useState<{ vertical?: number; horizontal?: number }>({});
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [zoom, setZoom] = useState(()=>clamp(state.canvasView?.zoom || 1,CANVAS_MIN_ZOOM,CANVAS_MAX_ZOOM));
  const [pan, setPan] = useState(()=>({ x: state.canvasView?.panX ?? 48, y: state.canvasView?.panY ?? 36 }));
  const [spacePan, setSpacePan] = useState(false);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const historyRef = useRef<Array<Pick<ImageStudioProduct, 'id' | 'x' | 'y' | 'displayWidth' | 'displayHeight' | 'onCanvas'>[]>>([]);
  const futureRef = useRef<typeof historyRef.current>([]);
  zoomRef.current = zoom;
  panRef.current = pan;

  const snapshotLayout = () =>
    state.products.map((item) => ({
      id: item.id,
      x: item.x,
      y: item.y,
      displayWidth: item.displayWidth,
      displayHeight: item.displayHeight,
      onCanvas: item.onCanvas,
    }));

  const pushHistory = () => {
    historyRef.current = [...historyRef.current.slice(-39), snapshotLayout()];
    futureRef.current = [];
  };

  const applyLayout = (layout: typeof historyRef.current[number]) => {
    const byId = new Map(layout.map((item) => [item.id, item]));
    onChange((prev) => ({
      ...prev,
      products: prev.products.map((item) => {
        const saved = byId.get(item.id);
        return saved ? { ...item, ...saved } : item;
      }),
    }));
  };
  const dragRef = useRef<{
    kind: 'pan' | 'move' | 'resize';
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
    productId?: string;
    originX?: number;
    originY?: number;
    originW?: number;
    originH?: number;
    origins?: Record<string, { x: number; y: number }>;
    moved?: boolean;
  } | null>(null);

  const items = canvasItems(state);
  const selected = items.filter((item) => state.selectedIds.includes(item.id));
  const primary = selected[0] || null;

  useEffect(() => {
    setToolMenuOpen(null);
  }, [primary?.id, selected.length, selectMode]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const fitProducts = useCallback((items: ImageStudioProduct[], maxZoom: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || !items.length) {
      setZoom(1);
      setPan({ x: 48, y: 36 });
      return;
    }
    const minX = Math.min(...items.map((item) => item.x ?? 0));
    const minY = Math.min(...items.map((item) => item.y ?? 0));
    const maxX = Math.max(...items.map((item) => (item.x ?? 0) + (item.displayWidth ?? 180)));
    const maxY = Math.max(...items.map((item) => (item.y ?? 0) + (item.displayHeight ?? 180)));
    const width = Math.max(240, maxX - minX + 80);
    const height = Math.max(180, maxY - minY + 80);
    const nextZoom = clamp(Math.min(rect.width / width, rect.height / height), CANVAS_MIN_ZOOM, maxZoom);
    setZoom(nextZoom);
    setPan({
      x: (rect.width - width * nextZoom) / 2 - minX * nextZoom + 40 * nextZoom,
      y: (rect.height - height * nextZoom) / 2 - minY * nextZoom + 40 * nextZoom,
    });
  }, []);

  useEffect(() => {
    if (!state.locateProductId) return;
    const product = state.products.find((item) => item.id === state.locateProductId);
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!product || !rect) return;
    if (state.selectedIds.length > 1 && state.selectedIds.includes(product.id)) {
      fitProducts(state.products.filter(item => state.selectedIds.includes(item.id)), zoom);
      onChange(prev => ({ ...prev, locateProductId: null }));
      return;
    }
    const width = product.displayWidth ?? 180;
    const height = product.displayHeight ?? 180;
    setPan({
      x: rect.width / 2 - ((product.x ?? 0) + width / 2) * zoom,
      y: rect.height / 2 - ((product.y ?? 0) + height / 2) * zoom,
    });
    onChange((prev) => ({ ...prev, locateProductId: null }));
  }, [fitProducts, onChange, state.locateProductId, state.products, state.selectedIds, zoom]);

  const updateProduct = (productId: string, patch: Partial<ImageStudioProduct>) => {
    onChange((prev) => ({
      ...prev,
      products: prev.products.map((item) => (item.id === productId ? { ...item, ...patch } : item)),
    }));
  };

  const selectIds = (ids: string[]) => {
    onChange((prev) => ({
      ...prev,
      autoSelected:false, selectedIds: ids,
      currentProductId: ids[0] ?? prev.currentProductId,
    }));
  };

  const downloadSelected = () => {
    const targets = selected.filter((item) => item.status === 'ready');
    if (!targets.length) return;
    void Promise.all(targets.map((item) => exportImageAsJpg(item.imageUrl, item.title)))
      .then(() => onToast(targets.length > 1 ? '已下载选中图片' : '已下载图片'))
      .catch(() => onToast('下载失败'));
  };

  const removeSelected = () => {
    if (!selected.length) return;
    pushHistory();
    const ids = new Set(selected.map((item) => item.id));
    onChange((prev) => {
      const openTabIds = prev.openTabIds.filter((id) => !ids.has(id));
      return {
        ...prev,
        products: prev.products.map((item) => (ids.has(item.id) ? { ...item, onCanvas: false } : item)),
        autoSelected:false, selectedIds: [],
        openTabIds,
        activeTab: prev.activeTab !== 'canvas' && ids.has(prev.activeTab) ? 'canvas' : prev.activeTab,
      };
    });
    setRemoveConfirmOpen(false);
    setSelectMode(false);
    onToast(selected.length > 1 ? '已从画布移除选中图片' : '已从画布移除图片');
  };

  const requestRemoveSelected = () => {
    if (!selected.length) {
      onToast('请先选择要移除的图片');
      return;
    }
    if (onBeforeRemove && !onBeforeRemove(selected.map((item) => item.id))) return;
    setRemoveConfirmOpen(true);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const currentZoom = zoomRef.current;
      const currentPan = panRef.current;
      const delta =
        event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * rect.height : event.deltaY;
      const nextZoom = clamp(currentZoom * Math.exp(-delta * 0.0018), CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM);
      if (nextZoom === currentZoom) return;
      const worldX = (event.clientX - rect.left - currentPan.x) / currentZoom;
      const worldY = (event.clientY - rect.top - currentPan.y) / currentZoom;
      const nextPan = {
        x: event.clientX - rect.left - worldX * nextZoom,
        y: event.clientY - rect.top - worldY * nextZoom,
      };
      zoomRef.current = nextZoom;
      panRef.current = nextPan;
      setZoom(nextZoom);
      setPan(nextPan);
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, []);

  // A freshly rendered parent can provide a new callback. Only changes in
  // the actual viewport should update the workspace and persist its history.
  const updateView = useRef(onChange);
  updateView.current = onChange;
  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const sync = () => {
      const {width,height} = node.getBoundingClientRect();
      if (!width || !height) return;
      updateView.current(prev=>{
        const old=prev.canvasView;
        if (old && old.panX===pan.x && old.panY===pan.y && old.zoom===zoom &&
            old.width===width && old.height===height) return prev;
        return {...prev,canvasView:{panX:pan.x,panY:pan.y,zoom,width,height}};
      });
    };
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    sync();
    return ()=>observer.disconnect();
  }, [pan.x,pan.y,zoom]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && toolMenuOpen) {
        event.preventDefault();
        setToolMenuOpen(null);
        return;
      }
      if (toolMenuOpen === 'expand') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.code === 'Space') {
        event.preventDefault();
        setSpacePan(true);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        const previous = historyRef.current.pop();
        if (!previous) return;
        futureRef.current.push(snapshotLayout());
        applyLayout(previous);
      }
      if ((event.ctrlKey || event.metaKey) && (event.key.toLowerCase() === 'y' || (event.shiftKey && event.key.toLowerCase() === 'z'))) {
        event.preventDefault();
        const next = futureRef.current.pop();
        if (!next) return;
        historyRef.current.push(snapshotLayout());
        applyLayout(next);
      }
      if (event.key === 'Delete' && state.selectedIds.length && !removeConfirmOpen) {
        event.preventDefault();
        requestRemoveSelected();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [removeConfirmOpen, toolMenuOpen, state.selectedIds.length]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (removeConfirmOpen) return;
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target as HTMLElement;
    if (toolMenuOpen && !target.closest('.poster-canvas-size-wrap')) setToolMenuOpen(null);
    setSnapGuides({});
    if (target.closest('.poster-canvas-floatbar, .poster-canvas-zoombar, .poster-canvas-toolbar, .poster-canvas-handle, .poster-canvas-name')) return;
    if (spacePan || event.button === 1) {
      dragRef.current = {
        kind: 'pan',
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originPanX: pan.x,
        originPanY: pan.y,
        moved: false,
      };
      return;
    }
    const card = target.closest<HTMLElement>('[data-poster-id]');
    if (card && event.button === 0) {
      const productId = card.dataset.posterId || '';
      const product = items.find((item) => item.id === productId);
      if (!product) return;
      if (selectMode) {
        const nextIds = state.selectedIds.includes(productId)
          ? state.selectedIds.filter((id) => id !== productId)
          : [...state.selectedIds, productId];
        selectIds(nextIds);
        return;
      }
      const additive = event.shiftKey || event.metaKey || event.ctrlKey;
      const nextIds = additive
        ? state.selectedIds.includes(productId)
          ? state.selectedIds.filter((id) => id !== productId)
          : [...state.selectedIds, productId]
        : [productId];
      selectIds(nextIds);
      const movingIds = nextIds.includes(productId) ? nextIds : [productId];
      const origins: Record<string, { x: number; y: number }> = {};
      for (const item of items) {
        if (movingIds.includes(item.id)) origins[item.id] = { x: item.x ?? 0, y: item.y ?? 0 };
      }
      pushHistory();
      dragRef.current = {
        kind: 'move',
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originPanX: pan.x,
        originPanY: pan.y,
        productId,
        originX: product.x ?? 0,
        originY: product.y ?? 0,
        origins,
        moved: false,
      };
      return;
    }
    selectIds([]);
    dragRef.current = {
      kind: 'pan',
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      viewportRef.current?.setPointerCapture(event.pointerId);
    }
    if (drag.kind === 'pan') {
      setPan({ x: drag.originPanX + dx, y: drag.originPanY + dy });
      return;
    }
    if (drag.kind === 'move' && drag.productId) {
      const origins = drag.origins || {};
      const zoomNow = zoomRef.current;
      const worldDx = dx / zoomNow;
      const worldDy = dy / zoomNow;
      const movedRects = items.filter((item) => origins[item.id]).map((item) => ({
        x: origins[item.id].x,
        y: origins[item.id].y,
        width: item.displayWidth ?? 180,
        height: item.displayHeight ?? 180,
      }));
      const fixedRects = items.filter((item) => !origins[item.id]).map((item) => ({
        x: item.x ?? 0,
        y: item.y ?? 0,
        width: item.displayWidth ?? 180,
        height: item.displayHeight ?? 180,
      }));
      const snapped = event.altKey
        ? { dx: worldDx, dy: worldDy, vertical: undefined, horizontal: undefined }
        : snapPosterCanvasMovement(movedRects, fixedRects, worldDx, worldDy, POSTER_CANVAS_SNAP_PIXELS / zoomNow);
      setSnapGuides({ vertical: snapped.vertical, horizontal: snapped.horizontal });
      onChange((prev) => ({
        ...prev,
        products: prev.products.map((item) => {
          const origin = origins[item.id];
          if (!origin || item.onCanvas === false) return item;
          return {
            ...item,
            x: origin.x + snapped.dx,
            y: origin.y + snapped.dy,
          };
        }),
      }));
      return;
    }
    if (drag.kind === 'resize' && drag.productId && drag.originW && drag.originH) {
      const nextW = Math.max(72, drag.originW + dx / zoom);
      const ratio = drag.originH / drag.originW;
      updateProduct(drag.productId, {
        displayWidth: nextW,
        displayHeight: nextW * ratio,
      });
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setSnapGuides({});
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const productId = event.dataTransfer.getData(POSTER_PRODUCT_DRAG);
    if (!productId) return;
    onDropProduct(productId, clientToWorld(event.clientX, event.clientY));
  };

  const selectionChrome = useMemo(() => {
    if (!primary) return null;
    const left = pan.x + ((primary.x ?? 0) + (primary.displayWidth ?? 180) / 2) * zoom;
    const top = pan.y + (primary.y ?? 0) * zoom;
    const bottom = top + (primary.displayHeight ?? 180) * zoom;
    const viewportWidth = viewportRef.current?.clientWidth || 0;
    const viewportHeight = viewportRef.current?.clientHeight || 0;
    const toolbarTop = bottom + 8;
    const above = toolbarTop - 8;
    const below = viewportHeight - toolbarTop - 48;
    const opensDown = above < 226 && below > above;
    const menuMaxHeight = Math.max(96, Math.min(280, opensDown ? below : above));
    return {
      name: { left, top: top - 8 },
      toolbar: {
        left: viewportWidth > 280 ? clamp(left, 140, viewportWidth - 140) : left,
        top: toolbarTop,
      },
      opensDown,
      menuMaxHeight,
    };
  }, [pan.x, pan.y, primary, zoom]);

  return (
    <div className="poster-canvas-shell">
      {toolMenuOpen === 'expand' && primary && selected.length === 1 && (
        <PosterExpandPreview key={primary.id} product={primary}
          onCancel={()=>setToolMenuOpen(null)}
          onConfirm={expansion=>{
            setToolMenuOpen(null);
            onExpand?.(primary.id,expansion);
          }} />
      )}
      <div className="poster-canvas-toolbar">
        <div className="poster-canvas-zoombar" role="toolbar" aria-label="画布视图">
          <button type="button" aria-label="缩小" onClick={() => setZoom((value) => clamp(value * 0.9, CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="放大" onClick={() => setZoom((value) => clamp(value * 1.1, CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label="适应全部内容" onClick={() => fitProducts(items, 1.4)}>
            <Maximize2 className="h-3.5 w-3.5" />
            适应全部
          </button>
        </div>
        <div className="poster-canvas-actions" role="toolbar" aria-label="画布选择">
          <button
            type="button"
            className={selectMode ? 'is-active' : ''}
            aria-pressed={selectMode}
            onClick={() => {
              setSelectMode((open) => !open);
              selectIds([]);
            }}
          >
            选择
          </button>
          <button type="button" disabled={!selected.length} onClick={requestRemoveSelected}>
            从画布移除
          </button>
        </div>
      </div>
      <div
        ref={viewportRef}
        className="poster-canvas-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
        onDoubleClick={(event) => {
          const hit = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
          const card =
            (event.target as HTMLElement).closest<HTMLElement>('[data-poster-id]') ||
            hit?.closest<HTMLElement>('[data-poster-id]');
          if (selectMode) return;
          if ((event.target as HTMLElement).closest('.poster-canvas-name, .poster-canvas-floatbar')) return;
          const productId = card?.dataset.posterId;
          const product = items.find((item) => item.id === productId);
          if (product?.status === 'ready') onOpenEditor(product.id);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={onDrop}
      >
        <div
          className="poster-canvas-world"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          {items.map((product) => {
            const selectedItem = state.selectedIds.includes(product.id);
            return (
              <article
                key={product.id}
                data-poster-id={product.id}
                className={`poster-canvas-card ${selectedItem ? 'is-selected' : ''} ${
                  selectMode ? 'is-checking' : ''
                } ${selectMode && selectedItem ? 'is-checked' : ''} ${
                  product.status === 'generating' ? 'is-generating' : ''
                } ${product.status === 'failed' ? 'is-failed' : ''}`}
                style={{
                  left: product.x ?? 0,
                  top: product.y ?? 0,
                  width: product.displayWidth ?? 180,
                  height: product.displayHeight ?? 180,
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  if (selectMode) return;
                  if (product.status === 'ready') onOpenEditor(product.id);
                }}
              >
                {selectMode ? (
                  <span className={`poster-canvas-check ${selectedItem ? 'is-on' : ''}`} aria-hidden>
                    {selectedItem ? <Check className="h-3 w-3" /> : null}
                  </span>
                ) : null}
                {product.status === 'generating' ? (
                  <div className="poster-canvas-placeholder">
                    <RefreshCw className="h-4 w-4 poster-spin" />
                    <span>生成中</span>
                  </div>
                ) : product.status === 'failed' ? (
                  <div className="poster-canvas-placeholder is-failed">
                    <span>生成失败</span>
                    <button
                      type="button"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        onRetry(product.id);
                      }}
                    >
                      重试
                    </button>
                  </div>
                ) : (
                  <img src={product.imageUrl} alt={product.title} draggable={false} />
                )}
                {selectedItem && !selectMode ? (
                  <button
                    type="button"
                    className="poster-canvas-handle"
                    aria-label="等比例缩放"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.preventDefault();
                      pushHistory();
                      dragRef.current = {
                        kind: 'resize',
                        pointerId: event.pointerId,
                        startX: event.clientX,
                        startY: event.clientY,
                        originPanX: pan.x,
                        originPanY: pan.y,
                        productId: product.id,
                        originW: product.displayWidth ?? 180,
                        originH: product.displayHeight ?? 180,
                      };
                      (event.currentTarget.parentElement?.parentElement as HTMLElement | null)?.setPointerCapture?.(
                        event.pointerId
                      );
                      viewportRef.current?.setPointerCapture(event.pointerId);
                    }}
                  />
                ) : null}
              </article>
            );
          })}
        </div>
        {snapGuides.vertical != null ? (
          <div className="poster-canvas-snap-guide is-vertical" style={{ left: pan.x + snapGuides.vertical * zoom }} aria-hidden="true" />
        ) : null}
        {snapGuides.horizontal != null ? (
          <div className="poster-canvas-snap-guide is-horizontal" style={{ top: pan.y + snapGuides.horizontal * zoom }} aria-hidden="true" />
        ) : null}
        {primary && selected.length === 1 && !selectMode ? (
          <div className="poster-canvas-name" style={selectionChrome?.name}>
            <PosterRenameField
              value={primary.title}
              editing={renamingId === primary.id}
              inputClassName="poster-canvas-name-input"
              onStartEdit={() => setRenamingId(primary.id)}
              onCommit={(next) => {
                setRenamingId(null);
                onRename?.(primary.id, next);
              }}
              onCancel={() => setRenamingId(null)}
            />
          </div>
        ) : null}
        {primary && primary.status === 'ready' && !selectMode ? (
          <div className={`poster-canvas-floatbar-wrap${toolMenuOpen ? ' has-menu' : ''}`} style={selectionChrome?.toolbar}>
            <PosterCanvasToolbar
              multi={selected.length > 1}
              canRegenerate={selected.length === 1 && primary.originKind !== 'manual'}
              menuOpen={toolMenuOpen}
              opensDown={Boolean(selectionChrome?.opensDown)}
              menuMaxHeight={selectionChrome?.menuMaxHeight ?? 240}
              currentSizeId={posterProductSizeId(primary)}
              naturalWidth={primary.naturalWidth || (isLandscapeProduct(primary) ? 1024 : 576)}
              naturalHeight={primary.naturalHeight || (isLandscapeProduct(primary) ? 576 : 1024)}
              onEdit={() => onOpenEditor(primary.id)}
              onRegenerate={() => onRegenerate(primary.id)}
              onToggleMenu={(menu) => setToolMenuOpen((open) => open === menu ? null : menu)}
              onPickSize={(size) => {
                setToolMenuOpen(null);
                onResize?.(primary.id, size);
              }}
              onDownload={downloadSelected}
              onDelete={requestRemoveSelected}
            />
          </div>
        ) : null}
        <ConfirmModal
          open={removeConfirmOpen}
          title="确认移除图片"
          message={
            selected.length > 1
              ? `确认从画布移除选中的 ${selected.length} 张图片？移除后可在任务摘要的输出列表中双击重新加入画布。`
              : `确认从画布移除「${selected[0]?.title || '当前图片'}」？移除后可在任务摘要的输出列表中双击重新加入画布。`
          }
          confirmLabel="确认从画布移除"
          cancelLabel="取消"
          danger
          preferredAction="cancel"
          onConfirm={removeSelected}
          onCancel={() => setRemoveConfirmOpen(false)}
        />
        {!items.length ? (
          <div className="poster-canvas-empty">
            <Focus className="h-5 w-5" />
            <strong>无限画布</strong>
            <p>在右侧对话生成图片后，结果会自动排列在这里。可拖拽、缩放，并选中图片继续修改。</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function PosterStudioEditor({
  product,
  onManualEdit,
  onToast,
  onBrushChange,
  brushClearToken,
}: {
  product: ImageStudioProduct;
  onManualEdit?: (productId: string) => void;
  onToast?: (message: string) => void;
  onBrushChange?: (productId: string, active: boolean, bounds?: SelectableSvgBrushBounds) => void;
  brushClearToken?: number;
}) {
  const previewRef = useRef<SelectableSvgPreviewHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [toolState, setToolState] = useState<SelectableSvgToolState>({
    brushActive: false,
    eraserActive: false,
    canClear: false,
  });
  const zoom = useImagePreviewZoom(product.id);
  const svgMarkup = imageProductSvg(product);
  const landscape = isLandscapeProduct(product);
  const square = Boolean(product.naturalWidth && product.naturalHeight && product.naturalWidth === product.naturalHeight);
  const canvaGenerated = Boolean(product.useCanva);

  useEffect(() => {
    previewRef.current?.setBrushActive(!canvaGenerated);
  }, [canvaGenerated, product.id, product.svgMarkup, product.imageUrl]);

  const brushChangeRef = useRef(onBrushChange);
  brushChangeRef.current = onBrushChange;
  useEffect(() => {
    brushChangeRef.current?.(product.id, Boolean(toolState.canClear), toolState.brushBounds);
  }, [product.id, toolState.canClear, toolState.brushBounds]);

  useEffect(() => {
    if (!brushClearToken) return;
    previewRef.current?.clearStrokes();
  }, [brushClearToken]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta =
        event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * stage.clientHeight : event.deltaY;
      zoom.applyWheelDelta(delta);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [zoom.applyWheelDelta]);

  return (
    <div className="workspace-surface-panel image-studio-workspace-panel poster-editor-panel">
      <div className="creator-ppt-toolbar image-studio-toolbar">
        <div className="creator-ppt-toolbar-page">
          <strong>{product.title}</strong>
        </div>
        <div className="creator-ppt-toolbar-tools" role="toolbar" aria-label="单张图片编辑">
          <ImagePreviewZoomControls
            scale={zoom.scale}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            onReset={zoom.reset}
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
          />
          {canvaGenerated ? (
            <>
              <button
                data-action="secondary"
                type="button"
                className="creator-ppt-tool is-canva"
                onClick={() => onToast?.('已打开 Canva 编辑页（演示）')}
              >
                去 Canva 编辑
              </button>
              <button
                data-action="secondary"
                type="button"
                className="creator-ppt-tool is-canva"
                onClick={() => onToast?.('sync-canva')}
              >
                同步 Canva 编辑结果
              </button>
            </>
          ) : (
            <>
              <button
                data-pearl-action
                type="button"
                className={`creator-ppt-tool ${toolState.brushActive ? 'primary active' : ''}`}
                aria-pressed={toolState.brushActive}
                onClick={() => previewRef.current?.setBrushActive(!toolState.brushActive)}
              >
                <Paintbrush className="h-3.5 w-3.5" />
                画笔圈选
              </button>
              {product.editable ? (
                <button
                  data-pearl-action
                  type="button"
                  className="creator-ppt-tool"
                  onClick={() => onManualEdit?.(product.id)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  手动编辑
                </button>
              ) : null}
              <button
                data-pearl-action
                type="button"
                className={`creator-ppt-tool ${toolState.eraserActive ? 'primary active' : ''}`}
                onClick={() => previewRef.current?.setEraserActive(!toolState.eraserActive)}
              >
                <Eraser className="h-3.5 w-3.5" />
                橡皮擦
              </button>
            </>
          )}
        </div>
      </div>
      <div
        ref={stageRef}
        className={`image-studio-stage poster-editor-stage ${square ? 'is-square' : landscape ? 'is-landscape' : 'is-portrait'}`}
      >
        <ImagePreviewZoomViewport
          scale={zoom.scale}
          offset={zoom.offset}
          onOffsetChange={zoom.setOffset}
          allowPan={!toolState.brushActive && !toolState.eraserActive}
        >
          <SelectableSvgPreview
            ref={previewRef}
            key={`${product.id}-${product.svgMarkup ? product.svgMarkup.length : 0}-${product.imageUrl.length}`}
            svgMarkup={svgMarkup}
            imageSrc={product.imageUrl}
            selectedId={null}
            disableSelect
            hideToolbar
            disabled={canvaGenerated}
            onSelect={() => undefined}
            trackBrushBounds
            onToolStateChange={setToolState}
          />
        </ImagePreviewZoomViewport>
      </div>
    </div>
  );
}

export function PosterStudioCenter({
  state,
  onChange,
  onOpenEditor,
  onManualEdit,
  onRegenerate,
  onResize,
  onExpand,
  onRetry,
  onDropProduct,
  onToast,
  onRename,
  onBrushChange,
  brushClearToken,
  onSyncCanva,
  onBeforeRemove,
}: {
  state: ImageStudioState;
  onChange: (updater: (prev: ImageStudioState) => ImageStudioState) => void;
  onOpenEditor: (productId: string) => void;
  onManualEdit?: (productId: string) => void;
  onRegenerate: (productId: string) => void;
  onResize?: (productId: string, size: PosterResizeTarget) => void;
  onExpand?: (productId: string, expansion: PosterExpansion) => void;
  onRetry: (productId: string) => void;
  onDropProduct: (productId: string, world: { x: number; y: number }) => void;
  onToast: (message: string) => void;
  onRename?: (productId: string, title: string) => void;
  onBrushChange?: (productId: string, active: boolean, bounds?: SelectableSvgBrushBounds) => void;
  brushClearToken?: number;
  onSyncCanva?: (productId: string) => void;
  onBeforeRemove?: (productIds: string[]) => boolean;
}) {
  const editing =
    state.activeTab !== 'canvas'
      ? state.products.find((item) => item.id === state.activeTab) || null
      : null;
  if (editing?.status === 'generating' || editing?.status === 'failed') {
    return (
      <div className="workspace-surface-panel image-studio-workspace-panel poster-editor-panel">
        <div className="creator-ppt-toolbar image-studio-toolbar">
          <div className="creator-ppt-toolbar-page"><strong>{editing.title}</strong></div>
        </div>
        <div className="poster-editor-generating" role="status">
          {editing.status === 'failed' ? (
            <div className="poster-canvas-placeholder is-failed">
              <span>生成失败</span>
              <button type="button" onClick={() => onRetry(editing.id)}>重试</button>
            </div>
          ) : (
            <div className="poster-canvas-placeholder">
              <RefreshCw className="h-4 w-4 poster-spin" />
              <span>生成中</span>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (editing) {
    return (
      <PosterStudioEditor
        key={editing.id}
        product={editing}
        onManualEdit={onManualEdit}
        onToast={(message) => {
          if (message === 'sync-canva') onSyncCanva?.(editing.id);
          else onToast(message);
        }}
        onBrushChange={onBrushChange}
        brushClearToken={brushClearToken}
      />
    );
  }
  return (
    <PosterStudioCanvas
      state={state}
      onChange={onChange}
      onOpenEditor={onOpenEditor}
      onRegenerate={onRegenerate}
      onResize={onResize}
      onExpand={onExpand}
      onRetry={onRetry}
      onDropProduct={onDropProduct}
      onToast={onToast}
      onRename={onRename}
      onBeforeRemove={onBeforeRemove}
    />
  );
}

export function placeDroppedPosterProduct(
  state: ImageStudioState,
  productId: string,
  world?: { x: number; y: number }
): ImageStudioState {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return state;
  if (product.onCanvas !== false && !world) {
    return {
      ...state,
      autoSelected:false, selectedIds: [productId],
      currentProductId: productId,
      activeTab: 'canvas',
      locateProductId: productId,
    };
  }
  const landscape = isLandscapeProduct(product);
  const view = state.canvasView;
  const visibleCenter =
    !world && view
      ? {
          x: (view.width / 2 - view.panX) / view.zoom - (product.displayWidth ?? 180) / 2,
          y: (view.height / 2 - view.panY) / view.zoom - (product.displayHeight ?? 180) / 2,
        }
      : null;
  const placed =
    product.onCanvas === false || world
      ? nextPosterPlacement(
          state.products.filter((item) => item.id !== productId),
          landscape
        )
      : null;
  return {
    ...state,
    products: state.products.map((item) =>
      item.id === productId
        ? {
            ...item,
            onCanvas: true,
            x: world?.x ?? visibleCenter?.x ?? placed?.x ?? item.x,
            y: world?.y ?? visibleCenter?.y ?? placed?.y ?? item.y,
            displayWidth: item.displayWidth ?? placed?.displayWidth,
            displayHeight: item.displayHeight ?? placed?.displayHeight,
          }
        : item
    ),
    autoSelected:false, selectedIds: [productId],
    currentProductId: productId,
    activeTab: 'canvas',
    locateProductId: productId,
  };
}
