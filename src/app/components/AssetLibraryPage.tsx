import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Image as ImageIcon,
  Layers3,
  LibraryBig,
  Network,
  Palette,
  Presentation,
  Quote,
  Search,
  Shapes,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { BrandSwitcher } from '@/app/components/BrandSwitcher';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import { LibraryUploadDialog } from '@/app/components/LibraryUploadDialog';
import { LibraryUploadTile } from '@/app/components/LibraryUploadTile';
import { matchesBrand, type ContentBrand } from '@/lib/brands';
import { BRAND_KB_BRANDS, BRAND_KB_SLIDES, type BrandKbItem } from '@/lib/brandKnowledgeMocks';
import {
  validateImageFile,
  validateInfographicTemplatePackage,
  validatePptTemplatePackage,
  validateSingleSlidePptx,
  type PackageAsset,
} from '@/lib/libraryUpload';
import {
  EDITOR_PAGE_ASSET_GROUPS,
  type EditorAssetGroup,
} from '@/lib/editorPageAssets';
import { COMMON_EXPRESSIONS } from '@/lib/commonExpressions';

type AssetTab = 'templates' | 'brand' | 'slides' | 'expressions';
type AssetUploadTarget =
  | { area: 'template'; templateKind: TemplateKind }
  | { area: 'image'; group: EditorAssetGroup }
  | { area: 'slide' };
export type TemplateKind = 'ppt' | 'image';

export interface TemplateAsset {
  id: string;
  kind: TemplateKind;
  title: string;
  description: string;
  ratio: string;
  accent: string;
  accentSoft: string;
  tag: string;
  previewUrl?: string;
  slideUrls?: string[];
  brand?: ContentBrand;
}

const TEMPLATE_FILTERS: { id: TemplateKind; label: string; uploadLabel: string; hint: string; Icon: typeof Presentation }[] = [
  { id: 'ppt', label: 'PPT 模板', uploadLabel: '上传 PPT 模板', hint: '上传 PPT 模板压缩包。包内需要 manifest.json，以及 slides 目录中的至少一张图片。', Icon: Presentation },
  { id: 'image', label: '一图读懂模板', uploadLabel: '上传一图读懂模板', hint: '上传一图读懂模板压缩包。包内需要 manifest.json，以及 preview 或 images 目录中的至少一张图片。', Icon: ImageIcon },
];

export const TEMPLATE_ASSETS: TemplateAsset[] = [
  { id: 'ppt-eylea-namd', kind: 'ppt', title: '房颤卒中预防：从风险识别到剂量管理', description: '医学与推广内容｜拜瑞妥，从风险识别到剂量管理', ratio: '16:9 · 32 页', accent: '#4b2c7f', accentSoft: '#efe8f8', tag: '拜瑞妥', previewUrl: '/demo-assets/xarelto-af-ppt/slide-01.jpg', slideUrls: Array.from({ length: 32 }, (_, index) => `/demo-assets/xarelto-af-ppt/slide-${String(index + 1).padStart(2, '0')}.jpg`) },
  { id: 'ppt-her2-nsclc', kind: 'ppt', title: 'HER2突变NSCLC医学汇报', description: '塞伐艾替尼治疗 HER2 突变非小细胞肺癌的医学事务汇报版式', ratio: '16:9 · 3 页', accent: '#1a4b8c', accentSoft: '#e4eefc', tag: '肿瘤', previewUrl: '/ppt-templates/her2-nsclc-01.png', slideUrls: ['/ppt-templates/her2-nsclc-01.png', '/ppt-templates/her2-nsclc-02.png', '/ppt-templates/her2-nsclc-03.png'] },
  { id: 'ppt-pad-xarelto', kind: 'ppt', title: 'PAD抗栓指南进展', description: '从指南变迁看 PAD 抗栓治疗进展的学术沟通版式', ratio: '16:9 · 3 页', accent: '#4b2c7f', accentSoft: '#efe8f8', tag: '拜瑞妥', previewUrl: '/ppt-templates/pad-xarelto-01.png', slideUrls: ['/ppt-templates/pad-xarelto-01.png', '/ppt-templates/pad-xarelto-02.png', '/ppt-templates/pad-xarelto-03.png'] },
  { id: 'img-radimetrics', kind: 'image', title: 'Radimetrics™ 智能化剂量管理平台', description: '从 CT 到核药的辐射剂量管理海报，适合产品介绍与学术沟通', ratio: '3:4 · 竖版海报', accent: '#5b4db8', accentSoft: '#eef3ff', tag: '产品', previewUrl: '/image-templates/radimetrics.png' },
  { id: 'img-confidence', kind: 'image', title: 'CONFIDENCE周周谈', description: '非奈利酮与 SGLT-2i 同步起始联合治疗的机制解析长图', ratio: '9:16 · 学术长图', accent: '#c62828', accentSoft: '#fff5f5', tag: '学术', previewUrl: '/image-templates/confidence-talk.png' },
  { id: 'img-afib', kind: 'image', title: '房颤卒中预防科普', description: '关注心房颤动、预防脑卒中的竖版患者教育长图', ratio: '9:16 · 科普长图', accent: '#8e24aa', accentSoft: '#f6eef8', tag: '科普', previewUrl: '/image-templates/afib-stroke.png' },
];

