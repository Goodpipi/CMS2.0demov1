import { LiteratureRecommendButton } from './literatureUi';
import { NextStepButton } from '@/app/components/NextStepButton';
import { GenerateLangSelect } from '@/app/components/GenerateLangSelect';
import type { Lang } from '@/lib/i18n';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import '@/styles/outline-page-card.css';
import { AlignLeft, BookOpen, Image, Info, Palette, RotateCw, ShieldCheck } from 'lucide-react';
import { RegenerateButton } from './RegenerateButton';
import type { OutlineRefImage, PptOutline, PptOutlinePage, PptOutlinePageKind } from '@/types/content';
import type { ContentBrand } from '@/lib/brands';
import { expressionsForBrand, type CommonExpression } from '@/lib/commonExpressions';
import { genId, makeOutlinePage, outlinePageCount } from './pptUtils';
import { attachStorylinePointsToOutline, isPageDetachedFromStoryline } from '@/lib/storylineOutline';
import { PPT_BUILTIN_TEMPLATES, type PptBuiltinTemplate } from './pptTemplates';
import { PptTemplateCardContent, PptTemplatePickerModal } from './PptTemplatePickerModal';
import { citeEntries, OutlineReferencedImages, OutlineStaticList } from './OutlinePageEditModal';
import { ComplianceNoteCard } from './ComplianceNoteCard';
import { ComplianceRiskIcon } from './ComplianceRiskIcon';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { OverflowMenu } from './OverflowMenu';
import '@/styles/outline-visual-request.css';
import {
  highestRiskInBullets,
  pageBulletsHaveCompliance,
  type StorylineComplianceIssue,
} from '@/lib/storylineCompliance';
import { mockRevisePptPageRegion, regeneratePageFromStoryline } from '@/lib/outlineEditMock';
import {
  evidenceAfterManualEdit,
  resolveBulletEvidence,
} from '@/lib/outlineEvidence';

interface PptOutlineEditorProps {
  outline: PptOutline;
  onChange: (outline: PptOutline) => void;
  onGenerateDesigns: (mode: 'template' | 'no-template') => void;
  onRegenerateOutline: () => void;
  selectedTemplateId: string | null;
  templates?: PptBuiltinTemplate[];
  moreTemplates?: PptBuiltinTemplate[];
  onSelectTemplate: (templateId: string | null) => void;
  isGenerating?: boolean;
  reviewerMode?: boolean;
  onSaveOutlineReview?: () => void;
  variant?: 'inline' | 'overlay';
  onClose?: () => void;
  showGenerateFooter?: boolean;
  storylineContent?: string;
  onNotify?: (text: string) => void;
  templateHeading?: string;
  citationHint?: string;
  showAudienceSummary?: boolean;
  onRecommendLiterature?: () => void;
  /** 传入后，页面卡片右上角提供文献推荐 */
  onRecommendPageLiterature?: (query: string) => void;
  /** 传入后，人工编辑核心内容时可从该品牌的常用表达中选用 */
  brand?: ContentBrand;
  onSubmitCompliance?: () => void;
  /** 页面核心观点里的不合规表述高亮，并在该页右上角提示 */
  markCompliance?: boolean;
}

export function PptOutlineGenerateFooter({
  isGenerating = false,
  onGenerateDesigns,
  generateLabel = '生成PPT',
  hasExistingPpt = false,
  changedPageCount = 0,
  outlineHasChanges = false,
  templateChanged = false,
  onGenerateChangedPages,
  onRegenerateAll,
  pptLang,
  onPptLangChange,
}: {
  isGenerating?: boolean;
  selectedTemplateId?: string | null;
  templates?: PptBuiltinTemplate[];
  onGenerateDesigns: (mode: 'template' | 'no-template') => void;
  generateLabel?: string;
  /** 已有生成结果时，底部改为「局部 / 全部」双按钮 */
  hasExistingPpt?: boolean;
  changedPageCount?: number;
  outlineHasChanges?: boolean;
  templateChanged?: boolean;
  onGenerateChangedPages?: () => void;
  onRegenerateAll?: () => void;
  /** 传入后，在生成按钮旁展示 PPT 生成语言选择器 */
  pptLang?: Lang;
  onPptLangChange?: (lang: Lang) => void;
}) {
  const regenerateAll = () => {
    if (onRegenerateAll) onRegenerateAll();
    else onGenerateDesigns('no-template');
  };
  const showPartial =
    hasExistingPpt &&
    !templateChanged &&
    outlineHasChanges &&
    Boolean(onGenerateChangedPages);
  const partialLabel =
    changedPageCount > 0 ? `只生成修改页（${changedPageCount}）` : '同步页面变更';

  return (
    <footer className="ppt-outline-foot ppt-outline-generate-foot">
      {pptLang && onPptLangChange ? (
        <GenerateLangSelect value={pptLang} onChange={onPptLangChange} disabled={isGenerating} label="PPT 生成语言" />
      ) : null}
      <div className={`ppt-generate-actions${showPartial ? ' is-dual' : ''}`}>
        {showPartial ? (
          <button
            type="button"
            className="ppt-generate-btn ppt-generate-btn-alt"
            disabled={isGenerating}
            onClick={onGenerateChangedPages}
          >
            {isGenerating ? '生成中…' : partialLabel}
          </button>
        ) : null}
        <NextStepButton
          type="button"
          className="ppt-generate-btn"
          disabled={isGenerating}
          onClick={hasExistingPpt ? regenerateAll : () => onGenerateDesigns('no-template')}
        >
          {isGenerating
            ? '生成中…'
            : hasExistingPpt
              ? '全部重新生成'
              : generateLabel}
        </NextStepButton>
      </div>
      {hasExistingPpt && templateChanged ? (
        <div className="small ppt-generate-hint">已更换模板，需全部重新生成</div>
      ) : null}
    </footer>
  );
}

const PAGE_DRAG_TYPE = 'application/x-ppt-page';

