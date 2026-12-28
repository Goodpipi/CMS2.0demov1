import { BookOpen, Check, ExternalLink, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { WorkbenchDialog } from './WorkbenchDialog';
import type { LibraryItem } from '@/types/library';
import {
  BRAND_KB_BRANDS,
  brandKbCategoryLabel,
  type BrandKbItem,
} from '@/lib/brandKnowledgeMocks';
import {
  buildLiteratureFullText,
  inferLiteratureScope,
  literatureCitationMeta,
  literatureSourceLabel,
  materialPickerSourceFromArticle,
  materialPickerSourceLabel,
  type LiteratureArticle,
  type LiteratureScope,
  type MaterialPickerSourceId,
} from '@/lib/literatureMocks';
import { cn } from '@/app/components/ui/utils';

const RECOMMEND_SOURCE_TABS: { id: MaterialPickerSourceId; label: string }[] = [
  { id: 'cms', label: 'CMS' },
  { id: 'deep', label: 'DEEP' },
  { id: 'pubmed', label: 'PubMed' },
  { id: 'personal', label: '个人收藏' },
];

const RECOMMEND_DEFAULT_TAB: MaterialPickerSourceId = 'cms';

export function LiteratureRecommendButton({ onClick }: { onClick: () => void }) {
  return (
    <button data-action="secondary" type="button" className="literature-recommend-btn" onClick={onClick}>
      <BookOpen size={16} strokeWidth={1.85} aria-hidden />
      智能文献推荐
    </button>
  );
}

export function LiteratureThirdPartyHint({ className }: { className?: string }) {
  return (
    <div className={cn('small literature-more-hint', className)}>
      如需检索更多文献，请访问
      <a href="https://www.cnki.net/" target="_blank" rel="noreferrer">
        CNKI
      </a>
      ，
      <a href="https://med.wanfangdata.com.cn/" target="_blank" rel="noreferrer">
        万方医学
      </a>
      等三方知识库。
    </div>
  );
}

export function LiteratureSourceTag({
  scope,
  label,
}: {
  scope: LiteratureScope;
  label: string;
}) {
  return (
    <span
      className={cn(
        'literature-source-tag',
        scope === 'deep' && 'is-deep',
        scope === 'personal' && 'is-personal',
        scope === 'external' && 'is-external'
      )}
    >
      {label}
    </span>
  );
}

export function LiteraturePremiumTag() {
  return <span className="literature-premium-tag">优质文献</span>;
}

export function isCmsPremiumArticle(article: LiteratureArticle) {
  return Boolean(article.premium) && inferLiteratureScope(article) === 'cms';
}

export function isCmsPremiumKnowledge(item: LibraryItem) {
  return Boolean(item.cms) && /approved|优质/i.test(`${item.title} ${item.meta} ${item.contentText ?? ''}`);
}

export function LiteraturePreviewModal({
  article,
  item,
  brandItem,
  brandSource,
  added,
  onAdd,
  onClose,
}: {
  article?: LiteratureArticle | null;
  item?: LibraryItem | null;
  brandItem?: BrandKbItem | null;
  brandSource?: Extract<MaterialPickerSourceId, 'brand_kb' | 'brand_slides'>;
  added?: boolean;
  onAdd?: () => void;
  onClose: () => void;
}) {
  const title = article?.title || item?.title || brandItem?.title;
  if (!title) return null;
  const scope: LiteratureScope = article
    ? inferLiteratureScope(article)
    : item?.cms || brandItem
      ? 'cms'
      : 'personal';
  const sourceLabel = article
    ? literatureSourceLabel(article)
    : brandItem
      ? materialPickerSourceLabel(brandSource || 'brand_kb')
      : item?.cms
        ? 'CMS'
        : '个人收藏夹';
  const meta = article
    ? literatureCitationMeta(article, { includeJournal: true })
    : brandItem
      ? `${brandItem.format} · ${brandItem.meta}`
      : item?.meta || '';
  const body = article
    ? buildLiteratureFullText(article)
    : brandItem
      ? [brandItem.summary, '', brandItem.meta, brandItem.format].filter(Boolean).join('\n')
      : item?.contentText || item?.meta || '';
  const canAdd = Boolean(onAdd) && (article ? article.access === 'free' : true);
  const isPremium = article ? isCmsPremiumArticle(article) : item ? isCmsPremiumKnowledge(item) : false;
  const brand = brandItem ? BRAND_KB_BRANDS.find((entry) => entry.id === brandItem.brandId) : null;

  return createPortal(
    <WorkbenchDialog className="modal-bg show literature-preview-bg" label={title} onClose={onClose}>
      <div
        className="modal literature-preview-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="literature-preview-head">
          <div>
            <div className="literature-card-meta">
              <LiteratureSourceTag scope={scope} label={sourceLabel} />
              {brandItem && brandSource === 'brand_kb' ? (
                <span className="literature-category-tag">{brandKbCategoryLabel(brandItem.category)}</span>
              ) : null}
              {isPremium ? <LiteraturePremiumTag /> : null}
              {meta ? <span className="literature-journal">{meta}</span> : null}
            </div>
            <h3 id="literature-preview-title">{title}</h3>
          </div>
          <button data-action="quiet" data-icon-only title="关闭" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </header>
        <div className="literature-preview-body">
          {brandItem && brandSource === 'brand_slides' ? (
            <div className="literature-preview-slide">
              <BrandSlideThumb item={brandItem} />
              <p className="literature-abstract">{brandItem.summary}</p>
            </div>
          ) : (
            <pre className="literature-preview-document">{body}</pre>
          )}
        </div>
        <footer className="literature-preview-foot">
          <span className="small">{brand ? `${brand.name} · 预览` : '全文预览'}</span>
          <div className="literature-actions">
            {canAdd ? (
              <button
                data-action="primary"
                type="button"
                className="btn literature-add-btn"
                disabled={added}
                onClick={onAdd}
              >
                {added ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                    已添加
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                    添加到当前任务
                  </>
                )}
              </button>
            ) : null}
            <button data-action="quiet" type="button" className="btn" onClick={onClose}>
              关闭
            </button>
          </div>
        </footer>
      </div>
    </WorkbenchDialog>,
    document.body
  );
}

