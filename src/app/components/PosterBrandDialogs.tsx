import { useEffect, useState } from 'react';
import { Check, ImageIcon, X } from 'lucide-react';
import { WorkbenchDialog } from './WorkbenchDialog';
import { EDITOR_PAGE_ASSET_GROUPS, type EditorPageAsset } from '@/lib/editorPageAssets';
import type { ImageStudioInput } from '@/lib/imageStudioMocks';
import type { TaskProduct } from '@/lib/products';
import { posterBrandGuideline } from '@/lib/posterBrandGuidelines';
import '@/styles/poster-brand-dialogs.css';

const BRAND_CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'logo', label: 'Logo' },
  { id: 'packaging', label: '产品包装' },
  { id: 'decoration', label: '品牌装饰元素' },
  { id: 'official', label: '官方图片' },
  { id: 'other', label: '其他素材' },
] as const;
type CategoryId = (typeof BRAND_CATEGORIES)[number]['id'];

function categoryOf(asset: EditorPageAsset): CategoryId {
  if (asset.brandCategory) return asset.brandCategory;
  if (asset.group === 'logo') return asset.meta.toLowerCase().includes('logo') ? 'logo' : 'decoration';
  return asset.group;
}

/** Product-specific entries are selected by ID; shared library assets remain available. */
function assetsForProduct(product: TaskProduct | null): EditorPageAsset[] {
  const scopeId = posterBrandGuideline(product)?.product.id || product?.id;
  return EDITOR_PAGE_ASSET_GROUPS.flatMap((group) => group.items).filter((asset) =>
    !asset.productIds?.length || Boolean(scopeId && asset.productIds.includes(scopeId))
  );
}

function referenceId(asset: EditorPageAsset): string {
  return `poster_brand_${asset.id}`;
}

interface BrandPickerProps {
  open: boolean;
  product: TaskProduct | null;
  /** IDs of the brand elements selected for the current round. */
  selectedIds: readonly string[];
  onClose: () => void;
  /** Complete selection for this round, including any already-selected entries. */
  onConfirm: (elements: ImageStudioInput[]) => void;
}