function CoreContentField({
  value,
  label,
  brand,
  onChange,
  onPick,
}: {
  value: string;
  label: string;
  brand: ContentBrand;
  onChange: (value: string) => void;
  onPick?: (expression: CommonExpression) => void;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number; width: number; maxHeight: number; above: boolean } | null>(null);
  const [thumb, setThumb] = useState<{ height: number; top: number; track: number } | null>(null);
  const options = useMemo(() => {
    const query = value.trim().toLowerCase();
    const all = expressionsForBrand(brand);
    if (!query) return all;
    return all.filter((item) => item.text.toLowerCase().includes(query));
  }, [brand, value]);

  const place = () => {
    const rect = inputRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const above = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(240, above ? spaceAbove : spaceBelow));
    setBox({ top: above ? rect.top - 4 : rect.bottom + 4, left: rect.left, width: rect.width, maxHeight, above });
  };

  useEffect(() => {
    if (!open) return;
    place();
    const onMove = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.expression-suggest')) return;
      place();
    };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, value]);

  const syncThumb = () => {
    const el = listRef.current;
    if (!el || el.scrollHeight <= el.clientHeight + 1) {
      setThumb(null);
      return;
    }
    const track = el.clientHeight;
    const height = Math.max(28, (track / el.scrollHeight) * track);
    const maxTop = Math.max(1, track - height);
    const top = (el.scrollTop / (el.scrollHeight - el.clientHeight)) * maxTop;
    setThumb({ height, top, track });
  };

  useEffect(() => {
    if (!open) {
      setThumb(null);
      return;
    }
    const frame = requestAnimationFrame(syncThumb);
    return () => cancelAnimationFrame(frame);
  }, [open, options, box?.maxHeight]);

  const dragThumb = (event: ReactPointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const el = listRef.current;
    if (!el || !thumb) return;
    const startY = event.clientY;
    const startTop = thumb.top;
    const maxTop = Math.max(1, thumb.track - thumb.height);
    const move = (ev: PointerEvent) => {
      const nextTop = Math.min(maxTop, Math.max(0, startTop + ev.clientY - startY));
      el.scrollTop = (nextTop / maxTop) * (el.scrollHeight - el.clientHeight);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  return (
    <div className="ppt-manual-suggest-anchor">
      <textarea
        ref={inputRef}
        className="ppt-manual-input"
        rows={2}
        value={value}
        placeholder="请输入核心内容"
        aria-label={label}
        aria-expanded={open}
        aria-autocomplete="list"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => onChange(event.target.value)}
      />
      {open && box
        ? createPortal(
            <div
              className={`expression-suggest${box.above ? ' is-above' : ''}${thumb ? ' has-scrollbar' : ''}`}
              style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
              role="listbox"
              aria-label="常用表达"
            >
              <div
                ref={listRef}
                className="expression-suggest-list"
                style={{ maxHeight: box.maxHeight }}
                onScroll={syncThumb}
              >
                {options.length ? (
                  options.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (onPick) onPick(item);
                      else onChange(item.text);
                      setOpen(false);
                    }}
                    >
                      {item.text}
                    </button>
                  ))
                ) : (
                  <p className="expression-suggest-empty">没有匹配的常用表达</p>
                )}
              </div>
              {thumb ? (
                <div
                  className="expression-suggest-scrollbar"
                  style={{ height: thumb.track }}
                  aria-hidden
                  onMouseDown={(event) => event.preventDefault()}
                >
                  <span
                    style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
                    onPointerDown={dragThumb}
                  />
                </div>
              ) : null}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

function DragHandle() {
  return (
    <span className="ppt-drag-handle" aria-hidden>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="9" cy="6" r="1.5" />
        <circle cx="15" cy="6" r="1.5" />
        <circle cx="9" cy="12" r="1.5" />
        <circle cx="15" cy="12" r="1.5" />
        <circle cx="9" cy="18" r="1.5" />
        <circle cx="15" cy="18" r="1.5" />
      </svg>
    </span>
  );
}


function pageKindLabel(kind?: PptOutlinePageKind): string | null {
  if (kind === 'cover') return '封面';
  if (kind === 'toc') return '目录';
  if (kind === 'section-title') return '章节标题页';
  if (kind === 'content') return '正文';
  if (kind === 'back') return '封底';
  return null;
}

const BLANK_PAGE_PLACEHOLDER = '暂无***';

function blankOutlinePage(): PptOutlinePage {
  return {
    ...makeOutlinePage(BLANK_PAGE_PLACEHOLDER, 'content', [BLANK_PAGE_PLACEHOLDER], {
      visualSuggestion: '',
      references: [],
      referencedImages: [],
      bulletCites: [],
    }),
    visualRequirement: BLANK_PAGE_PLACEHOLDER,
    storylineDetached: true,
    storylinePoint: undefined,
  };
}

interface ManualDraft {
  title: string;
  bullets: { text: string; cites: string; quotes?: string[] }[];
  references: string[];
  referencedImages: OutlineRefImage[];
}

function draftFromPage(page: PptOutlinePage): ManualDraft {
  const referenceCount = (page.references || []).length;
  return {
    title: page.title,
    bullets: (page.bullets || []).map((text, index) => {
      const entries = citeEntries(page.bulletCites?.[index], page.bulletQuotes?.[index])
        .filter(({ num }) => Number.isInteger(num) && num <= referenceCount);
      return {
        text,
        cites: entries.map(({ num }) => num).join(','),
        quotes: entries.map(({ quote }) => quote),
      };
    }),
    references: [...(page.references || [])],
    referencedImages: [...(page.referencedImages || [])],
  };
}

function applyExpressionCitation(draft: ManualDraft, rowIndex: number, expression: CommonExpression): ManualDraft {
  const references = [...draft.references];
  const cites: number[] = [];
  const quotes: string[] = [];
  expression.evidences.forEach((evidence) => {
    const citation = evidence.citation.trim();
    if (!citation) return;
    let index = references.findIndex((item) => item.trim() === citation);
    if (index < 0) {
      references.push(citation);
      index = references.length - 1;
    }
    const num = index + 1;
    if (cites.includes(num)) return;
    cites.push(num);
    quotes.push(evidence.sourceText.trim());
  });
  return {
    ...draft,
    references,
    bullets: draft.bullets.map((row, index) =>
      index === rowIndex ? { ...row, text: expression.text, cites: cites.join(','), quotes } : row
    ),
  };
}

function parseCites(raw: string, max: number): number[] {
  return [
    ...new Set(
      raw
        .split(/[,，、\s]+/)
        .map((item) => Number(item))
        .filter((num) => Number.isInteger(num) && num >= 1 && num <= max)
    ),
  ];
}

function shiftCitesAfterRemoval(cites: number[] | undefined, removed: number): number[] {
  return (cites || []).filter((num) => num !== removed).map((num) => (num > removed ? num - 1 : num));
}

function shiftCiteText(raw: string, removed: number): string {
  const nums = raw
    .split(/[,，、\s]+/)
    .map((item) => Number(item))
    .filter((num) => Number.isInteger(num) && num > 0);
  return shiftCitesAfterRemoval(nums, removed).join(',');
}

function shiftQuoteList(raw: string, quotes: string[] | undefined, removed: number): string[] | undefined {
  if (!quotes) return quotes;
  const nums = raw
    .split(/[,，、\s]+/)
    .map((item) => Number(item))
    .filter((num) => Number.isInteger(num) && num > 0);
  return nums.flatMap((num, index) => (num === removed ? [] : [quotes[index] || '']));
}

function readPastedImages(event: React.ClipboardEvent, onImage: (url: string, name: string) => void): boolean {
  const files = Array.from(event.clipboardData?.items || [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
  if (!files.length) return false;
  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => onImage(String(reader.result || ''), file.name);
    reader.readAsDataURL(file);
  });
  return true;
}