const IMAGE_FILTERS: { id: EditorAssetGroup; label: string; uploadLabel: string; hint: string; accept: string; Icon: typeof Palette }[] = [
  { id: 'logo', label: 'LOGO与图标', uploadLabel: '上传 LOGO与图标', hint: '上传一张 LOGO 或图标。文件不能超过 100M，支持 PNG、JPG、WEBP、SVG。', accept: '.png,.jpg,.jpeg,.webp,.svg', Icon: Palette },
  { id: 'other', label: '常用机制图', uploadLabel: '上传常用机制图', hint: '上传一张常用机制图。文件不能超过 100M，支持 PNG、JPG、WEBP、SVG。', accept: '.png,.jpg,.jpeg,.webp,.svg', Icon: Network },
  { id: 'official', label: '其他', uploadLabel: '上传其他图片', hint: '上传一张其他图片。文件不能超过 100M，支持 PNG、JPG、WEBP。', accept: '.png,.jpg,.jpeg,.webp', Icon: Shapes },
];

export interface BrandAsset {
  id: string;
  title: string;
  description: string;
  format: string;
  category: string;
  group: EditorAssetGroup;
  previewUrl?: string;
  brand?: ContentBrand;
}

export const BRAND_ASSETS: BrandAsset[] = EDITOR_PAGE_ASSET_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.meta,
    format: item.meta,
    category: group.title,
    group: group.id,
    previewUrl: item.href,
  }))
);

