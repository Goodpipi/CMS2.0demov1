import { useId, useState, type CSSProperties } from 'react';
import { Check, ListFilter, X } from 'lucide-react';
import { BAYER_WH_PRODUCTS, type TaskProduct } from '@/lib/products';
import { POSTER_TASK_PRODUCTS } from '@/lib/posterBrandGuidelines';
import { cn } from '@/app/components/ui/utils';
import { useLang } from './LanguageToggle';
import { WorkbenchDialog } from './WorkbenchDialog';
import '@/styles/product-picker.css';

const WOMENS_HEALTH = new Set(['口服避孕', '内膜疾病', '宫内释放系统', '更年期管理', '孕哺营养']);

function therapeuticArea({ category }: TaskProduct) {
  return WOMENS_HEALTH.has(category) ? '女性健康' : category;
}

interface ProductPickerModalProps {
  open: boolean;
  onConfirm: (product: TaskProduct) => void;
  onCancel: () => void;
  posterMode?: boolean;
}

export function ProductPickerModal({ open, posterMode, ...actions }: ProductPickerModalProps) {
  if (!open) return null;

  // A new task gets a fresh selection, even if the previous picker was cancelled.
  return (
    <ProductChoices
      key={posterMode ? 'poster' : 'general'}
      products={posterMode ? POSTER_TASK_PRODUCTS : BAYER_WH_PRODUCTS}
      {...actions}
    />
  );
}

function ProductChoices({ products, onConfirm, onCancel }: Pick<ProductPickerModalProps, 'onConfirm' | 'onCancel'> & {
  products: TaskProduct[];
}) {
  const groupName = useId();
  const english = useLang() === 'en';
  const [area, setArea] = useState('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const areas = ['全部', ...new Set(products.map(therapeuticArea))];
  const visible = area === '全部' ? products : products.filter(item => therapeuticArea(item) === area);
  const selected = products.find(item => item.id === selectedId);

  return (
    <WorkbenchDialog className="modal-bg show product-picker-bg" label="选择产品" onClose={onCancel}>
      <div className="modal product-picker-modal">
        <div className="product-picker-head">
          <h3 id="product-picker-title">选择产品</h3>
          <button type="button" data-action="quiet" data-icon-only aria-label="关闭" onClick={onCancel}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="product-picker-filters" role="group" aria-label="治疗领域（TA）">
          <span aria-hidden="true"><ListFilter size={15} />治疗领域（TA）</span>
          {areas.map(item => (
            <button
              key={item}
              type="button"
              aria-pressed={area === item}
              onClick={() => setArea(item)}
            >
              {item}
            </button>
          ))}
          <select aria-label="治疗领域（TA）" value={area} onChange={event => setArea(event.target.value)}>
            {areas.map(item => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>

        <div
          key={area}
          className="product-picker-grid"
          role="radiogroup"
          aria-labelledby="product-picker-title"
          style={{ '--picker-rows': Math.ceil(products.length / 5) } as CSSProperties}
        >
          {visible.map(product => {
            const active = product.id === selectedId;
            return (
              <label key={product.id} className={cn('product-picker-card', active && 'is-active')}>
                <input
                  type="radio"
                  name={groupName}
                  value={product.id}
                  checked={active}
                  onChange={() => setSelectedId(product.id)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      event.currentTarget.click();
                    }
                  }}
                />
                <span className="product-picker-name" data-i18n-skip>
                  <strong lang={english ? 'en' : 'zh-CN'}>{english ? product.en : product.name}</strong>
                  <span lang={english ? 'zh-CN' : 'en'}>{english ? product.name : product.en}</span>
                </span>
                <span className="product-picker-check" aria-hidden="true">
                  {active && <Check size={12} strokeWidth={3} />}
                </span>
              </label>
            );
          })}
        </div>

        <div className="product-picker-foot">
          <div role="status" aria-atomic="true">
            {selected && (
              <>
                <span>已选</span>
                <strong data-i18n-skip>{english ? selected.en : selected.name}</strong>
              </>
            )}
          </div>
          <button data-action="quiet" type="button" className="btn" onClick={onCancel}>
            返回首页
          </button>
          <button
            data-action="primary"
            type="button"
            className="btn primary"
            disabled={!selected}
            onClick={() => selected && onConfirm(selected)}
          >
            确认产品
          </button>
        </div>
      </div>
    </WorkbenchDialog>
  );
}
