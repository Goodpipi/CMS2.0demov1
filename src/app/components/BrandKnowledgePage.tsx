import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  Lightbulb,
  Search,
  Star,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import { LibraryUploadTile } from '@/app/components/LibraryUploadTile';
import { knowledgeAccept, validateKnowledgeFile } from '@/lib/libraryUpload';
import { formatMaterialAddedTime, isMaterialExpired } from '@/lib/libraryUtils';
import {
  BRAND_KB_BRANDS,
  BRAND_KB_CMS_POOL,
  BRAND_KB_ITEMS,
  BRAND_KB_SLIDES,
  brandKbAddedAt,
  brandKbSourceLabel,
  type BrandKbBrand,
  type BrandKbCategory,
  type BrandKbItem,
} from '@/lib/brandKnowledgeMocks';

const CATEGORIES: { id: BrandKbCategory; label: string; uploadLabel: string; hint: string; Icon: typeof Target }[] = [
  { id: 'strategy', label: '品牌策略', uploadLabel: '搜索/上传', hint: '可从 CMS 搜索已审批资料，或本地上传 PDF、PPT、PPTX、DOCX。文件不能超过 100M。', Icon: Target },
  { id: 'literature', label: '常用文献', uploadLabel: '搜索/上传', hint: '可从 CMS 搜索已审批文献，或本地上传 PDF。文件不能超过 100M。', Icon: BookOpen },
  { id: 'knowledge', label: '常用知识参考', uploadLabel: '搜索/上传', hint: '可从 CMS 搜索已审批知识，或本地上传 PDF、DOCX、PPTX、PNG、JPG。文件不能超过 100M。', Icon: Lightbulb },
];

function matchesQuery(item: BrandKbItem, keyword: string): boolean {
  if (!keyword) return true;
  return [item.title, item.summary, item.meta, item.format, ...item.tags].some((text) =>
    text.toLowerCase().includes(keyword)
  );
}

function VisualPreview({ item, brand }: { item: BrandKbItem; brand: BrandKbBrand }) {
  if (item.previewUrl) {
    return (
      <img
        src={item.previewUrl}
        alt={item.title}
        className="h-full w-full object-cover"
      />
    );
  }
  return (
    <div className="relative h-full w-full bg-white">
      <div className="absolute inset-x-0 top-0 h-[14%]" style={{ background: brand.accent }} />
      <div className="absolute left-[7%] top-[24%] h-2.5 w-[52%] rounded-full" style={{ background: brand.accent }} />
      <div className="absolute left-[7%] top-[40%] h-[42%] w-[40%] rounded-lg" style={{ background: brand.accentSoft }} />
      <div className="absolute left-[52%] top-[42%] h-1.5 w-[38%] rounded-full bg-(color:--nt-7)" />
      <div className="absolute left-[52%] top-[54%] h-1.5 w-[32%] rounded-full bg-(color:--nt-5)" />
      <div className="absolute left-[52%] top-[66%] h-1.5 w-[36%] rounded-full bg-(color:--nt-5)" />
    </div>
  );
}