export function TemplatePreview({ asset }: { asset: TemplateAsset }) {
  if (asset.previewUrl) {
    return (
      <div className="asset-preview relative aspect-[16/9] overflow-hidden rounded-xl bg-(color:--nt-3) shadow-sm">
        <img
          src={asset.previewUrl}
          alt={asset.title}
          className={asset.kind === 'image' ? 'h-full w-full object-contain' : 'h-full w-full object-cover'}
        />
      </div>
    );
  }
  if (asset.kind === 'ppt') {
    return (
      <div className="asset-preview relative aspect-[16/9] overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="absolute inset-y-0 left-0 w-[22%]" style={{ background: asset.accent }} />
        <div className="absolute left-[8%] top-[12%] h-8 w-8 rounded-full border-4 border-white/80" />
        <div className="absolute left-[29%] top-[24%] h-2.5 w-[42%] rounded-full" style={{ background: asset.accent }} />
        <div className="absolute left-[29%] top-[38%] h-1.5 w-[58%] rounded-full bg-(color:--nt-7)" />
        <div className="absolute left-[29%] top-[49%] h-1.5 w-[46%] rounded-full bg-(color:--nt-5)" />
        <div className="absolute bottom-[16%] left-[29%] flex gap-2">
          {[0, 1, 2].map((item) => (
            <span key={item} className="h-5 w-9 rounded-md" style={{ background: asset.accentSoft }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="asset-preview relative aspect-[16/9] overflow-hidden rounded-xl" style={{ background: asset.accentSoft }}>
      <div className="absolute -right-6 -top-9 h-32 w-32 rounded-full opacity-80" style={{ background: asset.accent }} />
      <div className="absolute -bottom-14 right-12 h-28 w-40 rotate-[-14deg] rounded-[50%]" style={{ background: `${asset.accent}33` }} />
      <div className="absolute left-5 top-5 rounded-full bg-white/90 px-2.5 py-1 text-[8px] font-bold" style={{ color: asset.accent }}>BAYER HEALTH</div>
      <div className="absolute bottom-8 left-5 h-2.5 w-[43%] rounded-full" style={{ background: asset.accent }} />
      <div className="absolute bottom-4 left-5 h-1.5 w-[58%] rounded-full bg-(color:--nt-9)/35" />
    </div>
  );
}

function TemplatePreviewModal({
  asset,
  onClose,
}: {
  asset: TemplateAsset;
  onClose: () => void;
}) {
  const slides = asset.slideUrls?.length ? asset.slideUrls : asset.previewUrl ? [asset.previewUrl] : [];

  return (
    <div
      className="modal-bg show asset-library-preview-bg"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal asset-library-preview-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-library-preview-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="asset-library-preview-head">
          <div>
            <h3 id="asset-library-preview-title">{asset.title}</h3>
          </div>
          <button data-action="quiet" data-icon-only title="关闭预览" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭预览">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
        <div className="asset-library-preview-body">
          {slides.length > 0 ? (
            <div className={asset.kind === 'image' ? 'asset-library-preview-poster' : 'asset-library-preview-slides'}>
              {slides.map((src, index) => (
                <figure key={src}>
                  <img src={src} alt={`${asset.title}${slides.length > 1 ? ` 第 ${index + 1} 页` : ''}`} />
                  {slides.length > 1 && <figcaption>{`第 ${index + 1} 页`}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <TemplatePreview asset={asset} />
          )}
        </div>
      </div>
    </div>
  );
}

export function BrandPreview({ asset }: { asset: BrandAsset }) {
  if (asset.previewUrl) {
    return <img src={asset.previewUrl} alt={asset.title} className="h-full w-full object-contain p-4" />;
  }
  return (
    <div className="grid h-full w-full place-items-center text-[11px] text-muted-foreground">
      {asset.category}
    </div>
  );
}

interface AssetLibraryPageProps {
  brand: ContentBrand;
  onBrandChange: (brand: ContentBrand) => void;
  onNotify: (message: string) => void;
  onBack: () => void;
  canManage?: boolean;
}

export function AssetLibraryPage({ brand, onBrandChange, onNotify, onBack, canManage = false }: AssetLibraryPageProps) {
  const [activeTab, setActiveTab] = useState<AssetTab>('templates');
  const [templateKind, setTemplateKind] = useState<TemplateKind>('ppt');
  const [brandGroup, setBrandGroup] = useState<EditorAssetGroup>('logo');
  const [query, setQuery] = useState('');
  const [templateAssets, setTemplateAssets] = useState<TemplateAsset[]>(() => TEMPLATE_ASSETS);
  const [brandAssets, setBrandAssets] = useState<BrandAsset[]>(() => BRAND_ASSETS);
  const [slides, setSlides] = useState<BrandKbItem[]>(() => BRAND_KB_SLIDES);
  const [previewAsset, setPreviewAsset] = useState<TemplateAsset | null>(null);
  const [uploadTarget, setUploadTarget] = useState<AssetUploadTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'template' | 'image' | 'slide'; id: string; title: string } | null>(null);

  useEffect(() => {
    if (!previewAsset) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewAsset(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewAsset]);

  const visibleTemplates = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return templateAssets.filter(
      (asset) =>
        asset.kind === templateKind &&
        matchesBrand(asset.brand, brand) &&
        (!keyword ||
          asset.title.toLowerCase().includes(keyword) ||
          asset.description.toLowerCase().includes(keyword) ||
          asset.tag.toLowerCase().includes(keyword) ||
          (asset.brand || '').includes(keyword))
    );
  }, [query, templateAssets, templateKind, brand]);

  const visibleBrandAssets = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return brandAssets.filter(
      (asset) =>
        asset.group === brandGroup &&
        matchesBrand(asset.brand, brand) &&
        (!keyword ||
          asset.title.toLowerCase().includes(keyword) ||
          asset.description.toLowerCase().includes(keyword) ||
          asset.category.toLowerCase().includes(keyword) ||
          (asset.brand || '').includes(keyword))
    );
  }, [brandAssets, brandGroup, query, brand]);

  const templateCount = templateAssets.filter((asset) => matchesBrand(asset.brand, brand)).length;
  const brandCount = brandAssets.filter((asset) => matchesBrand(asset.brand, brand)).length;
  const visibleSlides = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return slides.filter((item) => {
      const brandName = BRAND_KB_BRANDS.find((entry) => entry.id === item.brandId)?.name || '';
      return (
        !keyword ||
        item.title.toLowerCase().includes(keyword) ||
        item.summary.toLowerCase().includes(keyword) ||
        item.meta.toLowerCase().includes(keyword) ||
        item.tags.some((tag) => tag.toLowerCase().includes(keyword)) ||
        brandName.includes(keyword)
      );
    });
  }, [query, slides]);

  const visibleExpressions = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return COMMON_EXPRESSIONS;
    return COMMON_EXPRESSIONS.filter(
      (item) =>
        item.text.toLowerCase().includes(keyword) ||
        item.evidences.some(
          (evidence) =>
            evidence.citation.toLowerCase().includes(keyword) || evidence.sourceText.toLowerCase().includes(keyword)
        )
    );
  }, [query]);

  const removeAsset = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'template') setTemplateAssets((prev) => prev.filter((item) => item.id !== pendingDelete.id));
    if (pendingDelete.kind === 'image') setBrandAssets((prev) => prev.filter((item) => item.id !== pendingDelete.id));
    if (pendingDelete.kind === 'slide') setSlides((prev) => prev.filter((item) => item.id !== pendingDelete.id));
    onNotify(`已删除「${pendingDelete.title}」`);
    setPendingDelete(null);
  };

  const uploadTemplate = uploadTarget?.area === 'template' ? TEMPLATE_FILTERS.find((item) => item.id === uploadTarget.templateKind) : undefined;
  const uploadImage = uploadTarget?.area === 'image' ? IMAGE_FILTERS.find((item) => item.id === uploadTarget.group) : undefined;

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
            <span className="sparkle-surface grid h-11 w-11 place-items-center rounded-2xl bg-hero-gradient text-white shadow-glow">
              <LibraryBig className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[28px] font-semibold tracking-tight text-foreground">品牌素材库</h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {activeTab === 'slides'
                  ? '常用单页幻灯收录各品牌可直接插入 PPT 的单页'
                  : activeTab === 'expressions'
                    ? '常用表达按句子逐条列出，每条证据单独展示。'
                    : `正在查看「${brand}」的模板与图片，通用素材会一并显示`}
              </p>
            </div>
          </div>
        </div>
        <div className="flex w-full max-w-2xl flex-wrap items-center justify-end gap-2">
          <BrandSwitcher value={brand} onChange={onBrandChange} size="page" />
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                activeTab === 'slides'
                  ? '搜索标题、来源、标签…'
                  : activeTab === 'expressions'
                    ? '搜索常用表达或原文'
                    : activeTab === 'brand'
                      ? '搜索图片'
                      : '搜索模板、Logo 或图标'
              }
              className="glass-input w-full rounded-xl border border-border/70 py-2.5 pl-10 pr-3 text-[13px] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      <div className="mb-5 flex gap-1 rounded-2xl border border-border/70 bg-white/70 p-1.5 shadow-sm">
        {([
          { id: 'templates' as const, label: '模板', Icon: Layers3, count: templateCount },
          { id: 'brand' as const, label: '图片', Icon: ImageIcon, count: brandCount },
          { id: 'slides' as const, label: '常用单页幻灯', Icon: Presentation, count: slides.length },
          { id: 'expressions' as const, label: '常用表达', Icon: Quote, count: COMMON_EXPRESSIONS.length },
        ]).map(({ id, label, Icon, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id);
              setQuery('');
            }}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition',
              activeTab === id
                ? 'bg-hero-gradient text-white shadow-glow'
                : 'text-muted-foreground hover:bg-white hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
            <span className={cn('rounded-full px-2 py-0.5 text-[10px]', activeTab === id ? 'bg-black/20 text-white' : 'bg-secondary text-muted-foreground')}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {activeTab === 'templates' ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="creator-right-tabs is-inline" role="tablist" aria-label="模板分类">
              {TEMPLATE_FILTERS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={templateKind === id}
                  className={templateKind === id ? 'active' : ''}
                  onClick={() => setTemplateKind(id)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11.5px] text-muted-foreground">{visibleTemplates.length} 个可用模板</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {canManage ? (
              <LibraryUploadTile
                media
                label={TEMPLATE_FILTERS.find((item) => item.id === templateKind)?.uploadLabel || '上传模板'}
                onClick={() => setUploadTarget({ area: 'template', templateKind })}
              />
            ) : null}
            {visibleTemplates.map((asset) => (
              <article
                key={asset.id}
                className="group relative cursor-pointer rounded-2xl glass-card p-3 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow"
                role="button"
                tabIndex={0}
                onClick={() => setPreviewAsset(asset)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setPreviewAsset(asset);
                  }
                }}
              >
                <div className="asset-library-card-preview">
                  <TemplatePreview asset={asset} />
                </div>
                {canManage ? (
                  <button
                    type="button"
                    data-action="danger" data-icon-only className="library-admin-delete"
                    aria-label={`删除${asset.title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setPendingDelete({ kind: 'template', id: asset.id, title: asset.title });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <h3 className="line-clamp-2 px-1 pb-1 pt-3 text-[13.5px] font-semibold text-foreground">{asset.title}</h3>
              </article>
            ))}
          </div>
        </>
      ) : activeTab === 'brand' ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="creator-right-tabs is-inline" role="tablist" aria-label="图片分类">
              {IMAGE_FILTERS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={brandGroup === id}
                  className={brandGroup === id ? 'active' : ''}
                  onClick={() => setBrandGroup(id)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11.5px] text-muted-foreground">{`${visibleBrandAssets.length} 张图片`}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {canManage ? (
              <LibraryUploadTile
                media
                label={IMAGE_FILTERS.find((item) => item.id === brandGroup)?.uploadLabel || '上传图片'}
                onClick={() => setUploadTarget({ area: 'image', group: brandGroup })}
              />
            ) : null}
            {visibleBrandAssets.map((asset) => (
              <article key={asset.id} className="group relative overflow-hidden rounded-2xl glass-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow">
                {canManage ? (
                  <button
                    type="button"
                    data-action="danger" data-icon-only className="library-admin-delete"
                    aria-label={`删除${asset.title}`}
                    onClick={() => setPendingDelete({ kind: 'image', id: asset.id, title: asset.title })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <div className="grid aspect-[16/9] place-items-center overflow-hidden bg-(color:--nt-3)">
                  <BrandPreview asset={asset} />
                </div>
                <h3 className="line-clamp-2 px-4 pb-4 pt-3 text-[13.5px] font-semibold text-foreground">{asset.title}</h3>
              </article>
            ))}
          </div>
        </>
      ) : activeTab === 'slides' ? (
        <>
          <div className="mb-5 flex items-center justify-end">
            <span className="text-[11.5px] text-muted-foreground">{`${visibleSlides.length} 张常用单页`}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {canManage ? (
              <LibraryUploadTile media label="上传常用单页幻灯" onClick={() => setUploadTarget({ area: 'slide' })} />
            ) : null}
            {visibleSlides.map((item) => (
                <article key={item.id} className="relative overflow-hidden rounded-2xl glass-card p-3">
                  {canManage ? (
                    <button
                      type="button"
                      data-action="danger" data-icon-only className="library-admin-delete"
                      aria-label={`删除${item.title}`}
                      onClick={() => setPendingDelete({ kind: 'slide', id: item.id, title: item.title })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <div className="aspect-[16/9] overflow-hidden rounded-xl bg-(color:--nt-3)">
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center px-4 text-center text-[12px] font-semibold text-foreground">{item.title}</div>
                    )}
                  </div>
                  <h3 className="line-clamp-2 px-1 pb-1 pt-3 text-[13.5px] font-semibold text-foreground">{item.title}</h3>
                </article>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 flex items-center justify-end">
            <span className="text-[11.5px] text-muted-foreground">{`${visibleExpressions.length} 句`}</span>
          </div>
          <ol className="expression-list">
            {visibleExpressions.map((item) => (
              <li key={item.id} className="expression-list-item">
                <p className="expression-list-text">{item.text}</p>
                <div className="expression-evidence-row">
                  {item.evidences.map((evidence) => (
                    <article key={evidence.id} className="expression-evidence">
                      <p>刊物文献</p>
                      <strong>{evidence.citation}</strong>
                      <p>对应原文</p>
                      <blockquote>{evidence.sourceText}</blockquote>
                    </article>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {previewAsset && <TemplatePreviewModal asset={previewAsset} onClose={() => setPreviewAsset(null)} />}
      {uploadTarget ? (
        <LibraryUploadDialog
          open
          title={uploadTarget.area === 'slide' ? '上传常用单页幻灯' : uploadTemplate?.uploadLabel || uploadImage?.uploadLabel || '上传'}
          hint={
            uploadTarget.area === 'slide'
              ? '只接受单页 PPTX。确认后使用填写的幻灯页名称，默认是文件名。'
              : uploadTemplate?.hint || uploadImage?.hint || ''
          }
          accept={uploadTarget.area === 'slide' ? '.pptx' : uploadTarget.area === 'template' ? '.zip' : uploadImage?.accept || '.png,.jpg,.jpeg,.webp'}
          requireName={uploadTarget.area === 'slide'}
          onClose={() => setUploadTarget(null)}
          validate={async (file) => {
            if (uploadTarget.area === 'slide') return validateSingleSlidePptx(file);
            if (uploadTarget.area === 'image') return validateImageFile(file, uploadTarget.group !== 'official');
            return uploadTarget.templateKind === 'ppt' ? validatePptTemplatePackage(file) : validateInfographicTemplatePackage(file);
          }}
          onCommit={(result, name) => {
            if (uploadTarget.area === 'slide' && result && 'defaultName' in result) {
              const title = name.trim() || result.defaultName;
              setSlides((prev) => [
                {
                  id: `slide-${Date.now()}`,
                  brandId: 'upload',
                  category: 'strategy',
                  title,
                  summary: '本地上传的单页 PPTX',
                  meta: `${brand} · 单页 PPTX`,
                  format: '16:9 单页',
                  tags: [brand],
                  updatedAt: new Date().toISOString().slice(0, 10),
                },
                ...prev,
              ]);
              onNotify(`单页幻灯「${title}」上传成功`);
            } else if (uploadTarget.area === 'image' && result && 'previewUrl' in result && 'format' in result) {
              const filter = IMAGE_FILTERS.find((item) => item.id === uploadTarget.group) ?? IMAGE_FILTERS[0];
              const uploaded: BrandAsset = {
                id: `brand-${Date.now()}`,
                title: result.title,
                description: '本地上传',
                format: result.format,
                category: filter.label,
                group: filter.id,
                previewUrl: result.previewUrl,
                brand,
              };
              setBrandAssets((prev) => [uploaded, ...prev]);
              onNotify(`${filter.label}「${uploaded.title}」上传成功`);
            } else if (uploadTarget.area === 'template' && result && 'slideUrls' in result) {
              const pack = result as PackageAsset;
              const uploaded: TemplateAsset = {
                id: `template-${Date.now()}`,
                kind: uploadTarget.templateKind,
                title: pack.name,
                description: pack.description,
                ratio: pack.ratio,
                accent: '#54B9F9',
                accentSoft: '#eaf4ff',
                tag: '上传',
                previewUrl: pack.previewUrl,
                slideUrls: pack.slideUrls,
                brand,
              };
              setTemplateAssets((prev) => [uploaded, ...prev]);
              onNotify(`${uploadTarget.templateKind === 'ppt' ? 'PPT 模板' : '一图读懂模板'}「${pack.name}」上传成功`);
            }
            setUploadTarget(null);
          }}
        />
      ) : null}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="删除素材"
        message={pendingDelete ? `确定删除「${pendingDelete.title}」？若仍被内容引用，引用处将不再显示该素材。` : ''}
        confirmLabel="删除"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={removeAsset}
      />

      {query.trim() &&
        ((activeTab === 'templates' && visibleTemplates.length === 0) ||
          (activeTab === 'brand' && visibleBrandAssets.length === 0) ||
          (activeTab === 'slides' && visibleSlides.length === 0) ||
          (activeTab === 'expressions' && visibleExpressions.length === 0)) && (
        <div className="mt-10 rounded-2xl border border-dashed border-border bg-white/60 px-6 py-12 text-center">
          <Search className="mx-auto h-7 w-7 text-muted-foreground/60" />
          <p className="mt-3 text-[13px] font-semibold text-foreground">没有找到匹配的素材</p>
          <button type="button" data-action="quiet" onClick={() => setQuery('')} className="mt-2">
            清除搜索条件
          </button>
        </div>
      )}
    </div>
  );
}
