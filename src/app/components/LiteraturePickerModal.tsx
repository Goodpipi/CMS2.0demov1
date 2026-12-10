import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { WorkbenchDialog } from './WorkbenchDialog';
import { Search, Upload, X } from 'lucide-react';
import { readFileForPreview } from '@/lib/materialContent';
import {
  BRAND_KB_BRANDS,
  BRAND_KB_ITEMS,
  BRAND_KB_SLIDES,
  brandKbCategoryLabel,
  type BrandKbItem,
} from '@/lib/brandKnowledgeMocks';
import {
  materialPickerSourceFromArticle,
  materialSearchAliases,
  searchLiteratureByScopes,
  type LiteratureArticle,
  type MaterialPickerSourceId,
} from '@/lib/literatureMocks';
import { isMaterialUsable } from '@/lib/libraryUtils';
import type { LibraryItem } from '@/types/library';
import type { PickedMaterial } from '@/app/components/MaterialPickerModal';
import {
  BrandKnowledgeResultCard,
  BrandSlideResultCard,
  KnowledgeResultCard,
  LiteraturePreviewModal,
  LiteratureResultCard,
  LiteratureThirdPartyHint,
} from '@/app/components/literatureUi';

type SearchHit =
  | { key: string; kind: 'article'; article: LiteratureArticle; sourceId: MaterialPickerSourceId }
  | { key: string; kind: 'knowledge'; item: LibraryItem; sourceId: MaterialPickerSourceId }
  | { key: string; kind: 'brand_kb'; item: BrandKbItem; sourceId: 'brand_kb' }
  | { key: string; kind: 'brand_slide'; item: BrandKbItem; sourceId: 'brand_slides' };

interface LiteraturePickerModalProps {
  open: boolean;
  knowledgeItems?: LibraryItem[];
  addedLiteratureIds: string[];
  uploadCat?: string;
  /** 当前任务已选产品名，用于默认展示对应品牌资料/幻灯 */
  productName?: string | null;
  onClose: () => void;
  onAddLiterature: (article: LiteratureArticle) => void;
  onAddKnowledge: (item: LibraryItem) => void;
  onUpload: (item: PickedMaterial) => void;
  onUploadMany?: (items: PickedMaterial[]) => void;
  /** 当前预览产物的文本，用于智能文献推荐 */
  previewText?: string;
  onNotice?: (message: string) => void;
  /** 打开「相关文献推荐」弹窗，替代弹窗内检索 */
  onSmartRecommend?: () => void;
}

const SOURCE_FOLDER_TABS: { id: MaterialPickerSourceId; label: string }[] = [
  { id: 'cms', label: 'CMS' },
  { id: 'deep', label: 'DEEP' },
  { id: 'pubmed', label: 'PubMed' },
  { id: 'personal', label: '个人收藏' },
  { id: 'brand_kb', label: '品牌知识库' },
  { id: 'brand_slides', label: '常用幻灯' },
];

const DEFAULT_SOURCE_TAB: MaterialPickerSourceId = 'brand_kb';
const BRAND_KB_FILE_PREFIX = 'brand-kb:';
const BRAND_SLIDE_FILE_PREFIX = 'brand-slide:';

function emptyMessageForSource(
  sourceId: MaterialPickerSourceId,
  hasSearched: boolean,
  brandLabel: string | null
): string {
  if (hasSearched) return '该来源暂无匹配结果';
  if (sourceId === 'brand_kb') {
    return brandLabel ? `「${brandLabel}」暂无知识库资料` : '当前品牌暂无知识库资料';
  }
  if (sourceId === 'brand_slides') {
    return brandLabel ? `「${brandLabel}」暂无常用幻灯` : '当前品牌暂无常用幻灯';
  }
  if (sourceId === 'personal') return '个人收藏暂无文献，可搜索或手动上传';
  return '该来源暂无材料';
}

