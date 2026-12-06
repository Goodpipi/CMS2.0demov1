import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Eraser, Paintbrush } from 'lucide-react';
import {
  prepareEditableSvg,
  resolveEditableSvgSource,
  serializeSvgFromContainer,
  type SvgElementInfo,
} from '@/app/components/svgEditorUtils';
import { SvgImageMagicWand } from '@/app/components/SvgImageMagicWand';

export interface SelectableSvgSelection {
  id: string;
  label: string;
  isText: boolean;
  tag: string;
  /** 当前画布上带 data-edit-id 的 SVG，供右侧 AI 修改使用 */
  svgMarkup: string;
}

export interface SelectableSvgToolState {
  brushActive: boolean;
  eraserActive: boolean;
  canClear: boolean;
}

export interface SelectableSvgPreviewHandle {
  toggleBrush: () => void;
  setBrushActive: (active: boolean) => void;
  setEraserActive: (active: boolean) => void;
  clearStrokes: () => void;
  cancelTools: () => void;
  getToolState: () => SelectableSvgToolState;
}

interface SelectableSvgPreviewProps {
  /** 原始 SVG 字符串（优先） */
  svgMarkup?: string;
  /** data URL / 普通图片地址回退 */
  imageSrc: string;
  selectedId: string | null;
  onSelect: (selection: SelectableSvgSelection | null) => void;
  disabled?: boolean;
  className?: string;
  /** 隐藏内置工具条，改由外部 Toolbar 控制 */
  hideToolbar?: boolean;
  /** PPT 工作台：选中图片时在虚线框右上角显示魔法棒 */
  showImageMagicWand?: boolean;
  fitSlide?: boolean;
  onImageMagicWandClick?: () => void;
  /** 禁止点选 SVG 元素，仅保留画笔圈选 */
  disableSelect?: boolean;
  onToolStateChange?: (state: SelectableSvgToolState) => void;
}

function isLockedBackground(el: Element): boolean {
  return el.getAttribute('data-edit-id') === 'el-bg';
}

export const SelectableSvgPreview = forwardRef<
  SelectableSvgPreviewHandle,
  SelectableSvgPreviewProps
