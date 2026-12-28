import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Bold, ChevronLeft, ChevronRight, ImagePlus, Layers, Shapes, Trash2, Type, X } from 'lucide-react';
import { WorkbenchDialog } from './WorkbenchDialog';
import { PosterBrandAssetPickerDialog } from './PosterBrandDialogs';
import type { ImageStudioProduct } from '@/lib/imageStudioMocks';
import type { TaskProduct } from '@/lib/products';
import { posterBrandPalette } from '@/lib/posterBrandGuidelines';
import { encodePoster, loadPosterBitmap } from '@/lib/posterBitmap';
import { drawPosterLayers, fitLayer, layersForFrame, moveLayer, type LayerPlacement, type PosterLayer, type PosterTool } from '@/lib/posterLayers';
import '@/styles/poster-layer-editor.css';

interface Props {
  product: ImageStudioProduct;
  initialTool: PosterTool | 'none';
  batchProducts?: ImageStudioProduct[];
  brand: TaskProduct | null;
  task?: string;
  onSave?: (blob: Blob) => Promise<void>;
  onSaveBatch?: (edits: { product: ImageStudioProduct; blob: Blob }[]) => Promise<void>;
  onClose: () => void;
}

const nameOf = (layer: PosterLayer) => layer.kind === 'text' ? layer.text.trim() || '输入文字' : layer.name;
const tools = [
  { id: 'image', title: '插入图片', Icon: ImagePlus },
  { id: 'text', title: '插入文字', Icon: Type },
  { id: 'brand', title: '品牌元素', Icon: Shapes },
] as const;

