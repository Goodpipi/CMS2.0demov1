import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { WorkbenchDialog } from './WorkbenchDialog';
import { Funnel, Search, Upload, X } from 'lucide-react';
import { readFileForPreview } from '@/lib/materialContent';
import {
  BRAND_KB_BRANDS,
  BRAND_KB_ITEMS,
  BRAND_KB_SLIDES,
  type BrandKbItem,
} from '@/lib/brandKnowledgeMocks';
import {
  MATERIAL_PICKER_SOURCE_OPTIONS,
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
import { cn } from '@/app/components/ui/utils';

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

const ALL_SOURCE_IDS = MATERIAL_PICKER_SOURCE_OPTIONS.map((option) => option.id);
const BROWSE_BRAND_LIMIT = 4;
const BROWSE_SLIDE_LIMIT = 4;
const BRAND_KB_FILE_PREFIX = 'brand-kb:';
const BRAND_SLIDE_FILE_PREFIX = 'brand-slide:';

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
  return {
    title: item.title,
    meta: `${sourceLabel} · ${item.format}`,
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
  const [selectedSources, setSelectedSources] = useState<MaterialPickerSourceId[]>(ALL_SOURCE_IDS);
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sourceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setAppliedQuery('');
    setSearching(false);
    setPreview(null);
    setSelectedSources(ALL_SOURCE_IDS);
    setSourceMenuOpen(false);
  }, [open]);

  useEffect(() => {
    if (!sourceMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!sourceMenuRef.current?.contains(event.target as Node)) {
        setSourceMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [sourceMenuOpen]);

  const hasSearched = Boolean(appliedQuery.trim());
  const showSearchResults = searching || hasSearched;
  const brandId = useMemo(() => resolveBrandId(productName), [productName]);
  const brandLabel = brandId
    ? BRAND_KB_BRANDS.find((brand) => brand.id === brandId)?.name
    : null;

  const personalHits = useMemo(() => {
    const articles = searchLiteratureByScopes('', ['personal']);
    const articleTitles = new Set(articles.map((item) => item.title));
    const articleHits: SearchHit[] = articles.flatMap((article) => {
      const sourceId = materialPickerSourceFromArticle(article);
      if (!sourceId) return [];
      return [{ key: article.id, kind: 'article' as const, article, sourceId }];
    });
    return [...articleHits, ...knowledgeHitsFor(knowledgeItems, uploadCat, '', articleTitles, true)];
  }, [knowledgeItems, uploadCat]);

  const browseBrandHits = useMemo(() => brandKbHitsFor(brandId, '', BROWSE_BRAND_LIMIT), [brandId]);
  const browseSlideHits = useMemo(() => brandSlideHitsFor(brandId, '', BROWSE_SLIDE_LIMIT), [brandId]);

  const results = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    if (!q) return [] as SearchHit[];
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

  const filteredResults = useMemo(() => {
    if (!selectedSources.length) return [] as SearchHit[];
    const allowed = new Set(selectedSources);
    return results.filter((hit) => allowed.has(hit.sourceId));
  }, [results, selectedSources]);

  const allSourcesSelected = selectedSources.length === ALL_SOURCE_IDS.length;
  const sourceButtonLabel = allSourcesSelected
    ? '搜索来源'
    : `搜索来源 · ${selectedSources.length}`;

  if (!open) return null;

  const runSearch = () => {
    const nextQuery = query.trim();
    setSearching(true);
    setSourceMenuOpen(false);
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

  const toggleSource = (id: MaterialPickerSourceId) => {
    setSelectedSources((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((entry) => entry !== id);
        return next;
      }
      return ALL_SOURCE_IDS.filter((entry) => prev.includes(entry) || entry === id);
    });
  };

  const restoreAllSources = () => {
    setSelectedSources(ALL_SOURCE_IDS);
  };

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
          <div className="literature-picker-source-filter" ref={sourceMenuRef}>
            <button
              type="button"
              className={cn('literature-source-filter-btn', !allSourcesSelected && 'is-active')}
              aria-expanded={sourceMenuOpen}
              aria-haspopup="menu"
              title="选择本次搜索的来源"
              onClick={() => setSourceMenuOpen((openMenu) => !openMenu)}
            >
              <Funnel className="h-3.5 w-3.5" strokeWidth={2.2} />
              {sourceButtonLabel}
            </button>
            {sourceMenuOpen ? (
              <div className="literature-source-filter-menu" role="menu" aria-label="本次搜索来源">
                <div className="literature-source-filter-menu-head">
                  <span>本次搜索来源</span>
                  {!allSourcesSelected ? (
                    <button type="button" className="literature-source-filter-reset" onClick={restoreAllSources}>
                      恢复全部
                    </button>
                  ) : null}
                </div>
                <ul className="literature-source-filter-list">
                  {MATERIAL_PICKER_SOURCE_OPTIONS.map((option) => {
                    const checked = selectedSources.includes(option.id);
                    return (
                      <li key={option.id}>
                        <label className="literature-source-filter-option">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSource(option.id)}
                          />
                          <span>{option.label}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
          <button data-action="primary" type="button" className="btn primary literature-search-btn" disabled={searching} onClick={runSearch}>
            {searching ? '检索中…' : '确认搜索'}
          </button>
        </div>

        {showSearchResults ? (
          <section className="literature-picker-results" aria-busy={searching}>
            <header className="literature-picker-results-head">
              <div className="literature-picker-results-title">
                <h4>搜索结果</h4>
                <em>{searching ? '…' : filteredResults.length}</em>
              </div>
            </header>
            <div className="literature-picker-list literature-picker-results-list">
              {searching ? (
                <div className="literature-picker-empty">正在检索…</div>
              ) : filteredResults.length === 0 ? (
                <div className="literature-picker-empty literature-picker-empty-filter">
                  <p>{allSourcesSelected ? '暂无匹配结果' : '所选来源暂无匹配结果'}</p>
                  {!allSourcesSelected ? (
                    <button type="button" className="btn" data-action="secondary" onClick={restoreAllSources}>
                      恢复全部来源
                    </button>
                  ) : null}
                </div>
              ) : (
                filteredResults.map((hit) => renderHit(hit, true))
              )}
            </div>
          </section>
        ) : (
          <section className="literature-picker-browse">
            <div className="literature-picker-browse-block">
              <h4>
                品牌知识库
                {brandLabel ? <span className="literature-picker-browse-brand">{brandLabel}</span> : null}
              </h4>
              <div className="literature-picker-list">
                {browseBrandHits.length === 0 ? (
                  <div className="literature-picker-empty">当前品牌暂无知识库资料</div>
                ) : (
                  browseBrandHits.map((hit) => renderHit(hit, false))
                )}
              </div>
            </div>
            <div className="literature-picker-browse-block">
              <h4>品牌素材库 · 常用幻灯</h4>
              <div className="literature-picker-list">
                {browseSlideHits.length === 0 ? (
                  <div className="literature-picker-empty">当前品牌暂无常用幻灯</div>
                ) : (
                  browseSlideHits.map((hit) => renderHit(hit, false))
                )}
              </div>
            </div>
            <div className="literature-picker-browse-block">
              <h4>个人知识收藏</h4>
              <div className="literature-picker-list">
                {personalHits.length === 0 ? (
                  <div className="literature-picker-empty">个人收藏暂无文献，可搜索或手动上传</div>
                ) : (
                  personalHits.map((hit) => renderHit(hit, false))
                )}
              </div>
            </div>
          </section>
        )}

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