function ManualImageGrid({
  images,
  referenceCount,
  onChange,
  onAdd,
}: {
  images: OutlineRefImage[];
  referenceCount: number;
  onChange: (images: OutlineRefImage[]) => void;
  onAdd: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const patchImage = (index: number, patch: Partial<OutlineRefImage>) =>
    onChange(images.map((image, itemIndex) => (itemIndex === index ? { ...image, ...patch } : image)));

  const handleFiles = (files: FileList | null) => {
    Array.from(files || [])
      .filter((file) => file.type.startsWith('image/'))
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => onAdd(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
  };

  return (
    <div className="ppt-page-field">
      <div className="ppt-page-field-head">
        <span><Image className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />引用图片</span>
        <em className="ppt-manual-hint">添加后请填写图片说明并选择参考文献角标</em>
      </div>
      <div className="outline-ref-images ppt-manual-images">
        {images.map((image, index) => (
          <figure key={`${image.url.slice(-24)}-${index}`} className="outline-ref-image ppt-manual-image">
            <img src={image.url} alt={image.alt || image.caption || '引用图片'} />
            <input
              className="ppt-manual-image-caption"
              value={image.caption}
              placeholder="请填写图片说明"
              aria-label={`图片说明 ${index + 1}`}
              onChange={(e) => patchImage(index, { caption: e.target.value, alt: e.target.value || '引用图片' })}
            />
            <select
              className="ppt-manual-cite-input ppt-manual-image-cite"
              value={String(image.cites?.[0] ?? '')}
              aria-label={`图片 ${index + 1} 角标`}
              onChange={(e) => patchImage(index, { cites: e.target.value ? [Number(e.target.value)] : [] })}
            >
              <option value="">无参考文献</option>
              {Array.from({ length: referenceCount }, (_, refIndex) => (
                <option key={refIndex} value={String(refIndex + 1)}>
                  {refIndex + 1}
                </option>
              ))}
            </select>
            <button
              data-action="danger" data-icon-only
              type="button"
              className="outline-ref-image-remove"
              aria-label={`删除引用图片 ${index + 1}`}
              title="删除引用图片"
              onClick={() => onChange(images.filter((_, itemIndex) => itemIndex !== index))}
            >
              ×
            </button>
          </figure>
        ))}
        <div
          className="ppt-manual-image-slot"
          role="button"
          tabIndex={0}
          aria-label="添加引用图片：点击选择文件，或右键粘贴图片"
          title="点击选择图片，或右键粘贴"
          contentEditable
          suppressContentEditableWarning
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileRef.current?.click();
              return;
            }
            if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') && e.key !== 'Tab') e.preventDefault();
          }}
          onBeforeInput={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleFiles(e.dataTransfer.files);
          }}
          onPaste={(e) => {
            e.preventDefault();
            e.stopPropagation();
            readPastedImages(e, (url) => onAdd(url));
          }}
        >
          <span className="ppt-manual-image-slot-inner" contentEditable={false}>
            <span className="ppt-manual-image-slot-plus">+</span>
            <span>点击上传或右键粘贴</span>
          </span>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function PageVisualRequirementEditor({ value, onSave, onCancel }: {
  value: string; onSave: (value: string) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="ppt-visual-brief">
      <label>
        <span><Palette className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />视觉需求</span>
        <textarea
          autoFocus
          className="ppt-visual-req-input"
          rows={2}
          value={draft}
          placeholder="例如：用流程图呈现这页的三个步骤"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onCancel();
            }
          }}
        />
      </label>
      <div className="ppt-visual-brief-actions">
        <button data-action="quiet" type="button" onClick={onCancel}>取消</button>
        <button data-action="secondary" type="button" onClick={() => onSave(draft.trim())}>保存</button>
      </div>
    </div>
  );
}