>(function SelectableSvgPreview(
  {
    svgMarkup,
    imageSrc,
    selectedId,
    onSelect,
    disabled = false,
    className = '',
    hideToolbar = false,
    showImageMagicWand = false,
    fitSlide = false,
    onImageMagicWandClick,
    disableSelect = false,
    onToolStateChange,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [imageAspect, setImageAspect] = useState<number>();
  const [brushActive, setBrushActive] = useState(false);
  const [eraserActive, setEraserActive] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);
  const [activeStroke, setActiveStroke] = useState('');
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef('');

  const prepared = useMemo(() => {
    if (fitSlide && !svgMarkup?.trim() && !imageSrc.startsWith('data:image/svg+xml')) return null;
    const raw = resolveEditableSvgSource(imageSrc, svgMarkup);
    if (!raw) return null;
    return prepareEditableSvg(raw);
  }, [fitSlide, imageSrc, svgMarkup]);
  const slideStyle = fitSlide ? { '--slide-aspect': prepared?.aspectRatio ?? imageAspect } as CSSProperties : undefined;

  useLayoutEffect(() => {
    const frame = editorRef.current;
    const deck = frame?.closest('.ppt-deck-view');
    if (!frame || !deck) return;
    const sync = () => {
      const workspace = deck.querySelector<HTMLElement>('.creator-ppt-workspace');
      const main = deck.querySelector<HTMLElement>('.creator-ppt-main');
      const toolbar = deck.querySelector<HTMLElement>('.ppt-preview-toolbar');
      if (workspace && main) {
        const workspaceStyle = getComputedStyle(workspace);
        const padTop = parseFloat(workspaceStyle.paddingTop) || 0;
        const padBottom = parseFloat(workspaceStyle.paddingBottom) || 0;
        const rowGap = parseFloat(workspaceStyle.rowGap) || 0;
        const marginTop = parseFloat(getComputedStyle(main).marginTop) || 0;
        const available = workspace.clientHeight - padTop - padBottom - (toolbar?.offsetHeight ?? 0) - rowGap - marginTop;
        const aspectValue = parseFloat(getComputedStyle(frame).getPropertyValue('--slide-aspect'));
        const aspect = Number.isFinite(aspectValue) && aspectValue > 0 ? aspectValue : 16 / 9;
        const fitted = Math.min(available, main.clientWidth / aspect);
        if (available > 80 && main.clientWidth > 80 && fitted > 80) {
          deck.style.setProperty('--ppt-rail-height', `${Math.round(fitted)}px`);
        }
      }
      const box = frame.getBoundingClientRect();
      if (box.width > 0) deck.style.setProperty('--ppt-slide-width', `${Math.round(box.width)}px`);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(frame);
    const workspace = deck.querySelector('.creator-ppt-workspace');
    const main = deck.querySelector('.creator-ppt-main');
    if (workspace) observer.observe(workspace);
    if (main) observer.observe(main);
    const inspector = deck.querySelector('.ppt-slide-inspector');
    if (inspector) observer.observe(inspector);
    const mutations = new MutationObserver(sync);
    if (inspector) mutations.observe(inspector, { attributes: true, attributeFilter: ['hidden'] });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      deck.style.removeProperty('--ppt-rail-height');
      deck.style.removeProperty('--ppt-slide-height');
      deck.style.removeProperty('--ppt-slide-width');
      deck.style.removeProperty('--ppt-thumb-span');
    };
  }, [prepared, loadFailed, imageAspect]);

  const canClear = strokes.length > 0 || Boolean(activeStroke);

  const drawActive = brushActive || eraserActive;

  const clearStrokes = useCallback(() => {
    setStrokes([]);
    activeStrokeRef.current = '';
    setActiveStroke('');
    drawingRef.current = false;
  }, []);

  const setBrush = useCallback(
    (active: boolean) => {
      setBrushActive(active);
      if (active) {
        setEraserActive(false);
        onSelect(null);
      }
    },
    [onSelect]
  );

  const setEraser = useCallback((active: boolean) => {
    setEraserActive(active);
    if (active) {
      setBrushActive(false);
      onSelect(null);
    }
  }, [onSelect]);

  const cancelTools = useCallback(() => {
    setBrushActive(false);
    setEraserActive(false);
    clearStrokes();
    onSelect(null);
  }, [clearStrokes, onSelect]);

  const toggleBrush = useCallback(() => {
    setBrush(!brushActive);
  }, [brushActive, setBrush]);

  useImperativeHandle(
    ref,
    () => ({
      toggleBrush,
      setBrushActive: setBrush,
      setEraserActive: setEraser,
      clearStrokes,
      cancelTools,
      getToolState: () => ({ brushActive, eraserActive, canClear }),
    }),
    [toggleBrush, setBrush, setEraser, clearStrokes, cancelTools, brushActive, eraserActive, canClear]
  );

  useEffect(() => {
    onToolStateChange?.({ brushActive, eraserActive, canClear });
  }, [brushActive, eraserActive, canClear, onToolStateChange]);

  useEffect(() => {
    setLoadFailed(!prepared);
  }, [prepared]);

  useEffect(() => {
    setBrushActive(false);
    setEraserActive(false);
    setStrokes([]);
    activeStrokeRef.current = '';
    setActiveStroke('');
    drawingRef.current = false;
  }, [prepared]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !prepared) return;
    host.querySelectorAll('.svg-edit-selected').forEach((node) => {
      node.classList.remove('svg-edit-selected');
    });
    if (!selectedId) return;
    const el = host.querySelector(`[data-edit-id="${CSS.escape(selectedId)}"]`);
    el?.classList.add('svg-edit-selected');
  }, [prepared, selectedId]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !prepared || disabled) return;

    host.querySelectorAll('[data-edit-id]').forEach((node) => {
      const svgNode = node as SVGElement;
      const locked = isLockedBackground(svgNode);
      svgNode.style.pointerEvents = locked || drawActive || disableSelect ? 'none' : 'all';
      svgNode.style.cursor = locked || drawActive || disableSelect ? 'default' : 'pointer';
    });

    if (drawActive || disableSelect) return;

    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element | null)?.closest?.('[data-edit-id]');
      if (!target || !host.contains(target)) {
        onSelect(null);
        return;
      }
      if (isLockedBackground(target)) {
        onSelect(null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const id = target.getAttribute('data-edit-id');
      if (!id) return;
      if (selectedId === id) {
        onSelect(null);
        return;
      }
      const tag = target.tagName.toLowerCase();
      const isText = tag === 'text' || tag === 'tspan';
      const meta: SvgElementInfo | undefined = prepared.elements.find((item) => item.id === id);
      const liveSvg = serializeSvgFromContainer(host);
      onSelect({
        id,
        label: meta?.label || (isText ? `文本: ${(target.textContent || '').trim().slice(0, 24)}` : tag),
        isText: meta?.isText ?? isText,
        tag,
        svgMarkup: liveSvg || prepared.svg,
      });
    };

    host.addEventListener('click', onClick);
    return () => host.removeEventListener('click', onClick);
  }, [prepared, disabled, onSelect, drawActive, disableSelect, selectedId]);

  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1000;
    const y = ((event.clientY - rect.top) / rect.height) * 1000;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const eraseNear = (point: string) => {
    const [x, y] = point.split(',').map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    setStrokes((prev) =>
      prev.filter((item) =>
        item.split(/\s+/).every((pair) => {
          const [px, py] = pair.split(',').map(Number);
          return !Number.isFinite(px) || Math.hypot(px - x, py - y) >= 46;
        })
      )
    );
  };

  const finishStroke = () => {
    const completedStroke = activeStrokeRef.current;
    if (completedStroke) setStrokes((prev) => [...prev, completedStroke]);
    activeStrokeRef.current = '';
    setActiveStroke('');
    drawingRef.current = false;
  };

  const toolbar =
    !disabled && !hideToolbar ? (
      <div className="image-draw-toolbar">
        <button
          type="button"
          className={`btn image-draw-tool ${brushActive ? 'primary active' : 'soft'}`}
          onClick={toggleBrush}
        >
          <Paintbrush className="h-3.5 w-3.5" />
          画笔
        </button>
        <button
          type="button"
          className="btn soft image-draw-tool"
          disabled={!canClear}
          onClick={clearStrokes}
        >
          <Eraser className="h-3.5 w-3.5" />
          清除
        </button>
      </div>
    ) : null;

  if (!prepared || loadFailed) {
    return (
      <div ref={editorRef} className={`image-draw-editor selectable-svg-preview is-fallback ${className}`.trim()} style={slideStyle}>
        {toolbar}
        <div className="image-draw-canvas">
          <img src={imageSrc} alt="" draggable={false} onLoad={fitSlide ? (event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalHeight > 0) setImageAspect(naturalWidth / naturalHeight);
          } : undefined} />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={editorRef}
      className={`image-draw-editor selectable-svg-preview ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
      style={slideStyle}
    >
      {toolbar}
      <div ref={canvasRef} className="image-draw-canvas">
        <div
          ref={hostRef}
          className="selectable-svg-host"
          dangerouslySetInnerHTML={{ __html: prepared.svg }}
        />
        {showImageMagicWand ? (
          <SvgImageMagicWand
            hostRef={hostRef}
            frameRef={canvasRef}
            selectedId={selectedId}
            onClick={onImageMagicWandClick}
          />
        ) : null}
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className={`image-draw-layer ${drawActive ? 'active' : ''} ${eraserActive ? 'is-eraser' : ''}`}
          onPointerDown={(event) => {
            if (disabled) return;
            const point = pointFromEvent(event);
            if (eraserActive) {
              event.currentTarget.setPointerCapture(event.pointerId);
              drawingRef.current = true;
              eraseNear(point);
              return;
            }
            if (!brushActive) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drawingRef.current = true;
            activeStrokeRef.current = point;
            setActiveStroke(point);
          }}
          onPointerMove={(event) => {
            if (!drawingRef.current) return;
            const point = pointFromEvent(event);
            if (eraserActive) {
              eraseNear(point);
              return;
            }
            if (!brushActive) return;
            activeStrokeRef.current = `${activeStrokeRef.current} ${point}`;
            setActiveStroke(activeStrokeRef.current);
          }}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        >
          {strokes.map((points, index) => (
            <polyline key={index} points={points} className="image-draw-stroke" />
          ))}
          {activeStroke && <polyline points={activeStroke} className="image-draw-stroke" />}
        </svg>
      </div>
    </div>
  );
});