function ItemCard({
  item,
  onOpen,
  onDelete,
}: {
  item: BrandKbItem;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const expired = isMaterialExpired(item);
  const source = brandKbSourceLabel(item);
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        'brand-kb-card group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl glass-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow',
        expired && 'opacity-80'
      )}
    >
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold',
              item.cms ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'
            )}
          >
            {source}
          </span>
          {expired ? <span className="text-[10px] font-semibold text-destructive">已过期</span> : null}
        </div>
        <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-foreground">{item.title}</h3>
        <p className="mt-auto pt-3 text-[10.5px] text-muted-foreground">{`添加于 ${formatMaterialAddedTime(brandKbAddedAt(item))}`}</p>
        {onDelete ? (
          <button
            type="button"
            data-action="danger" data-icon-only className="library-admin-delete"
            aria-label={`删除${item.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </article>
  );
}

function BrandKbSearchUploadModal({
  category,
  brands,
  initialBrandId,
  items,
  onClose,
  onAddCms,
  onAddLocal,
}: {
  category: BrandKbCategory;
  brands: BrandKbBrand[];
  initialBrandId: string;
  items: BrandKbItem[];
  onClose: () => void;
  onAddCms: (item: (typeof BRAND_KB_CMS_POOL)[number], brandId: string) => void;
  onAddLocal: (file: File, brandId: string) => Promise<string | null>;
}) {
  const categoryMeta = CATEGORIES.find((item) => item.id === category)!;
  const fileRef = useRef<HTMLInputElement>(null);
  const [productId, setProductId] = useState(initialBrandId);
  const [cmsQuery, setCmsQuery] = useState('');
  const [cmsLoading, setCmsLoading] = useState(false);
  const [cmsResults, setCmsResults] = useState<typeof BRAND_KB_CMS_POOL>([]);
  const [searched, setSearched] = useState(false);
  const [localError, setLocalError] = useState('');
  const [checking, setChecking] = useState(false);

  const product = brands.find((item) => item.id === productId) ?? brands[0];
  const existingTitles = useMemo(
    () =>
      new Set(
        items
          .filter((item) => item.brandId === productId && item.category === category)
          .map((item) => item.title)
      ),
    [items, productId, category]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const searchCms = (query = cmsQuery) => {
    setCmsLoading(true);
    setSearched(true);
    setLocalError('');
    window.setTimeout(() => {
      const q = query.trim().toLowerCase();
      const pool = BRAND_KB_CMS_POOL.filter((item) => item.category === category);
      const list = pool.filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q)
      );
      setCmsResults(list);
      setCmsLoading(false);
    }, 420);
  };

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal confirm-modal library-upload-modal brand-kb-search-upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brand-kb-search-upload-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="brand-kb-search-upload-title">{`${categoryMeta.label} · 搜索/上传`}</h3>
        <p className="confirm-modal-message">{categoryMeta.hint}</p>
        <label className="brand-kb-upload-product">
          <span>产品</span>
          <select
            className="brand-kb-brand-select input"
            value={product?.id ?? ''}
            onChange={(event) => setProductId(event.target.value)}
            aria-label="选择产品"
          >
            {brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.generic ? `（${item.generic}）` : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="cms-status">
          <span className="dot" />
          {`CMS 已连接 · Vault: China-Marketing · ${product?.name ?? ''}`}
        </div>
        <div className="filters" style={{ marginTop: 10 }}>
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="搜索 CMS 资料名称、标签、审批状态"
            value={cmsQuery}
            aria-label="搜索 CMS"
            onChange={(event) => setCmsQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') searchCms();
            }}
          />
          <button data-action="primary" type="button" className="btn primary" onClick={() => searchCms()}>
            搜索
          </button>
        </div>
        {cmsLoading ? (
          <div className="small" style={{ padding: 16, textAlign: 'center' }}>
            正在检索 CMS…
          </div>
        ) : searched ? (
          <div className="cms-result-list">
            {cmsResults.length ? (
              cmsResults.map((item) => {
                const expired = isMaterialExpired({ cms: true, validUntil: item.validUntil });
                const added = existingTitles.has(item.title);
                return (
                  <div key={item.title} className="cms-result-row brand-kb-cms-result-row">
                    <div>
                      <strong>{item.title}</strong>
                      <div className="small">
                        {item.format} · 有效期至 {item.validUntil}
                        {expired ? <span className="text-destructive"> · 已过期</span> : null}
                      </div>
                    </div>
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn"
                      disabled={added || !product}
                      onClick={() => product && onAddCms(item, product.id)}
                    >
                      {added ? '已添加' : '添加'}
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="small reference-material-empty">没有找到匹配的 CMS 资料</div>
            )}
          </div>
        ) : (
          <div className="small reference-material-empty">输入关键词搜索 CMS，或直接本地上传</div>
        )}
        {localError ? (
          <p className="library-upload-error" role="alert">
            {localError}
          </p>
        ) : null}
        {checking ? <p className="library-upload-status">正在校验…</p> : null}
        <input
          ref={fileRef}
          type="file"
          hidden
          accept={knowledgeAccept(category)}
          aria-label="本地上传"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            if (!product) {
              setLocalError('请先选择产品');
              return;
            }
            const targetBrandId = product.id;
            setChecking(true);
            setLocalError('');
            void onAddLocal(file, targetBrandId).then((error) => {
              setChecking(false);
              if (error) setLocalError(error);
            });
          }}
        />
        <div className="quick-row confirm-modal-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            data-action="secondary"
            type="button"
            className="btn inline-flex items-center gap-1.5"
            disabled={checking || !product}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            本地上传
          </button>
        </div>
      </div>
    </div>
  );
}

function ItemPreviewModal({
  item,
  onClose,
  onCollect,
}: {
  item: BrandKbItem;
  onClose: () => void;
  onCollect: () => void;
}) {
  const expired = isMaterialExpired(item);
  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal brand-kb-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brand-kb-preview-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className={cn('rounded-md px-2 py-0.5 font-semibold', item.cms ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground')}>
                {brandKbSourceLabel(item)}
              </span>
              {expired ? <span className="font-semibold text-destructive">已过期</span> : null}
            </div>
            <h3 id="brand-kb-preview-title" className="text-[17px] font-semibold leading-snug text-foreground">
              {item.title}
            </h3>
          </div>
          <button data-action="quiet" data-icon-only title="关闭预览" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭预览">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
        <dl className="mt-4 grid gap-3 text-[12.5px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="mb-1 text-[11px] font-semibold text-muted-foreground">来源说明</dt>
              <dd className="text-foreground">{item.meta}</dd>
            </div>
            <div>
              <dt className="mb-1 text-[11px] font-semibold text-muted-foreground">添加时间</dt>
              <dd className="text-foreground">{formatMaterialAddedTime(brandKbAddedAt(item))}</dd>
            </div>
            {item.cms && item.validUntil ? (
              <div>
                <dt className="mb-1 text-[11px] font-semibold text-muted-foreground">CMS 有效期</dt>
                <dd className={expired ? 'font-semibold text-destructive' : 'text-foreground'}>
                  {expired ? `已过期（原有效期至 ${item.validUntil}）` : `有效期至 ${item.validUntil}`}
                </dd>
              </div>
            ) : null}
          </div>
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            关闭
          </button>
          <button
            data-action="primary"
            type="button"
            className="btn primary"
            onClick={onCollect}
          >
            <Star className="h-3.5 w-3.5" />
            收藏到个人知识
          </button>
        </div>
      </div>
    </div>
  );
}

interface BrandKnowledgePageProps {
  onNotify: (message: string) => void;
  onBack: () => void;
  canManage?: boolean;
}

export function BrandKnowledgePage({ onNotify, onBack, canManage = false }: BrandKnowledgePageProps) {
  const [brandId, setBrandId] = useState(BRAND_KB_BRANDS[0].id);
  const [category, setCategory] = useState<BrandKbCategory>('strategy');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<BrandKbItem[]>(() => BRAND_KB_ITEMS);
  const [previewItem, setPreviewItem] = useState<BrandKbItem | null>(null);
  const [uploadCategory, setUploadCategory] = useState<BrandKbCategory | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BrandKbItem | null>(null);

  const brand = BRAND_KB_BRANDS.find((b) => b.id === brandId) ?? BRAND_KB_BRANDS[0];
  const keyword = query.trim().toLowerCase();

  useEffect(() => {
    if (!previewItem) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewItem]);

  const categoryCounts = useMemo(() => {
    const counts = { strategy: 0, literature: 0, knowledge: 0 };
    for (const item of items) {
      if (item.brandId === brandId) counts[item.category] += 1;
    }
    return counts;
  }, [brandId, items]);

  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) => item.brandId === brandId && item.category === category && matchesQuery(item, keyword)
      ),
    [brandId, category, items, keyword]
  );

  return (
    <div className="page relative z-10 px-6 pb-8 lg:px-10">
      <button
        type="button"
        data-action="quiet" className="mb-4"
        onClick={onBack}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        返回首页
      </button>
      <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="wb-page-badge grid h-11 w-11 place-items-center rounded-2xl">
              <BookMarked className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[28px] font-semibold tracking-tight text-foreground">品牌知识库</h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {`正在查看「${brand.name}」的品牌策略、文献与知识参考`}
              </p>
            </div>
          </div>
        </div>
        <div className="flex w-full max-w-2xl flex-wrap items-center justify-end gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-muted-foreground">当前品牌</span>
            <select
              className="brand-kb-brand-select rounded-xl border border-border/70 bg-glass px-3 py-2.5 text-[12.5px] font-medium text-foreground shadow-soft outline-none transition hover:border-primary/40 focus:border-(color:--vi-13) focus:ring-4 focus:ring-(color:--vi-13)/25"
              value={brandId}
              onChange={(event) => setBrandId(event.target.value)}
              aria-label="切换品牌"
            >
              {BRAND_KB_BRANDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、来源、标签…"
              className="glass-input w-full rounded-xl border border-border/70 py-2.5 pl-10 pr-3 text-[13px] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      <div className="wb-pill-tabs mb-5 flex gap-1 p-1">
        {CATEGORIES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setCategory(id)}
            className={cn(
              'wb-pill-tab flex flex-1 items-center justify-center gap-2 px-4 py-2 text-[13px] font-semibold transition',
              category === id && 'is-active'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
            <span className="wb-pill-tab-count rounded-full px-2 py-0.5 text-[11px]">
              {categoryCounts[id]}
            </span>
          </button>
        ))}
      </div>

      {visibleItems.length > 0 || (canManage && !keyword) ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {canManage ? (
            <LibraryUploadTile label="搜索/上传" onClick={() => setUploadCategory(category)} />
          ) : null}
          {visibleItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onOpen={() => setPreviewItem(item)}
              onDelete={canManage ? () => setPendingDelete(item) : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-border bg-white/60 px-6 py-12 text-center">
          <Search className="mx-auto h-7 w-7 text-muted-foreground/60" />
          <p className="mt-3 text-[13px] font-semibold text-foreground">没有找到匹配的内容</p>
          <button type="button" data-action="quiet" onClick={() => setQuery('')} className="mt-2">
            清除搜索条件
          </button>
        </div>
      )}

      {previewItem && (
        <ItemPreviewModal
          item={previewItem}
          onClose={() => setPreviewItem(null)}
          onCollect={() => {
            onNotify(`已收藏「${previewItem.title}」到个人知识收藏`);
            setPreviewItem(null);
          }}
        />
      )}
      {uploadCategory ? (
        <BrandKbSearchUploadModal
          category={uploadCategory}
          brands={BRAND_KB_BRANDS}
          initialBrandId={brandId}
          items={items}
          onClose={() => setUploadCategory(null)}
          onAddCms={(cmsItem, targetBrandId) => {
            const targetBrand = BRAND_KB_BRANDS.find((item) => item.id === targetBrandId);
            const today = new Date().toISOString().slice(0, 10);
            const expired = isMaterialExpired({ cms: true, validUntil: cmsItem.validUntil });
            const uploaded: BrandKbItem = {
              id: `kb-cms-${Date.now()}`,
              brandId: targetBrandId,
              category: uploadCategory,
              title: cmsItem.title,
              summary: cmsItem.summary,
              meta: expired ? `CMS · ${cmsItem.status} · 已过期` : `CMS · ${cmsItem.status}`,
              format: cmsItem.format,
              tags: ['CMS'],
              updatedAt: today,
              addedAt: Date.now(),
              cms: true,
              validUntil: cmsItem.validUntil,
            };
            setBrandId(targetBrandId);
            setItems((prev) => [uploaded, ...prev]);
            setCategory(uploadCategory);
            onNotify(
              expired
                ? `「${uploaded.title}」已从 CMS 添加至${targetBrand?.name || ''}（已过期）`
                : `「${uploaded.title}」已从 CMS 添加到${targetBrand?.name || ''}${CATEGORIES.find((item) => item.id === uploadCategory)?.label || ''}`
            );
            setUploadCategory(null);
          }}
          onAddLocal={async (file, targetBrandId) => {
            const result = await validateKnowledgeFile(file, uploadCategory);
            if (typeof result === 'string') return result;
            const targetBrand = BRAND_KB_BRANDS.find((item) => item.id === targetBrandId);
            const today = new Date().toISOString().slice(0, 10);
            const uploaded: BrandKbItem = {
              id: `kb-${Date.now()}`,
              brandId: targetBrandId,
              category: uploadCategory,
              title: result.title,
              summary: '本地上传',
              meta: `${targetBrand?.name || ''} · 本地上传`,
              format: result.format,
              tags: ['上传'],
              updatedAt: today,
              addedAt: Date.now(),
              cms: false,
            };
            setBrandId(targetBrandId);
            setItems((prev) => [uploaded, ...prev]);
            setCategory(uploadCategory);
            onNotify(
              `「${uploaded.title}」已上传到${targetBrand?.name || ''}${CATEGORIES.find((item) => item.id === uploadCategory)?.label || ''}`
            );
            setUploadCategory(null);
            return null;
          }}
        />
      ) : null}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="删除资料"
        message={pendingDelete ? `删除「${pendingDelete.title}」？若内容仍引用它，引用处将不再显示。` : ''}
        confirmLabel="删除资料"
        cancelLabel="保留资料"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          setItems((prev) => prev.filter((item) => item.id !== pendingDelete.id));
          onNotify(`已删除「${pendingDelete.title}」`);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export function StockSlidePickerModal({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (items: BrandKbItem[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIds([]);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const keyword = query.trim().toLowerCase();
  const visible = useMemo(
    () => BRAND_KB_SLIDES.filter((item) => matchesQuery(item, keyword)),
    [keyword]
  );

  if (!open) return null;

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <div
      className="modal-bg show stock-slide-picker-bg"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal stock-slide-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-slide-picker-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="stock-slide-picker-head">
          <div>
            <h3 id="stock-slide-picker-title">插入常用幻灯</h3>
            <p>来自品牌素材库的全部常用单页幻灯，可多选后插入到当前位置。</p>
          </div>
          <button data-action="quiet" data-icon-only title="关闭" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
        <div className="stock-slide-picker-toolbar">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、来源、标签…"
              className="glass-input w-full rounded-xl border border-border/70 py-2 pl-9 pr-3 text-[13px] outline-none"
            />
          </div>
        </div>
        <div className="stock-slide-picker-grid">
          {visible.map((item) => {
            const brand = BRAND_KB_BRANDS.find((entry) => entry.id === item.brandId);
            const selected = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={cn('stock-slide-picker-card', selected && 'is-selected')}
                aria-pressed={selected}
                onClick={() => toggle(item.id)}
              >
                <span className={cn('stock-slide-picker-check', selected && 'is-on')}>
                  {selected ? <Check className="h-3 w-3" strokeWidth={2.6} /> : null}
                </span>
                <span className="stock-slide-picker-thumb">
                  {brand ? <VisualPreview item={item} brand={brand} /> : null}
                </span>
                <span className="stock-slide-picker-meta">
                  <span className="stock-slide-picker-brand">{brand?.name}</span>
                  <strong>{item.title}</strong>
                </span>
              </button>
            );
          })}
          {visible.length === 0 && (
            <div className="stock-slide-picker-empty">没有找到匹配的常用幻灯</div>
          )}
        </div>
        <div className="stock-slide-picker-foot">
          <span>{selectedIds.length > 0 ? `已选 ${selectedIds.length} 页` : '未选择'}</span>
          <div className="flex gap-2">
            <button data-action="quiet" type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button
              data-action="primary"
              type="button"
              className="btn primary"
              disabled={selectedIds.length === 0}
              onClick={() => {
                onConfirm(BRAND_KB_SLIDES.filter((item) => selectedIds.includes(item.id)));
              }}
            >
              确认插入
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