export function PptOutlineEditor({
  outline,
  onChange,
  onGenerateDesigns,
  onRegenerateOutline,
  selectedTemplateId,
  templates = PPT_BUILTIN_TEMPLATES,
  moreTemplates = PPT_BUILTIN_TEMPLATES,
  onSelectTemplate,
  isGenerating = false,
  reviewerMode = false,
  onSaveOutlineReview,
  variant = 'inline',
  onClose,
  showGenerateFooter = true,
  storylineContent = '',
  onNotify,
  templateHeading = '选择 PPT 模板',
  onRecommendLiterature,
  onRecommendPageLiterature,
  brand,
  onSubmitCompliance,
  markCompliance = false,
  citationHint,
  showAudienceSummary = false,
}: PptOutlineEditorProps) {
  const isInline = variant === 'inline';
  const pagesRef = useRef<HTMLDivElement>(null);
  const complianceCardRef = useRef<HTMLDivElement>(null);
  const [complianceOpen, setComplianceOpen] = useState<{
    pageId: string;
    issue: StorylineComplianceIssue;
    quote: string;
    anchor: HTMLButtonElement;
  } | null>(null);
  const [complianceCardPos, setComplianceCardPos] = useState({ top: 8, left: 8 });
  const [draggingPageKey, setDraggingPageKey] = useState<string | null>(null);
  const [dropPageKey, setDropPageKey] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pageEdit, setPageEdit] = useState<{
    chId: string;
    pgId: string;
    mode: 'manual' | 'ai';
    snapshot: PptOutlinePage;
  } | null>(null);
  const [draft, setDraft] = useState<ManualDraft | null>(null);
  const [visualEditors, setVisualEditors] = useState<Set<string>>(() => new Set());
  const [titleAiInstruction, setTitleAiInstruction] = useState('');
  const [coreAiInstruction, setCoreAiInstruction] = useState('');
  const [titlesOnly, setTitlesOnly] = useState(false);
  const [citationOpen, setCitationOpen] = useState(false);
  const citationNoteId = useId();
  const citationRef = useRef<HTMLSpanElement>(null);
  const [pageFoldOverrides, setPageFoldOverrides] = useState<Map<string, boolean>>(() => new Map());
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    []
  );

  useEffect(() => {
    if (!citationOpen) return;
    const close = (event: MouseEvent) => {
      if (citationRef.current?.contains(event.target as Node)) return;
      setCitationOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCitationOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [citationOpen]);

  const openPageCompliance = (pageId: string, issue: StorylineComplianceIssue, anchor: HTMLButtonElement) => {
    setComplianceOpen((current) =>
      current?.pageId === pageId && current.issue.id === issue.id
        ? null
        : { pageId, issue, quote: anchor.textContent || issue.quote, anchor }
    );
  };

  useLayoutEffect(() => {
    const anchor = complianceOpen?.anchor;
    const card = complianceCardRef.current;
    if (!anchor || !card || !anchor.isConnected) return;
    const host = anchor.closest('.ppt-page-card') as HTMLElement | null;
    if (!host) return;
    const hostRect = host.getBoundingClientRect();
    const rect = anchor.getBoundingClientRect();
    const cardHeight = card.offsetHeight;
    const cardWidth = card.offsetWidth;
    const below = rect.bottom - hostRect.top + 8;
    const above = rect.top - hostRect.top - cardHeight - 8;
    const screenBottom = rect.bottom + 8 + cardHeight;
    const fitsBelow = screenBottom < window.innerHeight - 24 && below + cardHeight < hostRect.height - 8;
    const top = fitsBelow ? Math.max(8, below) : Math.max(8, above);
    const left = Math.max(8, Math.min(rect.left - hostRect.left, hostRect.width - cardWidth - 8));
    setComplianceCardPos((prev) => (prev.top === top && prev.left === left ? prev : { top, left }));
  }, [complianceOpen]);

  useEffect(() => {
    if (!complianceOpen) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.storyline-compliance-card, .storyline-flag')) return;
      setComplianceOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setComplianceOpen(null);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [complianceOpen]);

  const notify = (text: string) => {
    if (onNotify) {
      onNotify(text);
      return;
    }
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2600);
  };

  const displayOutline = useMemo(
    () => attachStorylinePointsToOutline(outline, storylineContent),
    [outline, storylineContent]
  );

  const flatPages = useMemo(
    () =>
      displayOutline.chapters.flatMap((chapter) =>
        chapter.pages.map((page) => ({ chId: chapter.id, page }))
      ),
    [displayOutline.chapters]
  );

  const updatePage = (chId: string, pgId: string, patch: Partial<PptOutlinePage>) => {
    onChange({
      ...outline,
      chapters: outline.chapters.map((ch) =>
        ch.id === chId
          ? {
              ...ch,
              pages: ch.pages.map((pg) => (pg.id === pgId ? { ...pg, ...patch } : pg)),
            }
          : ch
      ),
    });
  };

  const replacePage = (chId: string, pgId: string, page: PptOutlinePage) => {
    onChange({
      ...outline,
      chapters: outline.chapters.map((ch) =>
        ch.id === chId ? { ...ch, pages: ch.pages.map((pg) => (pg.id === pgId ? page : pg)) } : ch
      ),
    });
  };

  const resetEditUi = () => {
    setTitleAiInstruction('');
    setCoreAiInstruction('');
  };

  const expandPage = (id: string) => {
    setPageFoldOverrides((prev) => new Map(prev).set(id, false));
  };

  const openVisualEditor = (id: string) => {
    expandPage(id);
    setVisualEditors((prev) => new Set(prev).add(id));
  };

  const focusPageMenu = (id: string) => {
    document.querySelector<HTMLButtonElement>(`[data-outline-page="${CSS.escape(id)}"] .ppt-page-more-btn`)?.focus({ preventScroll: true });
  };

  const closeVisualEditor = (id: string) => {
    setVisualEditors((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    requestAnimationFrame(() => focusPageMenu(id));
  };

  const beginPageEdit = (chId: string, page: PptOutlinePage, mode: 'manual' | 'ai') => {
    setPageEdit({ chId, pgId: page.id, mode, snapshot: page });
    setDraft(mode === 'manual' ? draftFromPage(page) : null);
    expandPage(page.id);
    resetEditUi();
  };

  const stopPageEdit = (restore = false) => {
    if (restore && pageEdit) replacePage(pageEdit.chId, pageEdit.pgId, pageEdit.snapshot);
    if (pageEdit) requestAnimationFrame(() => focusPageMenu(pageEdit.pgId));
    setPageEdit(null);
    setDraft(null);
    resetEditUi();
  };

  const commitManualEdit = (page: PptOutlinePage) => {
    if (!pageEdit || !draft) return;
    const references: string[] = [];
    const referenceNumbers = new Map<number, number>();
    draft.references.forEach((item, index) => {
      const reference = item.trim();
      if (reference) {
        references.push(reference);
        referenceNumbers.set(index + 1, references.length);
      }
    });
    const rows = draft.bullets.filter((row) => row.text.trim());
    const citations = rows.map((row) => {
      const originalNumbers = parseCites(row.cites, draft.references.length);
      let quotes = row.quotes;
      if (!quotes) {
        const previousIndex = (page.bullets || []).findIndex((bullet, index) =>
          bullet.trim() === row.text.trim() &&
          (page.bulletCites?.[index] || []).join(',') === originalNumbers.join(',')
        );
        quotes = page.bulletQuotes?.[previousIndex];
      }
      return originalNumbers.flatMap((num, index) => {
        const number = referenceNumbers.get(num);
        return number ? [{ number, quote: quotes?.[index]?.trim() || '' }] : [];
      });
    });
    const next: PptOutlinePage = {
      ...page,
      title: draft.title.trim() || '未命名页面',
      bullets: rows.map((row) => row.text.trim()),
      bulletCites: citations.map((items) => items.map((item) => item.number)),
      bulletQuotes: citations.map((items) => items.map((item) => item.quote)),
      bulletEvidence: evidenceAfterManualEdit(
        page,
        rows.map((row) => row.text.trim()),
        citations.map((items) => items.map((item) => item.number))
      ),
      references,
      referencedImages: draft.referencedImages.map((image) => ({
        ...image,
        cites: (image.cites || []).flatMap((num) => referenceNumbers.get(num) ?? []),
      })),
    };
    const detached =
      !page.storylineDetached && isPageDetachedFromStoryline(pageEdit.snapshot, next, page.storylinePoint);
    if (detached) {
      next.storylineDetached = true;
      next.storylinePoint = undefined;
    }
    replacePage(pageEdit.chId, pageEdit.pgId, next);
    requestAnimationFrame(() => focusPageMenu(page.id));
    setPageEdit(null);
    setDraft(null);
    resetEditUi();
    if (detached) notify('修改后的内容与原故事线观点不一致，已不再展示对应故事线');
  };

  const applyPageAi = (page: PptOutlinePage) => {
    if (!pageEdit) return;
    const titleNote = titleAiInstruction.trim();
    const coreNote = coreAiInstruction.trim();
    if (!titleNote && !coreNote) return;
    let revised = page;
    const aiUndo = { ...page.aiUndo };
    if (titleNote) {
      aiUndo.title = page.title;
      revised = mockRevisePptPageRegion(revised, 'title', titleNote);
    }
    if (coreNote) {
      aiUndo.core = { bullets: [...(page.bullets || [])], bulletCites: page.bulletCites };
      revised = mockRevisePptPageRegion(revised, 'core', coreNote);
    }
    replacePage(pageEdit.chId, pageEdit.pgId, { ...revised, aiUndo });
    setTitleAiInstruction('');
    setCoreAiInstruction('');
  };

  const undoLastAi = (chId: string, page: PptOutlinePage) => {
    const saved = page.aiUndo;
    if (!saved || (saved.title === undefined && !saved.core)) return;
    const restored: PptOutlinePage = {
      ...page,
      ...(saved.title !== undefined ? { title: saved.title } : {}),
      ...(saved.core || {}),
      aiUndo: undefined,
    };
    replacePage(chId, page.id, restored);
    notify('已撤销最近一次AI修改');
  };

  const aiUndoButton = (chId: string, page: PptOutlinePage) => {
    const available = page.aiUndo?.title !== undefined || page.aiUndo?.core !== undefined;
    return (
      <button
        data-action="quiet" data-icon-only
        type="button"
        className="ppt-page-undo-icon-btn"
        title={available ? '撤销最近一次AI修改' : '暂无可撤销的AI修改'}
        aria-label="撤销最近一次AI修改"
        disabled={!available}
        onClick={() => undoLastAi(chId, page)}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      </button>
    );
  };

  const updateDraft = (patch: Partial<ManualDraft>) => setDraft((prev) => (prev ? { ...prev, ...patch } : prev));

  const appendDraftImage = (url: string) => {
    setDraft((prev) =>
      prev
        ? { ...prev, referencedImages: [...prev.referencedImages, { url, caption: '', alt: '引用图片', cites: [] }] }
        : prev
    );
  };

  const removeDraftReference = (index: number) => {
    if (!draft) return;
    const removed = index + 1;
    updateDraft({
      references: draft.references.filter((_, itemIndex) => itemIndex !== index),
      bullets: draft.bullets.map((row) => ({
        ...row,
        cites: shiftCiteText(row.cites, removed),
        quotes: shiftQuoteList(row.cites, row.quotes, removed),
      })),
      referencedImages: draft.referencedImages.map((image) => ({
        ...image,
        cites: shiftCitesAfterRemoval(image.cites, removed),
      })),
    });
  };

  const handleDraftPaste = (event: React.ClipboardEvent) => {
    if (readPastedImages(event, appendDraftImage)) {
      event.preventDefault();
      notify('已粘贴图片，请填写图片说明并选择参考文献角标');
    }
  };

  const insertPageAfter = (chId: string, pgId: string) => {
    const page = blankOutlinePage();
    const chapters = [...outline.chapters];
    const chIdx = chapters.findIndex((ch) => ch.id === chId);
    if (chIdx < 0) return;
    const chapter = chapters[chIdx];
    let targetChId = chapter.id;
    if (chapter.kind === 'cover' || chapter.kind === 'toc' || chapter.kind === 'back') {
      targetChId = genId('ch');
      const insertAt = chapter.kind === 'back' ? chIdx : chIdx + 1;
      chapters.splice(insertAt, 0, { id: targetChId, title: '', kind: 'section', pages: [page] });
    } else {
      const pgIdx = chapter.pages.findIndex((pg) => pg.id === pgId);
      const pages = [...chapter.pages];
      pages.splice(pgIdx + 1, 0, page);
      chapters[chIdx] = { ...chapter, pages };
    }
    onChange({ ...outline, chapters });
    // 新增页保持浏览态，不自动进入编辑；也不挂故事线观点
    resetEditUi();
  };

  const toggleCollapsed = (pgId: string) => {
    setPageFoldOverrides((prev) => new Map(prev).set(pgId, !(prev.get(pgId) ?? titlesOnly)));
  };

  const toggleTitlesOnly = () => {
    const overrides = new Map<string, boolean>();
    if (pageEdit) overrides.set(pageEdit.pgId, false);
    for (const id of visualEditors) overrides.set(id, false);
    setPageFoldOverrides(overrides);
    setTitlesOnly((current) => !current);
  };

  const removePage = (chId: string, pgId: string) => {
    if (flatPages.length <= 1) return;
    const position = flatPages.findIndex((entry) => entry.page.id === pgId);
    focusPage((flatPages[position + 1] || flatPages[position - 1]).page.id);
    onChange({
      ...outline,
      chapters: outline.chapters
        .map((ch) =>
          ch.id === chId ? { ...ch, pages: ch.pages.filter((pg) => pg.id !== pgId) } : ch
        )
        .filter((ch) => ch.pages.length > 0),
    });
  };

  const focusPage = (id: string, control = '.ppt-page-collapse-btn') => requestAnimationFrame(() => {
    pagesRef.current?.querySelector<HTMLButtonElement>(`[data-outline-page="${CSS.escape(id)}"] ${control}`)?.focus();
  });

  const movePage = (from: number, to: number) => {
    if (from < 0 || to < 0 || from >= flatPages.length || to >= flatPages.length || from === to) return;
    const source = flatPages[from];
    const target = flatPages[to];
    const chapters = outline.chapters.map((ch) => ({ ...ch, pages: [...ch.pages] }));
    const origin = chapters.find((ch) => ch.id === source.chId)!;
    const destination = chapters.find((ch) => ch.id === target.chId)!;
    const page = origin.pages.splice(origin.pages.findIndex((pg) => pg.id === source.page.id), 1)[0];
    const insertAt = destination.pages.findIndex((pg) => pg.id === target.page.id) + (from < to ? 1 : 0);
    if (origin !== destination && origin.kind && origin.kind !== 'section') {
      // A cover, contents or closing page travels with its own section.
      const chapterAt = chapters.indexOf(destination);
      const right = destination.pages.splice(insertAt);
      chapters.splice(chapterAt + 1, 0, { ...origin, id: genId('section'), pages: [page] },
        ...(right.length ? [{ ...destination, id: genId('section'), pages: right }] : []));
    } else if (origin !== destination && destination.kind && destination.kind !== 'section') {
      chapters.splice(chapters.indexOf(destination) + (from < to ? 1 : 0), 0,
        { ...origin, id: genId('section'), pages: [page] });
    } else {
      destination.pages.splice(insertAt, 0, page);
    }
    if (pageEdit) {
      const newOwner = chapters.find((chapter) => chapter.pages.some((pg) => pg.id === pageEdit.pgId));
      if (newOwner && newOwner.id !== pageEdit.chId) setPageEdit({ ...pageEdit, chId: newOwner.id });
    }
    onChange({ ...outline, chapters: chapters.filter((ch) => ch.pages.length) });
    notify(`「${page.title}」已移至第 ${to + 1} 页，共 ${flatPages.length} 页`);
    focusPage(page.id, '.ppt-page-reorder');
  };

  const handlePageDrop = (targetPageId: string, e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) return;
    e.preventDefault();
    e.stopPropagation();
    setDropPageKey(null);
    const pagePayload = e.dataTransfer.getData(PAGE_DRAG_TYPE);
    if (!pagePayload) return;
    try {
      const { pgId } = JSON.parse(pagePayload) as { pgId: string };
      movePage(flatPages.findIndex((entry) => entry.page.id === pgId), flatPages.findIndex((entry) => entry.page.id === targetPageId));
    } catch {
      /* ignore invalid payload */
    }
  };

  const shellClass = isInline ? 'ppt-outline-inline' : 'ppt-outline-overlay';
  const isLongImageOutline = templateHeading === '选择图片模板';
  const panelClass = isInline ? 'ppt-outline-inline-panel' : 'ppt-outline-panel';
  const dragIndex = draggingPageKey ? flatPages.findIndex(({ chId, page }) => `${chId}:${page.id}` === draggingPageKey) : -1;

  return (
    <div className={shellClass}>
      <div className={panelClass}>
        <header className="ppt-outline-head ppt-script-head">
          <div className="ppt-script-heading-row">
            <div className="ppt-script-title-group">
              {isInline ? (
                <h3 className="ppt-outline-inline-title">页面脚本</h3>
              ) : (
                <h2>页面脚本</h2>
              )}
              {citationHint && (
                <span className="ppt-script-info" ref={citationRef}>
                  <button
                    type="button"
                    className="ppt-script-info-btn"
                    aria-expanded={citationOpen}
                    aria-controls={citationNoteId}
                    aria-label="循证引用说明"
                    title="循证引用说明"
                    onClick={() => setCitationOpen((open) => !open)}
                  >
                    <Info size={14} strokeWidth={2.2} aria-hidden />
                  </button>
                  {citationOpen && (
                    <span id={citationNoteId} className="ppt-script-info-note" role="note">
                      {citationHint}
                    </span>
                  )}
                </span>
              )}
            </div>
            {!reviewerMode && (
              <button
                type="button"
                role="switch"
                aria-checked={titlesOnly}
                className="ppt-outline-fold-btn ppt-titles-switch"
                onClick={toggleTitlesOnly}
              >
                <span className="ppt-switch-track" aria-hidden />
                只看标题
              </button>
            )}
            {!reviewerMode && (
              <div className="ppt-outline-toolbar">
                {isLongImageOutline ? (
                  <button data-action="quiet" type="button" disabled={isGenerating} onClick={onRegenerateOutline}>
                    <RotateCw size={14} aria-hidden />重新生成长图大纲
                  </button>
                ) : (
                  <RegenerateButton label="重新生成页面脚本" onClick={onRegenerateOutline} disabled={isGenerating} />
                )}
                {onSubmitCompliance && (
                  <button data-action="review" type="button" onClick={onSubmitCompliance}>
                    <ShieldCheck size={16} strokeWidth={1.85} aria-hidden />
                    合规检查
                  </button>
                )}
                {onRecommendLiterature && <LiteratureRecommendButton onClick={onRecommendLiterature} />}
              </div>
            )}
            {!isInline && onClose && (
              <button data-action="quiet" data-icon-only type="button" className="ppt-close-btn" onClick={onClose} aria-label="关闭">
                ×
              </button>
            )}
          </div>
          {showAudienceSummary && <div className="ppt-script-meta-row">
            <div className="small">
              受众：{outline.audience} · 场景：{outline.scenario} · 共 {outlinePageCount(outline)} 页
            </div>
          </div>}
        </header>
        {notice ? (
          <div className="ppt-outline-notice" role="status">
            {notice}
          </div>
        ) : null}

        <div className="ppt-outline-body">
          <div className="ppt-pages ppt-pages-flat" ref={pagesRef}>
            {flatPages.map(({ chId, page: pg }, index) => {
              const pageKey = `${chId}:${pg.id}`;
              const isEditing = pageEdit?.chId === chId && pageEdit.pgId === pg.id;
              const editingVisual = !reviewerMode && visualEditors.has(pg.id);
              const isManual = isEditing && pageEdit?.mode === 'manual' && Boolean(draft);
              const isAi = isEditing && pageEdit?.mode === 'ai';
              const collapsed = !isEditing && !editingVisual && (pageFoldOverrides.get(pg.id) ?? titlesOnly);
              const canInsertAfter = pg.kind !== 'back';
              const canApplyAi = Boolean(titleAiInstruction.trim() || coreAiInstruction.trim());
              return (
                <div key={pg.id} className="ppt-page-slot">
                  <div
                    data-outline-page={pg.id}
                    data-drop-edge={dropPageKey === pageKey && dragIndex !== -1 ? (index > dragIndex ? 'after' : 'before') : undefined}
                    className={`ppt-page-card ${draggingPageKey === pageKey ? 'is-dragging' : ''} ${dropPageKey === pageKey ? 'is-drop-target' : ''} ${isEditing ? 'is-editing' : ''} ${collapsed ? 'is-collapsed' : ''}`}
                    onDragOver={(e) => {
                      if (!e.dataTransfer.types.includes(PAGE_DRAG_TYPE) || draggingPageKey === pageKey) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      setDropPageKey(pageKey);
                    }}
                    onDragLeave={(e) => {
                      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
                      setDropPageKey((key) => (key === pageKey ? null : key));
                    }}
                    onDrop={(e) => handlePageDrop(pg.id, e)}
                    onPaste={isManual ? handleDraftPaste : undefined}
                  >
                    <div className="ppt-page-body">
                      {!collapsed && pg.storylinePoint ? (
                        <div className="ppt-page-storyline-point" tabIndex={0} aria-label={`对应故事线：${pg.storylinePoint}`}>
                          <span className="ppt-page-storyline-text">对应故事线：{pg.storylinePoint}</span>
                        </div>
                      ) : null}
                      <div className="ppt-page-title-row">
                        {isEditing && <span className="ppt-page-num">{index + 1}</span>}
                        {isManual && draft ? (
                          <input
                            className="ppt-manual-title-input"
                            autoFocus
                            value={draft.title}
                            placeholder="请输入页面标题"
                            aria-label="页面标题"
                            onChange={(e) => updateDraft({ title: e.target.value })}
                          />
                        ) : isEditing ? (
                          <div className="ppt-page-title-text is-ai-active">{pg.title || '未命名页面'}</div>
                        ) : (
                          <button
                            type="button"
                            className="ppt-page-collapse-btn ppt-page-summary-toggle"
                            aria-label={`${collapsed ? '展开' : '折叠'}第 ${index + 1} 页 · ${pg.title || '未命名页面'}`}
                            title={collapsed ? '展开本页' : '折叠本页'}
                            aria-expanded={!collapsed}
                            disabled={editingVisual}
                            onClick={() => toggleCollapsed(pg.id)}
                          >
                            <span className="ppt-page-num">{index + 1}</span>
                            <span className="ppt-page-title-text">{pg.title || '未命名页面'}</span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          </button>
                        )}
                        {markCompliance && pageBulletsHaveCompliance(pg.bullets) ? (
                          <Tooltip delayDuration={240}>
                            <TooltipTrigger asChild>
                              <span className="ppt-page-risk-indicator" role="img" tabIndex={0} aria-label="含不合规观点">
                                <ComplianceRiskIcon risk={highestRiskInBullets(pg.bullets) ?? 'medium'} />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={5}>含不合规观点</TooltipContent>
                          </Tooltip>
                        ) : null}
                        {pageKindLabel(pg.kind) && (
                          <span className={`ppt-page-kind-badge is-${pg.kind}`}>{pageKindLabel(pg.kind)}</span>
                        )}
                        {!isEditing && <button
                          type="button"
                          className="ppt-drag-handle-wrap ppt-drag-handle-wrap--page ppt-page-reorder"
                          aria-label={`调整第 ${index + 1} 页顺序，使用上下方向键移动`}
                          aria-keyshortcuts="ArrowUp ArrowDown"
                          title="拖动排序，也可用 ↑ ↓ 移动一页"
                          draggable
                          onKeyDown={(e) => {
                            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                            e.preventDefault();
                            movePage(index, e.key === 'ArrowUp' ? index - 1 : index + 1);
                          }}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.setData(PAGE_DRAG_TYPE, JSON.stringify({ chId, pgId: pg.id }));
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggingPageKey(pageKey);
                          }}
                          onDragEnd={() => {
                            setDraggingPageKey(null);
                            setDropPageKey(null);
                          }}
                        >
                          <DragHandle />
                        </button>}
                        {!isEditing && !editingVisual && (
                          <OverflowMenu label={`第 ${index + 1} 页更多操作`} items={[
                            ...(!reviewerMode ? [
                              { key: 'manual', label: '手动编辑', onSelect: () => beginPageEdit(chId, pg, 'manual') },
                              { key: 'ai', label: 'AI 编辑', onSelect: () => beginPageEdit(chId, pg, 'ai') },
                              { key: 'visual', label: pg.visualRequirement?.trim() ? '修改视觉需求' : '添加视觉需求',
                                onSelect: () => openVisualEditor(pg.id) },
                              { type: 'separator' as const, key: 'regenerate-sep' },
                              { key: 'regenerate', label: '重新生成本页', onSelect: () => {
                                const next = regeneratePageFromStoryline(pg);
                                if (next) replacePage(chId, pg.id, next);
                                notify(next ? '已根据故事线重新生成本页' : '本页没有对应的故事线观点');
                                focusPage(pg.id);
                              } },
                            ] : []),
                            ...(!reviewerMode && onRecommendPageLiterature ? [
                              { type: 'separator' as const, key: 'literature-sep' },
                              { key: 'literature', label: '文献推荐', onSelect: () => {
                                focusPageMenu(pg.id);
                                onRecommendPageLiterature([pg.storylinePoint, pg.title, ...pg.bullets].filter(Boolean).join(' ').slice(0, 800));
                              } },
                            ] : []),
                            ...(!reviewerMode ? [{ type: 'separator' as const, key: 'delete-sep' }] : []),
                            { key: 'delete', danger: true, label: '删除页面', disabled: flatPages.length < 2, onSelect: () => removePage(chId, pg.id) },
                          ]} />
                        )}
                      </div>
                      {collapsed ? null : (
                        <>
                          {editingVisual && (
                            <PageVisualRequirementEditor
                              value={pg.visualRequirement || ''}
                              onSave={(visualRequirement) => {
                                updatePage(chId, pg.id, { visualRequirement });
                                closeVisualEditor(pg.id);
                              }}
                              onCancel={() => closeVisualEditor(pg.id)}
                            />
                          )}
                          {isAi ? (
                            <div className="outline-ai-prompt">
                              <textarea
                                className="outline-ai-prompt-input"
                                autoFocus
                                value={titleAiInstruction}
                                placeholder="例如：标题更短，突出早期干预"
                                aria-label="标题修改要求"
                                rows={3}
                                onChange={(event) => setTitleAiInstruction(event.target.value)}
                              />
                            </div>
                          ) : null}
                          {isManual && draft ? (
                            <div className="ppt-manual-form">
                              <div className="ppt-page-field">
                                <div className="ppt-page-field-head">
                                  <span><AlignLeft className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />页面内容</span>
                                  <em className="ppt-manual-hint">角标选择对应的参考文献序号</em>
                                </div>
                                <div className="ppt-manual-rows">
                                  {draft.bullets.map((row, rowIndex) => (
                                    <div key={rowIndex} className="ppt-manual-row">
                                      {!isLongImageOutline && <span className="ppt-manual-item-index" aria-hidden>{rowIndex + 1}</span>}
                                      {brand ? (
                                        <CoreContentField
                                          value={row.text}
                                          label={`核心内容 ${rowIndex + 1}`}
                                          brand={brand}
                                          onChange={(text) =>
                                            updateDraft({
                                              bullets: draft.bullets.map((item, itemIndex) =>
                                                itemIndex === rowIndex ? { ...item, text } : item
                                              ),
                                            })
                                          }
                                          onPick={(expression) =>
                                            setDraft((prev) => (prev ? applyExpressionCitation(prev, rowIndex, expression) : prev))
                                          }
                                        />
                                      ) : (
                                      <textarea
                                        className="ppt-manual-input"
                                        rows={2}
                                        value={row.text}
                                        placeholder="请输入核心内容"
                                        aria-label={`核心内容 ${rowIndex + 1}`}
                                        onChange={(e) =>
                                          updateDraft({
                                            bullets: draft.bullets.map((item, itemIndex) =>
                                              itemIndex === rowIndex ? { ...item, text: e.target.value } : item
                                            ),
                                          })
                                        }
                                      />
                                      )}
                                      <select
                                        className="ppt-manual-cite-input"
                                        value={row.cites}
                                        aria-label={`核心内容 ${rowIndex + 1} 角标`}
                                        onChange={(e) =>
                                          updateDraft({
                                            bullets: draft.bullets.map((item, itemIndex) =>
                                              itemIndex === rowIndex ? { ...item, cites: e.target.value, quotes: undefined } : item
                                            ),
                                          })
                                        }
                                      >
                                        <option value="">无参考文献</option>
                                        {row.cites && !draft.references.some((_, refIndex) => String(refIndex + 1) === row.cites) ? (
                                          <option value={row.cites}>{row.cites.split(',').join('、')}</option>
                                        ) : null}
                                        {draft.references.map((_, refIndex) => (
                                          <option key={refIndex} value={String(refIndex + 1)}>
                                            {refIndex + 1}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        data-action="danger" data-icon-only
                                        type="button"
                                        className="ppt-manual-remove-btn"
                                        aria-label={`删除核心内容 ${rowIndex + 1}`}
                                        onClick={() =>
                                          updateDraft({ bullets: draft.bullets.filter((_, itemIndex) => itemIndex !== rowIndex) })
                                        }
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    data-action="quiet"
                                    type="button"
                                    className="ppt-manual-add-btn"
                                    onClick={() => updateDraft({ bullets: [...draft.bullets, { text: '', cites: '' }] })}
                                  >
                                    + 添加核心内容
                                  </button>
                                </div>
                              </div>
                              <ManualImageGrid
                                images={draft.referencedImages}
                                referenceCount={draft.references.length}
                                onChange={(referencedImages) => updateDraft({ referencedImages })}
                                onAdd={appendDraftImage}
                              />
                              <div className="ppt-page-field">
                                <div className="ppt-page-field-head">
                                  <span><BookOpen className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />参考文献</span>
                                  <em className="ppt-manual-hint">删除文献后角标自动重排，无需重新循证</em>
                                </div>
                                <div className="ppt-manual-rows">
                                  {draft.references.map((ref, refIndex) => (
                                    <div key={refIndex} className="ppt-manual-row">
                                      <span className="ppt-manual-ref-num">[{refIndex + 1}]</span>
                                      <input
                                        className="ppt-manual-input"
                                        value={ref}
                                        placeholder="请输入参考文献"
                                        aria-label={`参考文献 ${refIndex + 1}`}
                                        onChange={(e) =>
                                          updateDraft({
                                            bullets: draft.bullets.map((row) => {
                                              const nums = parseCites(row.cites, draft.references.length);
                                              if (!nums.includes(refIndex + 1)) return row;
                                              return { ...row, quotes: nums.map((num, i) => num === refIndex + 1 ? '' : row.quotes?.[i] || '') };
                                            }),
                                            references: draft.references.map((item, itemIndex) =>
                                              itemIndex === refIndex ? e.target.value : item
                                            ),
                                          })
                                        }
                                      />
                                      <button
                                        data-action="danger" data-icon-only
                                        type="button"
                                        className="ppt-manual-remove-btn"
                                        aria-label={`删除参考文献 ${refIndex + 1}`}
                                        onClick={() => removeDraftReference(refIndex)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    data-action="quiet"
                                    type="button"
                                    className="ppt-manual-add-btn"
                                    onClick={() => updateDraft({ references: [...draft.references, ''] })}
                                  >
                                    + 添加参考文献
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <OutlineStaticList
                                label="页面内容"
                                icon={<AlignLeft className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />}
                                items={pg.bullets}
                                empty="暂无核心内容"
                                itemCites={pg.bulletCites}
                                itemQuotes={pg.bulletQuotes}
                                references={pg.references}
                                itemEvidence={
                                  pg.kind === 'content'
                                    ? (pg.bullets || []).map((_, index) => resolveBulletEvidence(pg, index))
                                    : undefined
                                }
                                numbered={false}
                                markCompliance={markCompliance}
                                activeComplianceId={complianceOpen?.pageId === pg.id ? complianceOpen.issue.id : null}
                                onOpenCompliance={(issue, anchor) => openPageCompliance(pg.id, issue, anchor)}
                              />
                              {isAi ? (
                                <div className="outline-ai-prompt">
                                  <textarea
                                    className="outline-ai-prompt-input"
                                    value={coreAiInstruction}
                                    placeholder="例如：把第三条改成强调随访依从性"
                                    aria-label="页面内容修改要求"
                                    rows={3}
                                    onChange={(event) => setCoreAiInstruction(event.target.value)}
                                  />
                                  <div className="outline-ai-shared-actions">
                                    {aiUndoButton(chId, pg)}
                                    <button
                                      data-action="secondary"
                                      type="button"
                                      className="btn primary"
                                      disabled={!canApplyAi}
                                      onClick={() => applyPageAi(pg)}
                                    >
                                      按此修改
                                    </button>
                                  </div>
                                </div>
                              ) : null}
                              {(!isAi || isLongImageOutline) && (
                                <div className="ppt-page-sources">
                                  <OutlineReferencedImages
                                    icon={<Image className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />}
                                    images={pg.referencedImages}
                                    references={pg.references}
                                  />
                                  <OutlineStaticList
                                    label="参考文献"
                                    icon={<BookOpen className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />}
                                    items={pg.references}
                                    empty="暂无参考文献"
                                    numbered
                                  />
                                </div>
                              )}
                            </>
                          )}
                          {!editingVisual && pg.visualRequirement?.trim() && (
                            <div className="ppt-visual-brief-summary">
                              <span><Palette className="ppt-page-field-icon" size={14} strokeWidth={1.85} aria-hidden />视觉需求</span>
                              <p data-i18n-skip>{pg.visualRequirement}</p>
                            </div>
                          )}
                          {isEditing ? (
                            <div className="ppt-page-edit-actions">
                              {isAi && <span className="ppt-manual-hint">
                                AI编辑：在标题和页面内容下方填写修改要求，两个输入框共用「按此修改」
                              </span>}
                              <div className="ppt-page-edit-actions-end">
                                <button
                                  data-action="primary"
                                  type="button"
                                  className="btn primary ppt-page-confirm-btn"
                                  onClick={() => (isManual ? commitManualEdit(pg) : stopPageEdit(false))}
                                >
                                  完成
                                </button>
                                <button
                                  data-action="quiet"
                                  type="button"
                                  className="btn soft ppt-page-confirm-btn"
                                  onClick={() => stopPageEdit(true)}
                                >
                                  取消
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                    {markCompliance && complianceOpen?.pageId === pg.id && !collapsed ? (
                      <ComplianceNoteCard
                        ref={complianceCardRef}
                        quote={complianceOpen.quote}
                        issue={complianceOpen.issue}
                        style={{ top: complianceCardPos.top, left: complianceCardPos.left }}
                        onClose={() => setComplianceOpen(null)}
                      />
                    ) : null}
                  </div>
                  {canInsertAfter && !reviewerMode ? (
                    <div className="ppt-page-insert">
                      <button
                        data-action="quiet" data-icon-only
                        type="button"
                        className="ppt-page-insert-btn"
                        title="在此处新增页面"
                        aria-label={`在第 ${index + 1} 页后新增页面`}
                        onClick={() => insertPageAfter(chId, pg.id)}
                      >
                        +
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {!reviewerMode && (
          <section className="ppt-template-section">
            <div className="ppt-template-section-head">
              <div>
                <h4 className="ppt-template-heading">{templateHeading}</h4>
              </div>
              <button data-action="secondary" type="button" className="btn soft ppt-more-template-btn" onClick={() => setMoreOpen(true)}>
                选择更多模板
              </button>
            </div>
            <div className="ppt-template-grid">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`ppt-template-card ${selectedTemplateId === tpl.id ? 'selected' : ''}`}
                  onClick={() => onSelectTemplate(tpl.id)}
                >
                  <PptTemplateCardContent template={tpl} showDetails={isLongImageOutline} />
                </button>
              ))}
            </div>
            <PptTemplatePickerModal
              open={moreOpen}
              templates={moreTemplates}
              showTemplateDetails={isLongImageOutline}
              selectedId={selectedTemplateId}
              onClose={() => setMoreOpen(false)}
              onConfirm={(id) => {
                onSelectTemplate(id);
                setMoreOpen(false);
              }}
            />
          </section>
        )}

        {reviewerMode ? (
          <footer className="ppt-outline-foot">
            <button
              data-action="primary"
              type="button"
              className="btn ppt-generate-btn primary"
              onClick={() => onSaveOutlineReview?.()}
            >
              保存大纲修改
            </button>
          </footer>
        ) : showGenerateFooter ? (
          <PptOutlineGenerateFooter
            isGenerating={isGenerating}
            selectedTemplateId={selectedTemplateId}
            templates={templates}
            onGenerateDesigns={onGenerateDesigns}
          />
        ) : null}
      </div>
    </div>
  );
}