function matchesQuery(text: string, query: string): boolean {
  if (!query) return true;
  const haystack = text.toLowerCase();
  return materialSearchAliases(query).some((alias) => haystack.includes(alias));
}

function brandKbMatches(item: BrandKbItem, query: string): boolean {
  if (!query) return true;
  const haystack = [item.title, item.summary, item.meta, item.format, ...item.tags].join(' ').toLowerCase();
  return materialSearchAliases(query).some((alias) => haystack.includes(alias));
}

function resolveBrandId(productName?: string | null): string | null {
  const name = productName?.trim();
  if (!name) return null;
  const exact = BRAND_KB_BRANDS.find((brand) => brand.name === name);
  if (exact) return exact.id;
  const fuzzy = BRAND_KB_BRANDS.find(
    (brand) => name.includes(brand.name) || brand.name.includes(name) || name.includes(brand.generic)
  );
  return fuzzy?.id ?? null;
}

function knowledgeHitsFor(
  items: LibraryItem[],
  uploadCat: string,
  query: string,
  articleTitles: Set<string>,
  personalOnly: boolean
): SearchHit[] {
  return items
    .filter((item) => item.cat === uploadCat && isMaterialUsable(item))
    .filter((item) => (personalOnly ? !item.cms : true))
    .filter((item) => matchesQuery(`${item.title} ${item.meta} ${item.contentText ?? ''}`, query))
    .filter((item) => !articleTitles.has(item.title))
    .map((item) => ({
      key: `knowledge-${item.id}`,
      kind: 'knowledge' as const,
      item,
      sourceId: (item.cms ? 'cms' : 'personal') as MaterialPickerSourceId,
    }));
}

function brandKbHitsFor(brandId: string | null, query: string, limit?: number): SearchHit[] {
  let list = BRAND_KB_ITEMS.filter((item) => brandKbMatches(item, query));
  if (brandId) {
    const preferred = list.filter((item) => item.brandId === brandId);
    const rest = list.filter((item) => item.brandId !== brandId);
    list = preferred.length ? preferred : rest;
  }
  if (typeof limit === 'number') list = list.slice(0, limit);
  return list.map((item) => ({
    key: `brand-kb-${item.id}`,
    kind: 'brand_kb' as const,
    item,
    sourceId: 'brand_kb' as const,
  }));
}

function brandSlideHitsFor(brandId: string | null, query: string, limit?: number): SearchHit[] {
  let list = BRAND_KB_SLIDES.filter((item) => brandKbMatches(item, query));
  if (brandId) {
    const preferred = list.filter((item) => item.brandId === brandId);
    const rest = list.filter((item) => item.brandId !== brandId);
    list = preferred.length ? preferred : rest;
  }
  if (typeof limit === 'number') list = list.slice(0, limit);
  return list.map((item) => ({
    key: `brand-slide-${item.id}`,
    kind: 'brand_slide' as const,
    item,
    sourceId: 'brand_slides' as const,
  }));
}

function brandItemToPicked(
  item: BrandKbItem,
  uploadCat: string,
  kind: 'brand_kb' | 'brand_slides'
): PickedMaterial {
  const sourceLabel = kind === 'brand_slides' ? '品牌素材库 · 常用幻灯' : '品牌知识库';
  const categoryLabel = kind === 'brand_kb' ? brandKbCategoryLabel(item.category) : null;
  return {
    title: item.title,
    meta: [sourceLabel, categoryLabel, item.format].filter(Boolean).join(' · '),
    cat: uploadCat,
    cms: Boolean(item.cms),
    fileName: `${kind === 'brand_slides' ? BRAND_SLIDE_FILE_PREFIX : BRAND_KB_FILE_PREFIX}${item.id}`,
    contentType: item.previewUrl ? 'image' : 'text',
    contentUrl: item.previewUrl,
    contentText: [item.summary, item.meta, item.format].filter(Boolean).join('\n\n'),
    validUntil: item.validUntil,
  };
}

