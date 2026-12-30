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
  Group,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Paintbrush,
  Pencil,
  Ratio,
  RefreshCw,
  Scissors,
  Star,
  Type,
  ImagePlus,
  Shapes,
  Trash2,
  Ungroup,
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
import {
  cleanCanvasGroups, expandCanvasGroups, groupCanvasSelection, marqueeBounds,
  marqueeSelection, posterBounds, toggleCanvasSelection, type PosterCanvasGroup,
} from '@/lib/posterCanvasSelection';
import { localPosterImage } from '@/lib/posterFiles';
import { PosterLayerEditor } from './PosterLayerEditor';
import type { PosterTool } from '@/lib/posterLayers';
import type { TaskProduct } from '@/lib/products';
import { PosterExpandPreview } from './PosterExpandPreview';
import '@/styles/poster-canvas-tools.css';
import '@/styles/poster-selection.css';

export const POSTER_PRODUCT_DRAG = 'application/x-poster-product-id';
export const POSTER_INPUT_DRAG = 'application/x-poster-input-id';

export type PosterResizeTarget = PosterSizeId | { width: number; height: number };
type CanvasActions = {
  onCutout: (ids: string[]) => void;
  onBatchEdit: (ids: string[]) => void;
  onBatchRegenerate: (ids: string[]) => void;
  onBatchResize: (ids: string[], size: PosterResizeTarget) => void;
  onExport: (ids: string[]) => void;
  onToggleFavorite: (id: string) => void;
  favoriteIds: ReadonlySet<string>;
  processingIds: ReadonlySet<string>;
};
type EditorActions = Pick<CanvasActions, 'onCutout' | 'onExport' | 'processingIds'> & {
  task?: string;
  brand: TaskProduct | null;
  onSaveLayers: (product: ImageStudioProduct, blob: Blob) => Promise<void>;
};
export type PosterWorkspaceActions = CanvasActions & EditorActions;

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
  label = '图片名称',
  className,
  inputClassName,
  onStartEdit,
  onCommit,
  onCancel,
}: {
  value: string;
  editing: boolean;
  label?: string;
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
      aria-label={label}
      onChange={(event) => setDraft(event.target.value)}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onBlur={() => onCommit(draft)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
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
  mixed,
  naturalWidth,
  naturalHeight,
  onPick,
  opensDown,
  maxHeight,
}: {
  currentSizeId: PosterSizeId;
  mixed: boolean;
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
              className={!mixed && preset.id === currentSizeId ? 'is-active' : ''}
              onClick={() => onPick(preset.id)}
            >
              <span>{preset.label}</span>
              {!mixed && preset.naturalWidth === naturalWidth && preset.naturalHeight === naturalHeight ? <small>当前</small> : null}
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
  grouped,
  busy,
  mixed,
  skipManual,
  onGroup,
  onCutout,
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
  grouped: boolean;
  busy: boolean;
  mixed: boolean;
  skipManual: boolean;
  onGroup: () => void;
  onCutout: () => void;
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
  const action = (label: string) => (multi ? '批量' : '') + label;
  const grouping = grouped ? '取消组合' : '打组';
  return (
    <div className="poster-canvas-floatbar" role="toolbar" aria-label={multi ? '批量图片操作' : '图片操作'}>
      {multi && (
        <button type="button" title={grouping} aria-label={grouping} onClick={onGroup}>
          {grouped ? <Ungroup size={15} /> : <Group size={15} />}
        </button>
      )}
      <button type="button" title={multi ? '批量编辑（统一添加图片、文字、品牌元素）' : '编辑'} aria-label={action('编辑')} disabled={busy} onClick={onEdit}>
        <Pencil size={14} />
      </button>
      {canRegenerate && (
        <button type="button" title={skipManual ? '批量重新生成（跳过手动编辑图）' : action('重新生成')}
          aria-label={action('重新生成')} disabled={busy} onClick={onRegenerate}>
          <RefreshCw size={14} />
        </button>
      )}
      <button type="button" title={action('抠图')} aria-label={action('抠图')} disabled={busy} onClick={onCutout}>
        <Scissors size={15} />
      </button>
      <div className="poster-canvas-size-wrap">
        <button
          type="button" title={action('调整尺寸')} aria-label={action('调整尺寸')}
          disabled={busy} aria-expanded={menuOpen === 'size'}
          className={menuOpen === 'size' ? 'is-active' : ''}
          onClick={() => onToggleMenu('size')}
        >
          <Ratio size={14} />
        </button>
        {menuOpen === 'size' && !busy && (
          <PosterSizeMenu currentSizeId={currentSizeId} mixed={mixed} naturalWidth={naturalWidth}
            naturalHeight={naturalHeight} opensDown={opensDown} maxHeight={menuMaxHeight} onPick={onPickSize} />
        )}
      </div>
      {!multi && (
        <button type="button" title="扩图" aria-label="扩图" disabled={busy} aria-expanded={menuOpen === 'expand'}
          className={menuOpen === 'expand' ? 'is-active' : ''} onClick={() => onToggleMenu('expand')}>
          <Expand size={14} />
        </button>
      )}
      <button type="button" title={action('导出')} aria-label={action('导出')} disabled={busy} onClick={onDownload}>
        <Download className="h-3.5 w-3.5" />
      </button>
      <button type="button" title={action('从画布移除')} aria-label={action('从画布移除')} disabled={busy} onClick={onDelete}>
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function PosterStudioCanvas({
  state,
  onCutout, onBatchEdit, onBatchRegenerate, onBatchResize, onExport, onToggleFavorite, favoriteIds, processingIds,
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
}: CanvasActions & {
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
  const [marquee, setMarquee] = useState<{
    box: ReturnType<typeof marqueeBounds>;
    ids: string[];
  } | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const snapshotLayout = () => ({
    canvasGroups: state.canvasGroups,
    nextCanvasGroup: state.nextCanvasGroup,
    selectedIds: state.selectedIds,
    products: state.products.map((item) => ({
      id: item.id,
      x: item.x,
      y: item.y,
      displayWidth: item.displayWidth,
      displayHeight: item.displayHeight,
      onCanvas: item.onCanvas,
    })),
  });

  const historyRef = useRef<Array<ReturnType<typeof snapshotLayout>>>([]);
  const futureRef = useRef<typeof historyRef.current>([]);

  const pushHistory = () => {
    historyRef.current = [...historyRef.current.slice(-39), snapshotLayout()];
    futureRef.current = [];
  };

  const applyLayout = (layout: typeof historyRef.current[number]) => {
    const byId = new Map(layout.products.map((item) => [item.id, item]));
    onChange((prev) => {
      const products = prev.products.map((item) => {
        const saved = byId.get(item.id);
        return saved ? { ...item, ...saved } : item;
      });
      const selectedIds = layout.selectedIds.filter(id => products.some(item => item.id === id && item.onCanvas !== false));
      return {
        ...prev, products, selectedIds, autoSelected: false, currentProductId: selectedIds[0] ?? prev.currentProductId,
        canvasGroups: cleanCanvasGroups(layout.canvasGroups, products), nextCanvasGroup: layout.nextCanvasGroup,
      };
    });
  };
  const dragRef = useRef<{
    kind: 'pan' | 'move' | 'resize' | 'marquee';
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
    initialSelection?: string[];
    clickSelection?: string[];
    moved?: boolean;
  } | null>(null);

  const items = useMemo(() => canvasItems(state), [state.products]);
  const groups = useMemo(() => cleanCanvasGroups(state.canvasGroups, items), [state.canvasGroups, items]);
  const selected = useMemo(() => state.selectedIds.flatMap(id => {
    const product = items.find(item => item.id === id);
    return product ? [product] : [];
  }), [state.selectedIds, items]);
  const selectedIds = selected.map(item => item.id);
  const selectedGroup = groups.find(group => group.memberIds.length === selected.length &&
    group.memberIds.every(id => selectedIds.includes(id)));
  const multi = selected.length > 1;
  const busy = selected.some(p => processingIds.has(p.id));
  const primary = selected[0] || null;

  useEffect(() => {
    setToolMenuOpen(null);
  }, [state.selectedIds, selectMode, busy]);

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

  const groupSelection = () => {
    if (!multi || !selected.every(p => p.status === 'ready')) return;
    pushHistory();
    if (selectedGroup) {
      onChange(prev => ({ ...prev, canvasGroups: groups.filter(g => g.id !== selectedGroup.id) }));
    } else {
      const id = 'group_' + crypto.randomUUID();
      onChange(prev => groupCanvasSelection(prev, id));
    }
    setSelectMode(false);
    setToolMenuOpen(null);
  };

  const renameGroup = (group: PosterCanvasGroup, next: string) => {
    setRenamingId(null);
    const name = next.trim();
    if (!name || name === group.name) return;
    pushHistory();
    onChange(prev => ({
      ...prev,
      canvasGroups: prev.canvasGroups?.map(g => g.id === group.id ? { ...g, name } : g),
    }));
  };

  const removeSelected = () => {
    if (!selected.length) return;
    pushHistory();
    const ids = new Set(selected.map((item) => item.id));
    onChange((prev) => {
      const openTabIds = prev.openTabIds.filter((id) => !ids.has(id));
      const products = prev.products.map(item => ids.has(item.id) ? { ...item, onCanvas: false } : item);
      return {
        ...prev,
        products, canvasGroups: cleanCanvasGroups(prev.canvasGroups, products),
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
    if (busy) { onToast('图片处理中，请稍后再移除'); return; }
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
      if ((event.target as Element).closest('.poster-tool-menu')) return;
      event.preventDefault();
      if (dragRef.current) return;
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
      if (document.querySelector('dialog[open]') || !viewportRef.current?.getClientRects().length) return;
      if (event.key === 'Escape' && toolMenuOpen) {
        event.preventDefault();
        setToolMenuOpen(null);
        return;
      }
      if (toolMenuOpen === 'expand' || removeConfirmOpen) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.key === 'Escape' && dragRef.current?.kind === 'marquee') {
        dragRef.current = null;
        setMarquee(null);
        return;
      }
      if (event.code === 'Space' && !target?.closest('button')) {
        event.preventDefault();
        setSpacePan(true);
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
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
    const onBlur = () => {
      setSpacePan(false);
      dragRef.current = null;
      setMarquee(null);
      setSnapGuides({});
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (removeConfirmOpen || !event.isPrimary) return;
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target as HTMLElement;
    if (toolMenuOpen && !target.closest('.poster-canvas-size-wrap')) setToolMenuOpen(null);
    setSnapGuides({});
    if (target.closest('button, input, .poster-canvas-floatbar, .poster-canvas-group-label, .poster-canvas-name')) return;
    const card = target.closest<HTMLElement>('[data-poster-id]');
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    const plainBackground = !card && !selectMode && !additive && !spacePan && event.button === 0;
    if (plainBackground || spacePan || event.button === 1) {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        kind: 'pan',
        clickSelection: plainBackground ? [] : undefined,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originPanX: pan.x,
        originPanY: pan.y,
        moved: false,
      };
      return;
    }
    if (card && event.button === 0) {
      const productId = card.dataset.posterId || '';
      const product = items.find((item) => item.id === productId);
      if (!product) return;
      const members = expandCanvasGroups([productId], groups);
      if (selectMode || additive) {
        selectIds(toggleCanvasSelection(selectedIds, members));
        return;
      }
      // Clicking a selected card alone narrows the selection. Dragging it
      // preserves the whole selection and the distances between cards.
      const preserve = members.every(id => selectedIds.includes(id)) && selectedIds.length > members.length;
      const movingIds = preserve ? selectedIds : members;
      selectIds(movingIds);
      const origins: Record<string, { x: number; y: number }> = {};
      for (const item of items) {
        if (movingIds.includes(item.id)) origins[item.id] = { x: item.x ?? 0, y: item.y ?? 0 };
      }
      dragRef.current = {
        kind: 'move',
        clickSelection: preserve ? members : undefined,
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
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind: 'marquee',
      initialSelection: additive || selectMode ? selectedIds : [],
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
      moved: false,
    };
  };

  const selectionAt = (drag: NonNullable<typeof dragRef.current>, event: ReactPointerEvent<HTMLDivElement>) => {
    const box = marqueeBounds(
      clientToWorld(drag.startX, drag.startY),
      clientToWorld(event.clientX, event.clientY)
    );
    return { box, ids: marqueeSelection(box, items, groups, drag.initialSelection) };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      if (drag.kind === 'move' || drag.kind === 'resize') pushHistory();
      viewportRef.current?.setPointerCapture(event.pointerId);
    }
    if (drag.kind === 'marquee') {
      setMarquee(selectionAt(drag, event));
      return;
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
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setSnapGuides({});
    setMarquee(null);
    if (event.type !== 'pointerup') return;
    if (drag.kind === 'marquee') {
      const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 4;
      selectIds(moved ? selectionAt(drag, event).ids : drag.initialSelection ?? []);
    } else if (!drag.moved && drag.clickSelection) {
      selectIds(drag.clickSelection);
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
    const bounds = posterBounds(selected);
    const left = pan.x + (bounds.left + bounds.right) * .5 * zoom;
    const top = pan.y + bounds.top * zoom;
    const bottom = pan.y + bounds.bottom * zoom;
    const viewportWidth = state.canvasView?.width || viewportRef.current?.clientWidth || 0;
    const viewportHeight = state.canvasView?.height || viewportRef.current?.clientHeight || 0;
    const toolbarTop = clamp(bottom + (multi ? 14 : 8), 6, Math.max(6, viewportHeight - 50));
    const gutter = Math.min(viewportWidth / 2, 144);
    const above = toolbarTop - 8;
    const below = viewportHeight - toolbarTop - 48;
    const opensDown = above < 226 && below > above;
    const menuMaxHeight = Math.max(96, Math.min(280, opensDown ? below : above));
    return {
      name: { left, top: top - 8 },
      toolbar: {
        left: clamp(left, gutter, viewportWidth - gutter),
        top: toolbarTop,
      },
      opensDown,
      menuMaxHeight,
    };
  }, [pan.x, pan.y, primary, selected, multi, state.canvasView?.width, state.canvasView?.height, zoom]);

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
          <span className="poster-selection-summary">
            {marquee || multi ? '已选 ' + (marquee?.ids.length ?? selected.length) + ' 张' : selectMode ? '拖动框选 · 空格拖动画布' : '拖动画布 · Shift 拖动框选'}
          </span>
          <button
            type="button"
            title="开启后可点选多张或拖动框选。也可按住 Shift 拖动框选"
            className={selectMode ? 'is-active' : ''}
            aria-pressed={selectMode}
            onClick={() => setSelectMode(open => !open)}
          >
            {selectMode ? '完成选择' : '选择'}
          </button>
          <button type="button" disabled={!selected.length || busy} onClick={requestRemoveSelected}>
            从画布移除
          </button>
        </div>
      </div>
      <div
        ref={viewportRef}
        className={`poster-canvas-viewport${spacePan ? ' is-panning' : selectMode ? ' is-selecting' : ''}`}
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
          if ((event.target as HTMLElement).closest('button, input, .poster-canvas-group-label, .poster-canvas-name, .poster-canvas-floatbar')) return;
          const productId = card?.dataset.posterId;
          const product = items.find((item) => item.id === productId);
          if (product?.status === 'ready' && !processingIds.has(product.id)) onOpenEditor(product.id);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={onDrop}
      >
        {groups.map(group => {
          const box = posterBounds(items.filter(item => group.memberIds.includes(item.id)));
          const highlighted = group.memberIds.every(id => (marquee?.ids ?? selectedIds).includes(id));
          const top = pan.y + box.top * zoom - 7;
          const editName = () => {
            selectIds(group.memberIds);
            setRenamingId(group.id);
          };
          return (
            <div key={group.id} className={'poster-canvas-group' + (highlighted ? ' is-selected' : '')}
              style={{
                left: pan.x + box.left * zoom - 7, top,
                width: (box.right - box.left) * zoom + 14, height: (box.bottom - box.top) * zoom + 14,
              }}>
              <div className="poster-canvas-group-label" style={{ top: Math.max(-26, 3 - top) }}>
                {renamingId === group.id ? (
                  <PosterRenameField value={group.name} editing label="组合名称"
                    onStartEdit={editName} onCancel={() => setRenamingId(null)}
                    onCommit={name => renameGroup(group, name)} inputClassName="poster-canvas-name-input" />
                ) : (
                  <>
                    <button type="button" title={'选择整组「' + group.name + '」，双击修改名称'}
                      aria-label={'选择组合 ' + group.name} aria-pressed={highlighted}
                      onClick={event => selectIds(event.shiftKey || event.ctrlKey || event.metaKey
                        ? toggleCanvasSelection(selectedIds, group.memberIds) : group.memberIds)}
                      onDoubleClick={editName}>
                      <Group size={13} /><span>{group.name}</span>
                    </button>
                    <button type="button" title="修改组合名称" aria-label={'重命名组合 ' + group.name} onClick={editName}>
                      <Pencil size={12} />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
        <div
          className="poster-canvas-world"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          {items.map((product) => {
            const selectedItem = (marquee?.ids ?? selectedIds).includes(product.id);
            const favorite = favoriteIds.has(product.id);
            const processing = processingIds.has(product.id);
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
                  if (selectMode || processing || (event.target as HTMLElement).closest('button')) return;
                  if (product.status === 'ready') onOpenEditor(product.id);
                }}
              >
                {selectMode ? (
                  <span className={`poster-canvas-check ${selectedItem ? 'is-on' : ''}`} aria-hidden>
                    {selectedItem ? <Check className="h-3 w-3" /> : null}
                  </span>
                ) : null}
                {product.status === 'generating' ? (
                  <div className="poster-canvas-placeholder" role="status">
                    <RefreshCw className="h-4 w-4 poster-spin" />
                    <span>{product.manualAction === 'cutout' ? '抠图中' : '生成中'}</span>
                  </div>
                ) : product.status === 'failed' ? (
                  <div className="poster-canvas-placeholder is-failed">
                    <span>{product.manualAction === 'cutout' ? '抠图失败' : '生成失败'}</span>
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
                {product.status === 'ready' && (
                  <button type="button" className="poster-canvas-star"
                    style={{ transform: 'scale(' + (1 / zoom) + ')' }}
                    aria-pressed={favorite} disabled={processing}
                    aria-label={(favorite ? '取消收藏 ' : '收藏 ') + product.title}
                    title={favorite ? '取消收藏' : '收藏至个人收藏夹'}
                    onClick={() => onToggleFavorite(product.id)}>
                    <Star size={16} strokeWidth={1.8} fill={favorite ? 'currentColor' : 'none'} />
                  </button>
                )}
                {processing && !items.some(p => p.sourceProductId === product.id && p.manualAction === 'cutout' && p.status === 'generating') &&
                  <span className="poster-canvas-processing" role="status">
                  <RefreshCw className="poster-spin" size={16} />处理中
                </span>}
                {selectedItem && !selectMode && !marquee && !multi && !processing ? (
                  <button
                    type="button"
                    className="poster-canvas-handle"
                    aria-label="等比例缩放"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.preventDefault();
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
                      viewportRef.current?.setPointerCapture(event.pointerId);
                    }}
                  />
                ) : null}
              </article>
            );
          })}
        </div>
        {marquee && <div className="poster-canvas-marquee" aria-hidden style={{
          left: pan.x + marquee.box.left * zoom, top: pan.y + marquee.box.top * zoom,
          width: (marquee.box.right - marquee.box.left) * zoom, height: (marquee.box.bottom - marquee.box.top) * zoom,
        }} />}
        {snapGuides.vertical != null ? (
          <div className="poster-canvas-snap-guide is-vertical" style={{ left: pan.x + snapGuides.vertical * zoom }} aria-hidden="true" />
        ) : null}
        {snapGuides.horizontal != null ? (
          <div className="poster-canvas-snap-guide is-horizontal" style={{ top: pan.y + snapGuides.horizontal * zoom }} aria-hidden="true" />
        ) : null}
        {primary && selected.length === 1 && !selectMode && !marquee ? (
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
        {primary && selected.every(item => item.status === 'ready') && !marquee ? (
          <div className={`poster-canvas-floatbar-wrap${toolMenuOpen ? ' has-menu' : ''}`} style={selectionChrome?.toolbar}>
            <PosterCanvasToolbar
              multi={multi}
              busy={busy}
              grouped={Boolean(selectedGroup)}
              onGroup={groupSelection}
              onCutout={() => onCutout(selectedIds)}
              mixed={selected.some(p => p.naturalWidth !== primary.naturalWidth || p.naturalHeight !== primary.naturalHeight)}
              canRegenerate={selected.some(p => p.originKind !== 'manual')}
              skipManual={selected.some(p => p.originKind === 'manual')}
              menuOpen={toolMenuOpen}
              opensDown={Boolean(selectionChrome?.opensDown)}
              menuMaxHeight={selectionChrome?.menuMaxHeight ?? 240}
              currentSizeId={posterProductSizeId(primary)}
              naturalWidth={primary.naturalWidth || (isLandscapeProduct(primary) ? 1024 : 576)}
              naturalHeight={primary.naturalHeight || (isLandscapeProduct(primary) ? 576 : 1024)}
              onEdit={() => multi ? onBatchEdit(selectedIds) : onOpenEditor(primary.id)}
              onRegenerate={() => multi ? onBatchRegenerate(selected.filter(p => p.originKind !== 'manual').map(p => p.id)) : onRegenerate(primary.id)}
              onToggleMenu={(menu) => setToolMenuOpen((open) => open === menu ? null : menu)}
              onPickSize={(size) => {
                setToolMenuOpen(null);
                if (multi) onBatchResize(selectedIds, size);
                else onResize?.(primary.id, size);
              }}
              onDownload={() => onExport(selectedIds)}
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
  product, task, brand, onSaveLayers, onCutout, onExport, processingIds,
  onManualEdit,
  onToast,
  onBrushChange,
  brushClearToken,
}: EditorActions & {
  product: ImageStudioProduct;
  onManualEdit?: (productId: string) => void;
  onToast?: (message: string) => void;
  onBrushChange?: (productId: string, active: boolean, bounds?: SelectableSvgBrushBounds) => void;
  brushClearToken?: number;
}) {
  const [insertTool, setInsertTool] = useState<PosterTool | null>(null);
  const busy = processingIds.has(product.id);
  const previewRef = useRef<SelectableSvgPreviewHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [toolState, setToolState] = useState<SelectableSvgToolState>({
    brushActive: false,
    eraserActive: false,
    canClear: false,
  });
  const zoom = useImagePreviewZoom(product.id);
  // SVG <image> does not bubble load errors to the normal <img> fallback.
  const [restored, setRestored] = useState<{ original: string; src: string } | null>(null);
  useEffect(() => {
    if (!task || !product.imageUrl.startsWith('/api/posters/')) return;
    let disposed = false, url = '';
    void localPosterImage(task, product.imageUrl).then(blob => {
      if (!blob || disposed) return;
      url = URL.createObjectURL(blob);
      setRestored({ original: product.imageUrl, src: url });
    });
    return () => { disposed = true; if (url) URL.revokeObjectURL(url); };
  }, [product.imageUrl, task]);
  const src = restored?.original === product.imageUrl ? restored.src : product.imageUrl;
  const svgMarkup = imageProductSvg({ ...product, imageUrl: src });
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
        <div className="creator-ppt-toolbar-tools poster-single-tools" role="toolbar" aria-label="单张图片编辑">
          <ImagePreviewZoomControls
            scale={zoom.scale}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            onReset={zoom.reset}
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
          />
          <div className="poster-insert-tools">
            <button type="button" title="插入图片" aria-label="插入图片" disabled={busy} onClick={() => setInsertTool('image')}><ImagePlus size={16} /></button>
            <button type="button" title="插入文字" aria-label="插入文字" disabled={busy} onClick={() => setInsertTool('text')}><Type size={16} /></button>
            <button type="button" title="插入品牌元素" aria-label="插入品牌元素" disabled={busy} onClick={() => setInsertTool('brand')}><Shapes size={16} /></button>
            <button type="button" title="抠图" aria-label="抠图" disabled={busy} onClick={() => onCutout([product.id])}><Scissors size={16} /></button>
            <button type="button" title="导出图片" aria-label="导出图片" disabled={busy} onClick={() => onExport([product.id])}><Download size={16} /></button>
          </div>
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
      {busy && <div className="poster-edit-progress" role="status">正在处理图片…</div>}
      {insertTool && <PosterLayerEditor key={product.id} product={product} initialTool={insertTool}
        brand={brand} task={task} onSave={blob => onSaveLayers(product, blob)} onClose={() => setInsertTool(null)} />}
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
            imageSrc={src}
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
  state, task, brand, onSaveLayers,
  onCutout, onBatchEdit, onBatchRegenerate, onBatchResize, onExport, onToggleFavorite, favoriteIds, processingIds,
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
}: PosterWorkspaceActions & {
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
              <span>{editing.manualAction === 'cutout' ? '抠图失败' : '生成失败'}</span>
              <button type="button" onClick={() => onRetry(editing.id)}>重试</button>
            </div>
          ) : (
            <div className="poster-canvas-placeholder">
              <RefreshCw className="h-4 w-4 poster-spin" />
              <span>{editing.manualAction === 'cutout' ? '抠图中' : '生成中'}</span>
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
        task={task}
        brand={brand}
        onSaveLayers={onSaveLayers}
        onCutout={onCutout}
        onExport={onExport}
        processingIds={processingIds}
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
      onCutout={onCutout}
      onBatchEdit={onBatchEdit}
      onBatchRegenerate={onBatchRegenerate}
      onBatchResize={onBatchResize}
      onExport={onExport}
      onToggleFavorite={onToggleFavorite}
      favoriteIds={favoriteIds}
      processingIds={processingIds}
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