const FALLBACK_SLIDE_PREVIEW = '/ppt-templates/eylea-namd-01.png';

export function BrandSlideThumb({ item }: { item: BrandKbItem }) {
  const src = item.previewUrl?.trim() || FALLBACK_SLIDE_PREVIEW;
  return (
    <img
      className="literature-slide-thumb-img"
      src={src}
      alt={item.title}
    />
  );
}

export function LiteratureResultCard({
  article,
  added,
  compact = false,
  onAdd,
  onPreview,
}: {
  article: LiteratureArticle;
  added: boolean;
  compact?: boolean;
  onAdd: () => void;
  onPreview: () => void;
}) {
  const scope = inferLiteratureScope(article);
  const sourceLabel = literatureSourceLabel(article);
  const canAdd = article.access === 'free';
  const isPremium = isCmsPremiumArticle(article);

  return (
    <article
      className={cn(
        'literature-card literature-picker-card',
        compact && 'is-compact',
        isPremium && 'is-premium',
        added && 'is-added'
      )}
    >
      <div className="literature-card-top">
        <div className="literature-card-meta">
          <LiteratureSourceTag scope={scope} label={sourceLabel} />
          <span className="literature-type-tag">文献</span>
        </div>
        {!compact && (
          <LiteratureCardActions
            canAdd={canAdd}
            added={added}
            sourceUrl={article.sourceUrl}
            onAdd={onAdd}
          />
        )}
      </div>
      {canAdd ? (
        <button type="button" className="literature-title-btn" onClick={onPreview}>
          {article.title}
        </button>
      ) : (
        <h5>{article.title}</h5>
      )}
      <p className="literature-abstract">{article.abstract}</p>
      {compact && (
        <LiteratureCardActions
          canAdd={canAdd}
          added={added}
          sourceUrl={article.sourceUrl}
          onAdd={onAdd}
        />
      )}
    </article>
  );
}