export function PosterBrandAssetPickerDialog({ open, product, selectedIds, onClose, onConfirm }: BrandPickerProps) {
  const [category, setCategory] = useState<CategoryId>('all');
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(selectedIds));
  const initialSelectionKey = selectedIds.join('|');
  useEffect(() => {
    if (open) {
      setCategory('all');
      setChosen(new Set(selectedIds));
    }
    // Reset the selection only when opening or the parent selection/scope changes.
  }, [open, product?.id, initialSelectionKey]);

  const assets = assetsForProduct(product);
  const filtered = category === 'all' ? assets : assets.filter((asset) => categoryOf(asset) === category);
  const selectedAssets = assets.filter((asset) => chosen.has(referenceId(asset)));
  const hasSpecificAssets = assets.some((asset) => asset.productIds?.length);

  function toggleAsset(asset: EditorPageAsset) {
    const id = referenceId(asset);
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <WorkbenchDialog open={open} label="添加品牌元素" className="modal-bg show poster-brand-dialog-shell" onClose={onClose}>
      <div className="modal poster-brand-dialog poster-brand-asset-dialog">
        <header className="poster-brand-dialog-header">
          <div>
            <h3>添加品牌元素</h3>
            <p>{product ? `${product.name} · 品牌素材库` : '品牌素材库'}</p>
          </div>
          <button type="button" className="poster-brand-dialog-close" data-action="quiet" data-icon-only aria-label="关闭品牌素材库" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="poster-brand-category-strip" role="group" aria-label="品牌素材分类">
          {BRAND_CATEGORIES.map((item) => (
            <button key={item.id} type="button" className={`poster-brand-category${category === item.id ? ' is-active' : ''}`} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}</button>
          ))}
        </div>
        {!hasSpecificAssets && category === 'all' ? <p className="poster-brand-shared-note">当前产品暂无专属品牌素材，以下为通用品牌素材。</p> : null}
        {filtered.length ? (
          <div className="poster-brand-assets-grid">
            {filtered.map((asset) => {
              const active = chosen.has(referenceId(asset));
              return (
                <button key={asset.id} type="button" className={`poster-brand-asset-card${active ? ' is-selected' : ''}`} aria-pressed={active} title={asset.title} onClick={() => toggleAsset(asset)}>
                  <span className="poster-brand-asset-preview">
                    <img src={asset.href} alt={asset.title} loading="lazy" draggable={false} />
                    <span className="poster-brand-asset-checkbox" aria-hidden="true">{active ? <Check size={13} strokeWidth={2.5}/> : null}</span>
                  </span>
                  <span className="poster-brand-asset-info">
                    <strong>{asset.title}</strong>
                    <span>{asset.productIds?.length ? (product?.name ?? '产品素材') : '通用素材'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="poster-brand-empty"><ImageIcon size={28}/><p>暂无{BRAND_CATEGORIES.find((item) => item.id === category)?.label ?? '品牌'}素材</p></div>
        )}
        <footer className="poster-brand-dialog-footer">
          <span aria-live="polite">已选 {selectedAssets.length} 项</span>
          <div>
            <button type="button" className="btn" data-action="quiet" onClick={onClose}>取消</button>
            <button type="button" className="btn primary" data-action="primary" onClick={() => onConfirm(selectedAssets.map((asset) => ({ id: referenceId(asset), name: asset.title, previewUrl: asset.href, kind: 'brand-element' })))}>确认引用</button>
          </div>
        </footer>
      </div>
    </WorkbenchDialog>
  );
}

/** Current-round references rendered independently of the persistent brand-guidelines toggle. */
export function PosterBrandElementChips({ elements, onRemove }: { elements: readonly ImageStudioInput[]; onRemove: (id: string) => void }) {
  if (!elements.length) return null;
  return (
    <div className="poster-brand-reference-list" role="group" aria-label="本轮品牌元素">
      {elements.map((element) => (
        <div key={element.id} className="poster-brand-reference" title={element.name}>
          <span className="poster-brand-reference-preview">
            {element.previewUrl ? <img src={element.previewUrl} alt={element.name} draggable={false} /> : <ImageIcon size={20} aria-hidden="true"/>}
          </span>
          <span className="poster-brand-reference-name">{element.name}</span>
          <button type="button" className="poster-brand-reference-remove" data-action="quiet" data-icon-only aria-label={`取消引用 ${element.name}`} title={`取消引用 ${element.name}`} onClick={() => onRemove(element.id)}><X size={12}/></button>
        </div>
      ))}
    </div>
  );
}

export function PosterBrandGuidelinesDialog({ open, product, onClose }: { open: boolean; product: TaskProduct | null; onClose: () => void }) {
  const guideline = posterBrandGuideline(product);
  return (
    <WorkbenchDialog open={open} label="品牌规范" className="modal-bg show poster-brand-dialog-shell" onClose={onClose}>
      <div className="modal poster-brand-dialog poster-brand-guidelines-dialog">
        <header className="poster-brand-dialog-header">
          <div>
            <h3>品牌规范</h3>
            <p>{guideline ? `${guideline.product.name}（${guideline.generic}）` : product?.name ?? '当前产品'}</p>
          </div>
          <button type="button" className="poster-brand-dialog-close" data-action="quiet" data-icon-only aria-label="关闭品牌规范" onClick={onClose}><X size={18}/></button>
        </header>
        <div className="poster-brand-guideline-body">
          <section className="poster-brand-rule-section">
            <h4>品牌色板</h4>
            {guideline?.palette.length ? (
              <div className="poster-brand-guideline-palette">
                {guideline.palette.map((color) => (
                  <div className="poster-brand-guideline-color" key={color}>
                    <span style={{ backgroundColor: color }} aria-label={color}/>
                    <code>{color}</code>
                  </div>
                ))}
              </div>
            ) : <p className="poster-brand-unconfigured">未配置</p>}
          </section>
          <section className="poster-brand-rule-section">
            <h4>字体</h4>
            {guideline?.typography?.length ? (
              <div className="poster-brand-style-grid">
                {guideline.typography.map((font) => (
                  <div key={`${font.role}-${font.family}`} className="poster-brand-style-item">
                    <strong style={{ fontFamily: font.family }}>{font.sample ?? 'Aa 品牌字体'}</strong>
                    <span>{font.role} · {font.family}</span>
                  </div>
                ))}
              </div>
            ) : <p className="poster-brand-unconfigured">未配置</p>}
          </section>
          <section className="poster-brand-rule-section">
            <h4>视觉风格</h4>
            {guideline?.visualStyle?.length ? (
              <div className="poster-brand-style-grid">
                {guideline.visualStyle.map((style) => (
                  <div className="poster-brand-style-item" key={style.title}>
                    {style.previewUrl ? <img src={style.previewUrl} alt={style.title} /> : null}
                    <strong>{style.title}</strong>
                    {style.description ? <span>{style.description}</span> : null}
                  </div>
                ))}
              </div>
            ) : <p className="poster-brand-unconfigured">未配置</p>}
          </section>
          <section className="poster-brand-rule-section">
            <h4>其他设计规则</h4>
            {guideline?.rules?.length ? <ul className="poster-brand-rule-list">{guideline.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : <p className="poster-brand-unconfigured">未配置</p>}
          </section>
        </div>
        <footer className="poster-brand-dialog-footer poster-brand-guideline-footer">
          <button type="button" className="btn primary" data-action="primary" onClick={onClose}>关闭</button>
        </footer>
      </div>
    </WorkbenchDialog>
  );
}