const SMART_KEYWORDS = ['慢性肾脏病', '慢性肾病', '尿白蛋白', 'SGLT2', 'eGFR', 'CKD', '筛查', '心衰', '房颤', '随访', '健康素养'];

function smartKeyword(preview: string): string {
  const text = preview.trim();
  const hit = SMART_KEYWORDS.find((keyword) => text.toLowerCase().includes(keyword.toLowerCase()));
  if (hit) return hit;
  const phrase = text.split(/[\s,，。；;、]/).map((item) => item.trim()).find((item) => item.length >= 2);
  return (phrase || text).slice(0, 18);
}

export function LiteraturePickerModal({
  open,
  knowledgeItems = [],
  addedLiteratureIds,
  uploadCat = '参考知识',
  productName = null,
  onClose,
  onAddLiterature,
  onAddKnowledge,
  onUpload,
  onUploadMany,
  previewText = '',
  onNotice,
  onSmartRecommend,
}: LiteraturePickerModalProps) {
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [preview, setPreview] = useState<SearchHit | null>(null);
  const [activeSource, setActiveSource] = useState<MaterialPickerSourceId>(DEFAULT_SOURCE_TAB);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setAppliedQuery('');
    setSearching(false);
    setPreview(null);
    setActiveSource(DEFAULT_SOURCE_TAB);
  }, [open]);

  const hasSearched = Boolean(appliedQuery.trim());
  const brandId = useMemo(() => resolveBrandId(productName), [productName]);
  const brandLabel = brandId
    ? BRAND_KB_BRANDS.find((brand) => brand.id === brandId)?.name ?? null
    : null;

  const catalogHits = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    const articles = searchLiteratureByScopes(appliedQuery, ['cms', 'deep', 'personal', 'external']);
    const articleTitles = new Set(articles.map((item) => item.title));
    const articleHits: SearchHit[] = articles.flatMap((article) => {
      const sourceId = materialPickerSourceFromArticle(article);
      if (!sourceId) return [];
      return [{ key: article.id, kind: 'article' as const, article, sourceId }];
    });
    return [
      ...articleHits,
      ...knowledgeHitsFor(knowledgeItems, uploadCat, q, articleTitles, false),
      ...brandKbHitsFor(brandId, q),
      ...brandSlideHitsFor(brandId, q),
    ];
  }, [appliedQuery, knowledgeItems, uploadCat, brandId]);

  const sourceCounts = useMemo(() => {
    const counts = Object.fromEntries(
      SOURCE_FOLDER_TABS.map((tab) => [tab.id, 0])
    ) as Record<MaterialPickerSourceId, number>;
    for (const hit of catalogHits) {
      counts[hit.sourceId] += 1;
    }
    return counts;
  }, [catalogHits]);

  const activeHits = useMemo(
    () => catalogHits.filter((hit) => hit.sourceId === activeSource),
    [catalogHits, activeSource]
  );

  useEffect(() => {
    if (!hasSearched || searching) return;
    if (sourceCounts[activeSource] > 0) return;
    const firstWithHits = SOURCE_FOLDER_TABS.find((tab) => sourceCounts[tab.id] > 0);
    if (firstWithHits) setActiveSource(firstWithHits.id);
  }, [hasSearched, searching, sourceCounts, activeSource]);

  if (!open) return null;

  const runSearch = () => {
    const nextQuery = query.trim();
    setSearching(true);
    window.setTimeout(() => {
      setAppliedQuery(nextQuery);
      setSearching(false);
    }, 220);
  };

  const runSmartRecommend = () => {
    const source = previewText.trim();
    if (!source) {
      onNotice?.('当前没有可检索的预览产物');
      return;
    }
    const keyword = smartKeyword(source);
    setQuery(keyword);
    setSearching(true);
    window.setTimeout(() => {
      setAppliedQuery(keyword);
      setSearching(false);
    }, 220);
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const items: PickedMaterial[] = [];
    for (const file of files) {
      const previewFile = await readFileForPreview(file);
      items.push({
        title: file.name,
        meta: `本地上传 · ${(file.size / 1024).toFixed(0)}KB · 已解析`,
        cat: uploadCat,
        cms: false,
        fileName: file.name,
        ...previewFile,
      });
    }
    if (items.length > 1 && onUploadMany) onUploadMany(items);
    else if (items[0]) onUpload(items[0]);
  };

  const addedKnowledgeIds = new Set(
    knowledgeItems.filter((item) => item.referenced ?? item.def).map((item) => item.id)
  );
  const addedBrandKbIds = new Set(
    knowledgeItems
      .map((item) => item.fileName)
      .filter((name): name is string => Boolean(name?.startsWith(BRAND_KB_FILE_PREFIX)))
      .map((name) => name.slice(BRAND_KB_FILE_PREFIX.length))
  );
  const addedBrandSlideIds = new Set(
    knowledgeItems
      .map((item) => item.fileName)
      .filter((name): name is string => Boolean(name?.startsWith(BRAND_SLIDE_FILE_PREFIX)))
      .map((name) => name.slice(BRAND_SLIDE_FILE_PREFIX.length))
  );

  const addBrandHit = (hit: Extract<SearchHit, { kind: 'brand_kb' | 'brand_slide' }>) => {
    onUpload(brandItemToPicked(hit.item, uploadCat, hit.kind === 'brand_slide' ? 'brand_slides' : 'brand_kb'));
  };

  const previewArticle = preview?.kind === 'article' ? preview.article : null;
  const previewItem = preview?.kind === 'knowledge' ? preview.item : null;
  const previewBrandItem =
    preview?.kind === 'brand_kb' || preview?.kind === 'brand_slide' ? preview.item : null;
  const previewBrandSource =
    preview?.kind === 'brand_kb'
      ? 'brand_kb'
      : preview?.kind === 'brand_slide'
        ? 'brand_slides'
        : undefined;
  const previewAdded = previewArticle
    ? addedLiteratureIds.includes(previewArticle.id)
    : previewItem
      ? addedKnowledgeIds.has(previewItem.id)
      : preview?.kind === 'brand_kb'
        ? addedBrandKbIds.has(preview.item.id)
        : preview?.kind === 'brand_slide'
          ? addedBrandSlideIds.has(preview.item.id)
          : false;

  const renderHit = (hit: SearchHit, compact: boolean) => {
    if (hit.kind === 'article') {
      return (
        <LiteratureResultCard
          key={hit.key}
          article={hit.article}
          added={addedLiteratureIds.includes(hit.article.id)}
          compact={compact}
          onAdd={() => onAddLiterature(hit.article)}
          onPreview={() => setPreview(hit)}
        />
      );
    }
    if (hit.kind === 'knowledge') {
      return (
        <KnowledgeResultCard
          key={hit.key}
          item={hit.item}
          added={addedKnowledgeIds.has(hit.item.id)}
          compact={compact}
          onAdd={() => onAddKnowledge(hit.item)}
          onPreview={() => setPreview(hit)}
        />
      );
    }
    if (hit.kind === 'brand_kb') {
      return (
        <BrandKnowledgeResultCard
          key={hit.key}
          item={hit.item}
          added={addedBrandKbIds.has(hit.item.id)}
          compact={compact}
          onAdd={() => addBrandHit(hit)}
          onPreview={() => setPreview(hit)}
        />
      );
    }
    return (
      <BrandSlideResultCard
        key={hit.key}
        item={hit.item}
        added={addedBrandSlideIds.has(hit.item.id)}
        compact={compact}
        onAdd={() => addBrandHit(hit)}
        onPreview={() => setPreview(hit)}
      />
    );
  };

  return (
    <WorkbenchDialog className="modal-bg show material-picker-bg literature-picker-bg" label="添加材料" onClose={onClose}>
      <div
        className="modal literature-picker-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="literature-picker-head">
          <div>
            <h3 id="literature-picker-title">添加材料</h3>
            <LiteratureThirdPartyHint />
          </div>
          <div className="literature-picker-head-actions">
            <button data-action="quiet" data-icon-only title="关闭" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭">
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="literature-picker-toolbar">
          <div className="literature-picker-search">
            <Search className="literature-picker-search-icon" />
            <input
              className="glass-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && runSearch()}
              placeholder="输入关键词，如疾病、药物、期刊…"
              aria-label="文献关键词"
            />
          </div>
          <button data-action="primary" type="button" className="btn primary literature-search-btn" disabled={searching} onClick={runSearch}>
            {searching ? '检索中…' : '确认搜索'}
          </button>
        </div>

        <section className="literature-picker-catalog" aria-busy={searching}>
          <div className="literature-folder-chrome">
            <div className="literature-folder-tabs" role="tablist" aria-label="材料来源">
              {SOURCE_FOLDER_TABS.map((tab) => {
                const count = sourceCounts[tab.id];
                const selected = activeSource === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`literature-folder-tab${selected ? ' active' : ''}`}
                    onClick={() => setActiveSource(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <em>{searching && selected ? '…' : count}</em>
                  </button>
                );
              })}
            </div>
            <div
              className="literature-folder-body"
              role="tabpanel"
              aria-label={SOURCE_FOLDER_TABS.find((tab) => tab.id === activeSource)?.label}
            >
              <div className="literature-folder-meta" aria-hidden={!hasSearched && !(brandLabel && (activeSource === 'brand_kb' || activeSource === 'brand_slides'))}>
                {(activeSource === 'brand_kb' || activeSource === 'brand_slides') && brandLabel && !hasSearched ? (
                  <div className="literature-folder-brand-hint">当前品牌：{brandLabel}</div>
                ) : null}
                {hasSearched ? (
                  <div className="literature-folder-status">
                    <span>搜索结果</span>
                    <em>{searching ? '…' : activeHits.length}</em>
                  </div>
                ) : null}
              </div>
              <div className="literature-picker-list literature-folder-list">
                {searching ? (
                  <div className="literature-picker-empty">正在检索…</div>
                ) : activeHits.length === 0 ? (
                  <div className="literature-picker-empty">
                    {emptyMessageForSource(activeSource, hasSearched, brandLabel)}
                  </div>
                ) : (
                  activeHits.map((hit) => renderHit(hit, hasSearched))
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="literature-picker-foot">
          <button data-action="secondary" type="button" className="btn literature-upload-btn" title="可一次选择多个文件" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" strokeWidth={2.2} />
            手动上传
          </button>
          <button
            data-action="secondary"
            type="button"
            className="btn literature-smart-btn"
            disabled={searching}
            title="基于当前预览产物进行文献的智能检索"
            onClick={() => {
              if (onSmartRecommend) {
                onSmartRecommend();
                return;
              }
              runSmartRecommend();
            }}
          >
            智能文献推荐
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.svg,.txt,.md"
          multiple
          onChange={handleUpload}
        />
      </div>

      {(previewArticle || previewItem || previewBrandItem) && (
        <LiteraturePreviewModal
          article={previewArticle}
          item={previewItem}
          brandItem={previewBrandItem}
          brandSource={previewBrandSource}
          added={previewAdded}
          onAdd={
            previewArticle
              ? () => onAddLiterature(previewArticle)
              : previewItem
                ? () => onAddKnowledge(previewItem)
                : preview && (preview.kind === 'brand_kb' || preview.kind === 'brand_slide')
                  ? () => addBrandHit(preview)
                  : undefined
          }
          onClose={() => setPreview(null)}
        />
      )}
    </WorkbenchDialog>
  );
}