export function KnowledgeResultCard({
  item,
  added,
  compact = false,
  onAdd,
  onPreview,
}: {
  item: LibraryItem;
  added: boolean;
  compact?: boolean;
  onAdd: () => void;
  onPreview: () => void;
}) {
  const scope: LiteratureScope = item.cms ? 'cms' : 'personal';
  const sourceLabel = item.cms ? 'CMS' : '个人收藏夹';
  const isPremium = isCmsPremiumKnowledge(item);
  const formatLabel =
    item.fileName?.split('.').pop()?.toUpperCase() ||
    (item.contentType === 'pdf' ? 'PDF' : item.contentType === 'image' ? '图片' : '知识资料');
  return (
    <article
      className={cn(
        'literature-card literature-picker-card',
        compact && 'is-compact',
        isPremium && 'is-premium',
        added && 'is-added'
      )}
    >
      <div className="literature-card-top">
        <div className="literature-card-meta">
          <LiteratureSourceTag scope={scope} label={sourceLabel} />
          <span className="literature-type-tag">{formatLabel}</span>
        </div>
        {!compact && <AddToTaskButton added={added} onAdd={onAdd} />}
      </div>
      <button type="button" className="literature-title-btn" onClick={onPreview}>
        {item.title}
      </button>
      {item.contentText ? <p className="literature-abstract">{item.contentText}</p> : null}
      {compact && (
        <div className="literature-actions">
          <AddToTaskButton added={added} onAdd={onAdd} />
        </div>
      )}
    </article>
  );
}

export function BrandKnowledgeResultCard({
  item,
  added,
  compact = false,
  onAdd,
  onPreview,
}: {
  item: BrandKbItem;
  added: boolean;
  compact?: boolean;
  onAdd: () => void;
  onPreview: () => void;
}) {
  return (
    <article
      className={cn(
        'literature-card literature-picker-card',
        compact && 'is-compact',
        added && 'is-added'
      )}
    >
      <div className="literature-card-top">
        <div className="literature-card-meta">
          <LiteratureSourceTag scope="cms" label="品牌知识库" />
          <span className="literature-category-tag">{brandKbCategoryLabel(item.category)}</span>
          <span className="literature-type-tag">{item.format || '资料'}</span>
        </div>
        {!compact && <AddToTaskButton added={added} onAdd={onAdd} />}
      </div>
      <button type="button" className="literature-title-btn" onClick={onPreview}>
        {item.title}
      </button>
      <p className="literature-abstract">{item.summary}</p>
      {compact && (
        <div className="literature-actions">
          <AddToTaskButton added={added} onAdd={onAdd} />
        </div>
      )}
    </article>
  );
}

export function BrandSlideResultCard({
  item,
  added,
  compact = false,
  onAdd,
  onPreview,
}: {
  item: BrandKbItem;
  added: boolean;
  compact?: boolean;
  onAdd: () => void;
  onPreview: () => void;
}) {
  return (
    <article
      className={cn(
        'literature-card literature-picker-card',
        compact && 'is-compact',
        added && 'is-added'
      )}
    >
      <div className="literature-card-top">
        <div className="literature-card-meta">
          <LiteratureSourceTag scope="cms" label="品牌素材库 · 常用幻灯" />
          <span className="literature-type-tag">{item.format || '16:9 单页'}</span>
        </div>
        {!compact && <AddToTaskButton added={added} onAdd={onAdd} />}
      </div>
      <button type="button" className="literature-title-btn" onClick={onPreview}>
        {item.title}
      </button>
      {compact && (
        <div className="literature-actions">
          <AddToTaskButton added={added} onAdd={onAdd} />
        </div>
      )}
    </article>
  );
}

function AddToTaskButton({ added, onAdd }: { added: boolean; onAdd: () => void }) {
  return (
    <button
      data-action="primary"
      type="button"
      className="btn literature-add-btn"
      disabled={added}
      onClick={onAdd}
    >
      {added ? (
        <>
          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
          已添加
        </>
      ) : (
        <>
          <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
          添加到当前任务
        </>
      )}
    </button>
  );
}

function LiteratureCardActions({
  canAdd,
  added,
  sourceUrl,
  onAdd,
}: {
  canAdd: boolean;
  added: boolean;
  sourceUrl: string;
  onAdd: () => void;
}) {
  return (
    <div className="literature-actions">
      {canAdd ? (
        <AddToTaskButton added={added} onAdd={onAdd} />
      ) : (
        <a data-action="secondary" className="btn literature-link-btn literature-source-btn" href={sourceUrl} target="_blank" rel="noreferrer">
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={2.2} />
          查看原文链接
        </a>
      )}
    </div>
  );
}