export function PosterLayerEditor({ product, initialTool, brand, task, onSave, onClose, batchProducts, onSaveBatch }: Props) {
  const targets = batchProducts && batchProducts.length > 1 ? batchProducts : [product];
  const batch = targets.length > 1;
  const [index, setIndex] = useState(0);
  const preview = targets[index] ?? targets[0];
  const [base, setBase] = useState<HTMLImageElement | null>(null);
  const [placements, setPlacements] = useState<LayerPlacement[]>([]);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState<'loading' | 'saving' | null>(null);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [viewport, setViewport] = useState({ width: 1, height: 1 });
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const started = useRef(false);
  const drag = useRef<{ origin: PosterLayer; x: number; y: number; scale: number; resize: boolean; pointer: number } | null>(null);
  const frame = {
    width: base?.naturalWidth || preview.naturalWidth || 1,
    height: base?.naturalHeight || preview.naturalHeight || 1,
  };
  const layers = useMemo(() => layersForFrame(placements, frame), [placements, frame.width, frame.height]);
  const scale = Math.min(viewport.width / frame.width, viewport.height / frame.height);
  const current = layers.find(layer => layer.id === selected);
  const colors = Array.from(new Set(['#12364D', '#FFFFFF', ...posterBrandPalette(brand)]));
  const empty = layers.some(layer => layer.kind === 'text' && !layer.text.trim());

  useEffect(() => {
    let active = true;
    loadPosterBitmap(preview.imageUrl, task).then(image => {
      if (active) setBase(image);
    }).catch(() => {
      if (active) setError('无法读取原图，请重新打开图片后再试。');
    });
    return () => { active = false; };
  }, [preview.id, preview.imageUrl, task]);

  function navigate(next: number) {
    if (busy || !targets[next]) return;
    drag.current = null;
    setError('');
    setBase(null);
    setIndex(next);
  }

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setViewport({ width, height });
    });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const surface = canvas.current;
    if (!surface || !base) return;
    const ratio = Math.min(1, scale * Math.min(2, window.devicePixelRatio || 1));
    const width = Math.max(1, Math.round(frame.width * ratio));
    const height = Math.max(1, Math.round(frame.height * ratio));
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    const ctx = surface.getContext('2d');
    if (ctx) drawPosterLayers(ctx, base, layers, frame);
  }, [base, layers, scale, frame.width, frame.height]);

  function fit(layer: PosterLayer) {
    return fitLayer(layer, frame, canvas.current!.getContext('2d')!);
  }

  function add(items: PosterLayer[]) {
    if (!items.length) return;
    const positioned = items.map((item, index) => {
      const sized = fit(item);
      const offset = ((layers.length + index) % 6) * 0.04;
      return moveLayer(sized, frame, (frame.width - sized.width) / 2 + offset * frame.width,
        (frame.height - sized.height) / 2 + offset * frame.height);
    });
    setPlacements(prev => [...prev, ...positioned.map(layer => ({ layer, frame }))]);
    setSelected(items[items.length - 1].id);
  }

  function insert(kind: PosterTool) {
    if (!base || busy) return;
    setError('');
    if (kind === 'image') return input.current?.click();
    if (kind === 'brand') return setPicker(true);
    const blank = layers.find(layer => layer.kind === 'text' && !layer.text.trim());
    if (blank) setSelected(blank.id);
    else add([{
      id: crypto.randomUUID(), kind: 'text', x: 0, y: 0, width: 0, height: 0, text: '',
      size: Math.max(1, Math.round(Math.min(frame.width, frame.height) / 14)), color: colors[0], bold: true,
    }]);
    requestAnimationFrame(() => textInput.current?.focus());
  }

  useEffect(() => {
    if (!base || started.current) return;
    started.current = true;
    if (initialTool !== 'none' && (initialTool !== 'image' || navigator.userActivation?.isActive)) insert(initialTool);
  }, [base, initialTool]);

  async function insertImages(sources: { name: string; file?: File; url?: string }[]) {
    if (!sources.length || busy || !base) return;
    setBusy('loading');
    setError('');
    const loaded: PosterLayer[] = [];
    const failures: string[] = [];
    try {
      for (const { name, file, url } of sources) {
        if (file && (file.size > 10 * 1024 * 1024 || !/\.(png|jpe?g|webp)$/i.test(name))) {
          failures.push(name + ' 请选择 10 MB 以内的 PNG、JPG 或 WebP 文件。');
          continue;
        }
        const address = file ? URL.createObjectURL(file) : url;
        if (!address) continue;
        try {
          const bitmap = await loadPosterBitmap(address);
          const fraction = file ? 0.4 : 0.24;
          const width = Math.min(frame.width, frame.height * bitmap.naturalWidth / bitmap.naturalHeight) * fraction;
          loaded.push({ id: crypto.randomUUID(), kind: file ? 'image' : 'brand', name, bitmap,
            x: 0, y: 0, width, height: 0 });
        } catch {
          failures.push('无法读取「' + name + '」，请检查图片。');
        } finally {
          if (file) URL.revokeObjectURL(address);
        }
      }
      if (canvas.current) add(loaded);
      setError(failures.join(' '));
    } finally {
      setBusy(null);
    }
  }

  function change(next: PosterLayer) {
    setPlacements(prev => prev.map(item => item.layer.id === next.id ? { layer: next, frame } : item));
  }

  function resize(item: PosterLayer, size: number) {
    change(fit(item.kind === 'text' ? { ...item, size } : { ...item, width: Math.round(size) }));
  }

  function reorder(direction: number) {
    const index = layers.findIndex(layer => layer.id === selected);
    if (index < 0 || !layers[index + direction]) return;
    const copy = placements.slice();
    copy.splice(index + direction, 0, ...copy.splice(index, 1));
    setPlacements(copy);
  }

  function remove(id: string) {
    const next = placements.filter(item => item.layer.id !== id);
    setPlacements(next);
    setSelected(next[next.length - 1]?.layer.id ?? '');
    setError('');
  }

  function begin(event: PointerEvent<HTMLButtonElement>, item: PosterLayer) {
    if (busy || event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelected(item.id);
    drag.current = { origin: item, x: event.clientX, y: event.clientY, pointer: event.pointerId,
      scale, resize: (event.target as HTMLElement).hasAttribute('data-resize') };
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId || busy) return;
    const { origin } = start;
    const dx = (event.clientX - start.x) / start.scale;
    const dy = (event.clientY - start.y) / start.scale;
    if (start.resize) {
      const ratio = 1 + (dx * origin.width + dy * origin.height) / (origin.width ** 2 + origin.height ** 2);
      resize(origin, (origin.kind === 'text' ? origin.size : origin.width) * ratio);
    } else change(moveLayer(origin, frame, origin.x + dx, origin.y + dy));
  }

  async function save() {
    if (!base || !layers.length || empty || busy) return;
    setBusy('saving');
    setError('');
    const output = document.createElement('canvas');
    try {
      const edits: { product: ImageStudioProduct; blob: Blob }[] = [];
      // Keep only the current preview and one more decoded base in memory.
      for (const target of targets) {
        const bitmap = target.id === preview.id ? base : await loadPosterBitmap(target.imageUrl, task)
          .catch(() => { throw new Error('无法读取「' + target.title + '」，请检查原图后重试。'); });
        const size = { width: bitmap.naturalWidth, height: bitmap.naturalHeight };
        output.width = size.width;
        output.height = size.height;
        const ctx = output.getContext('2d');
        if (!ctx) throw new Error('无法创建图片，请重试。');
        drawPosterLayers(ctx, bitmap, layersForFrame(placements, size), size);
        edits.push({ product: target, blob: await encodePoster(output, 'image/png') });
        output.width = output.height = 0;
      }
      if (batch && onSaveBatch) await onSaveBatch(edits);
      else if (!batch && onSave) await onSave(edits[0].blob);
      else throw new Error('保存功能暂不可用，请重新打开编辑页。');
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败，请重试。');
    } finally {
      output.width = output.height = 0;
      setBusy(null);
    }
  }

  function close() {
    if (busy === 'saving') return;
    if (discard) setDiscard(false);
    else if (layers.length) setDiscard(true);
    else onClose();
  }

  return (
    <WorkbenchDialog label={batch ? '批量编辑海报元素' : '编辑海报元素'} className="modal-bg show poster-layer-shell" onClose={close}>
      <section className="modal poster-layer-editor">
        <header>
          <strong title={preview.title}>{batch ? `批量编辑 · ${targets.length} 张图片` : preview.title}</strong>
          <div className="pl-tools" role="group" aria-label="插入元素">
            {tools.map(({ id, title, Icon }) => <button type="button" key={id}
              disabled={!base || !!busy} onClick={() => insert(id)}>
              <Icon size={16} />{title}
            </button>)}
            <input hidden type="file" ref={input} accept=".png,.jpg,.jpeg,.webp" multiple onChange={event => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              void insertImages(files.map(file => ({ file, name: file.name })));
            }} />
          </div>
          <button type="button" aria-label="关闭编辑" onClick={close} disabled={busy === 'saving'}><X size={18} /></button>
        </header>
        {batch && <div className="pl-batch">
          <div role="group" aria-label="切换预览">
            <button type="button" aria-label="预览上一张" disabled={!!busy || index === 0} onClick={() => navigate(index - 1)}><ChevronLeft size={16} /></button>
            <span aria-live="polite">{index + 1} / {targets.length}</span>
            <button type="button" aria-label="预览下一张" disabled={!!busy || index >= targets.length - 1} onClick={() => navigate(index + 1)}><ChevronRight size={16} /></button>
          </div>
          <strong title={preview.title}>{preview.title}</strong>
          <span>修改同步应用至全部 {targets.length} 张，保留原图。</span>
        </div>}
        <div className="pl-body">
          <div className="pl-stage" ref={stage}>
            {base ? <div className="pl-paper" style={{ width: frame.width * scale, height: frame.height * scale }}>
              <canvas ref={canvas} aria-label="海报预览" onPointerDown={() => setSelected('')} />
              {layers.map(item => <button key={item.id} className="pl-object" type="button"
                aria-label={nameOf(item)} aria-pressed={item.id === selected} disabled={!!busy}
                style={{ left: item.x * scale, top: item.y * scale, width: item.width * scale, height: item.height * scale }}
                onFocus={() => setSelected(item.id)}
                onPointerDown={event => begin(event, item)}
                onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }}
                onDoubleClick={() => { if (item.kind === 'text') textInput.current?.focus(); }}
                onKeyDown={event => {
                  if (event.key === 'Delete' || event.key === 'Backspace') {
                    event.preventDefault();
                    remove(item.id);
                  } else if (['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)) {
                    event.preventDefault();
                    const step = event.shiftKey ? 10 : 1;
                    const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
                    const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
                    change(moveLayer(item, frame, item.x + dx, item.y + dy));
                  }
                }}>
                {item.id === selected && <span data-resize title="拖动调整大小" />}
              </button>)}
            </div> : <span>{error ? '原图不可用' : '正在加载原图…'}</span>}
          </div>
          <fieldset className="pl-properties" disabled={!!busy || !base}>
            {current ? <>
              <div className="pl-row">
                <strong>{current.kind === 'text' ? '文字' : current.kind === 'brand' ? '品牌元素' : '图片'}</strong>
                <button type="button" title="上移一层" aria-label="上移一层" onClick={() => reorder(1)}
                  disabled={current === layers[layers.length - 1]}><ArrowUp size={16} /></button>
                <button type="button" title="下移一层" aria-label="下移一层" onClick={() => reorder(-1)}
                  disabled={current === layers[0]}><ArrowDown size={16} /></button>
                <button type="button" title="删除元素" aria-label="删除元素" onClick={() => remove(current.id)}><Trash2 size={16} /></button>
              </div>
              {current.kind === 'text' && <>
                <textarea aria-label="文字内容" placeholder="输入文字，回车换行" rows={3} maxLength={500}
                  ref={textInput} value={current.text}
                  onChange={event => change(fit({ ...current, text: event.currentTarget.value }))} />
                <div className="pl-row">
                  <button aria-label="加粗" title="加粗" type="button" aria-pressed={current.bold}
                    onClick={() => change(fit({ ...current, bold: !current.bold }))}><Bold size={15} /></button>
                  {colors.map(color => <button className="pl-color" key={color} type="button" title={color}
                    style={{ backgroundColor: color }} aria-label={'文字颜色 ' + color}
                    aria-pressed={current.color === color} onClick={() => change({ ...current, color })} />)}
                  <input aria-label="自定义文字颜色" type="color" value={current.color}
                    onChange={event => change({ ...current, color: event.currentTarget.value })} />
                </div>
              </>}
              <label className="pl-control">
                <span>{current.kind === 'text' ? '字号' : '宽度'}</span>
                <input type="range" min={1}
                  max={current.kind === 'text' ? Math.ceil(Math.min(frame.width, frame.height) / 2) : frame.width}
                  value={Math.round(current.kind === 'text' ? current.size : current.width)}
                  onChange={event => resize(current, event.currentTarget.valueAsNumber)} />
                <output>{Math.round(current.kind === 'text' ? current.size : current.width)} px</output>
              </label>
            </> : <div className="pl-empty">
              <ImagePlus size={26} />
              <strong>添加元素</strong>
              <p>选择本地图片，或从上方插入文字和品牌元素。</p>
              <button type="button" onClick={() => insert('image')}>选择本地图片</button>
            </div>}
            {!!layers.length && <div className="pl-stack">
              <strong><Layers size={15} />图层</strong>
              {layers.slice().reverse().map(layer => {
                const Icon = layer.kind === 'text' ? Type : layer.kind === 'image' ? ImagePlus : Shapes;
                return <button type="button" key={layer.id} aria-pressed={layer.id === selected}
                  onClick={() => setSelected(layer.id)}><Icon size={14} /><span>{nameOf(layer)}</span></button>;
              })}
            </div>}
          </fieldset>
        </div>
        <footer>
          <span role="status" className={error ? 'pl-error' : ''}>
            {error || (busy === 'loading' && '正在读取图片…') || (busy === 'saving' && '正在保存…') || (empty ? '请填写文字或删除空白文字图层。' :
              base && `${frame.width} × ${frame.height} px · 拖动元素移动，拖动右下角调整大小`)}
          </span>
          <button type="button" data-action="quiet" onClick={close} disabled={!!busy}>取消</button>
          <button type="button" data-action="primary" disabled={!!busy || !base || !layers.length || empty} onClick={save}>
            {batch ? `保存为 ${targets.length} 张新图` : '保存为新图'}
          </button>
        </footer>
      </section>
      {picker && <PosterBrandAssetPickerDialog open product={brand} selectedIds={[]}
        onClose={() => setPicker(false)} onConfirm={items => {
          setPicker(false);
          void insertImages(items.map(item => ({ name: item.name, url: item.previewUrl })));
        }} />}
      {discard && <WorkbenchDialog label="放弃本次编辑" className="modal-bg show" onClose={() => setDiscard(false)}>
        <div className="modal pl-discard">
          <h3>放弃本次编辑？</h3>
          <p>插入的元素还没有保存，关闭后将丢失本次修改。</p>
          <div className="quick-row">
            <button type="button" className="btn" data-action="primary" onClick={() => setDiscard(false)}>继续编辑</button>
            <button type="button" className="btn" data-action="quiet" onClick={onClose}>放弃修改</button>
          </div>
        </div>
      </WorkbenchDialog>}
    </WorkbenchDialog>
  );
}