export function LiteratureRecommendBody({
  results,
  searching,
  addedIds,
  onAdd,
  onResearch,
}: {
  results: LiteratureArticle[];
  searching?: boolean;
  addedIds: string[];
  onAdd: (article: LiteratureArticle) => void;
  onResearch?: () => void;
}) {
  const [activeSource, setActiveSource] = useState<MaterialPickerSourceId>(RECOMMEND_DEFAULT_TAB);
  const [preview, setPreview] = useState<LiteratureArticle | null>(null);

  const catalog = useMemo(() => {
    return results.flatMap((article) => {
      const sourceId = materialPickerSourceFromArticle(article);
      if (!sourceId) return [];
      if (sourceId === 'brand_kb' || sourceId === 'brand_slides') return [];
      return [{ key: article.id, article, sourceId }];
    });
  }, [results]);

  const sourceCounts = useMemo(() => {
    const counts = Object.fromEntries(
      RECOMMEND_SOURCE_TABS.map((tab) => [tab.id, 0])
    ) as Record<MaterialPickerSourceId, number>;
    for (const hit of catalog) {
      counts[hit.sourceId] += 1;
    }
    return counts;
  }, [catalog]);

  const activeHits = useMemo(
    () => catalog.filter((hit) => hit.sourceId === activeSource),
    [catalog, activeSource]
  );

  useEffect(() => {
    setPreview(null);
  }, [results]);

  useEffect(() => {
    if (searching) return;
    if (sourceCounts[activeSource] > 0) return;
    const firstWithHits = RECOMMEND_SOURCE_TABS.find((tab) => sourceCounts[tab.id] > 0);
    if (firstWithHits) setActiveSource(firstWithHits.id);
  }, [searching, sourceCounts, activeSource]);

  return (
    <div className="literature-panel literature-recommend-body">
      <div className="literature-panel-head">
        <div>
          <h4>推荐文献</h4>
          <LiteratureThirdPartyHint />
        </div>
        {onResearch ? (
          <div className="literature-panel-actions">
            <button data-action="primary" type="button" className="btn primary" disabled={searching} onClick={onResearch}>
              {searching ? '检索中…' : '重新检索文献'}
            </button>
          </div>
        ) : null}
      </div>
      <div className="literature-folder-chrome literature-recommend-folder">
        <div className="literature-folder-tabs" role="tablist" aria-label="文献来源">
          {RECOMMEND_SOURCE_TABS.map((tab) => {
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
                <em>{searching && selected ? '…' : sourceCounts[tab.id]}</em>
              </button>
            );
          })}
        </div>
        <div
          className="literature-folder-body"
          role="tabpanel"
          aria-label={RECOMMEND_SOURCE_TABS.find((tab) => tab.id === activeSource)?.label}
        >
          <div className="literature-folder-meta">
            <div className="literature-folder-status">
              <span>推荐结果</span>
              <em>{searching ? '…' : activeHits.length}</em>
            </div>
          </div>
          <div className="literature-picker-list literature-folder-list literature-recommend-list">
            {searching ? (
              <div className="literature-picker-empty">正在根据当前页面信息检索文献…</div>
            ) : activeHits.length === 0 ? (
              <div className="literature-picker-empty">
                {results.length === 0 ? '暂无推荐文献。' : '该来源暂无推荐文献'}
              </div>
            ) : (
              activeHits.map((hit) => (
                <LiteratureResultCard
                  key={hit.key}
                  article={hit.article}
                  added={addedIds.includes(hit.article.id)}
                  compact
                  onAdd={() => onAdd(hit.article)}
                  onPreview={() => setPreview(hit.article)}
                />
              ))
            )}
          </div>
        </div>
      </div>
      {preview && (
        <LiteraturePreviewModal
          article={preview}
          added={addedIds.includes(preview.id)}
          onAdd={() => onAdd(preview)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

export function LiteratureRecommendModal({
  open,
  searching,
  results,
  addedIds,
  onAdd,
  onResearch,
  onClose,
}: {
  open: boolean;
  searching?: boolean;
  results: LiteratureArticle[];
  addedIds: string[];
  onAdd: (article: LiteratureArticle) => void;
  onResearch?: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <WorkbenchDialog
      className="modal-bg show literature-recommend-bg"
      label="相关文献推荐"
      onClose={onClose}
    >
      <div
        className="modal literature-recommend-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="literature-recommend-head">
          <h3>相关文献推荐</h3>
          <button data-action="quiet" data-icon-only title="关闭" type="button" className="literature-picker-close" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </header>
        <LiteratureRecommendBody
          results={results}
          searching={searching}
          addedIds={addedIds}
          onAdd={onAdd}
          onResearch={onResearch}
        />
      </div>
    </WorkbenchDialog>
  );
}
