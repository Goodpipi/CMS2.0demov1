import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { LibraryItem } from '@/types/library';
import {
  filterMaterialsByGroup,
  type MaterialGroupId,
  isMaterialExpired,
  isMaterialExpiringSoon,
  materialFormatLabel,
} from '@/lib/libraryUtils';
import {
  ChevronDown,
  GripVertical,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { UNCATEGORIZED_CATEGORY } from '@/lib/composerIntake';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { MaterialFormatIcon } from './MaterialFormatIcon';
import '@/styles/workbench-actions.css';

interface ContextMaterialsPanelProps {
  library: LibraryItem[];
  uploadingItems?: LibraryItem[];
  variant?: 'default' | 'case' | 'poster' | 'evidence' | 'insight' | 'promo' | 'video';
  /** 当前所处环节，决定展示哪些参考分类 */
  stage?: MaterialStage;
  /** 首页文本框进入、尚未确认场景时，只展示「暂无分类」 */
  unclassified?: boolean;
  citedItemIds?: number[];
  onOpenPicker: (cat: string) => void;
  onPreview: (item: LibraryItem) => void;
  onRemove: (item: LibraryItem) => void;
  onRecategorize?: (item: LibraryItem, category: string, label?: string) => void;
  onCancelUpload?: (item: LibraryItem) => void;
}

function MaterialSourceRow({
  item,
  onMoveByKeyboard,
  keyboardHintId,
  cited,
  dragging,
  onPreview,
  onRemove,
  onDragItemStart,
  onDragItemEnd,
}: {
  item: LibraryItem;
  onMoveByKeyboard?: (item: LibraryItem, offset: number) => void;
  keyboardHintId?: string;
  cited?: boolean;
  dragging?: boolean;
  onPreview: (item: LibraryItem) => void;
  onRemove: (item: LibraryItem) => void;
  onDragItemStart?: (item: LibraryItem) => void;
  onDragItemEnd?: () => void;
}) {
  const expired = isMaterialExpired(item);
  const expiring = isMaterialExpiringSoon(item);
  const expiryId = useId();
  const showExpiry = expired || expiring;
  const draggable = Boolean(onDragItemStart);
  const format = materialFormatLabel(item);
  const title = expired ? item.title.replace(/\s*[（(]已过期[）)]\s*$/, '') || item.title : item.title;

  return (
    <div
      className={cn(
        'context-material-row reference-material-row group w-full rounded-xl border border-transparent p-1.5 transition',
        'hover:bg-background/80',
        expired && 'is-expired',
        draggable && 'is-draggable',
        dragging && 'is-dragging'
      )}
    >
      {showExpiry && (
        <Tooltip delayDuration={150} disableHoverableContent>
          <TooltipTrigger asChild>
            <span id={expiryId} tabIndex={0} className={cn('material-expiry', expired ? 'expired' : 'expiring')}>
              {expired ? '已过期' : '即将过期'}
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={6} collisionPadding={8}>过期素材不参与生成</TooltipContent>
        </Tooltip>
      )}
      <button
        type="button"
        className="material-preview-button"
        data-material-id={item.id}
        draggable={draggable}
        onDragStart={(event) => {
          if (!onDragItemStart) return;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('application/x-cms-material', String(item.id));
          event.dataTransfer.setData('text/plain', `material:${item.id}`);
          onDragItemStart(item);
        }}
        onDragEnd={() => onDragItemEnd?.()}
        onKeyDown={(event) => {
          if (!onMoveByKeyboard || !event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          onMoveByKeyboard(item, event.key === 'ArrowUp' ? -1 : 1);
        }}
        onClick={() => onPreview(item)}
        aria-describedby={[showExpiry && expiryId, keyboardHintId].filter(Boolean).join(' ') || undefined}
        aria-keyshortcuts={keyboardHintId ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
        title={item.title}
      >
        {draggable && (
          <span className="context-material-grip" aria-hidden>
            <GripVertical className="h-3.5 w-3.5" strokeWidth={2.4} />
          </span>
        )}
        {/* Demo data: files without a recognised type are all shown as PPT. */}
        <MaterialFormatIcon format={format === '文件' ? 'PPT' : format} />
        <span className="material-row-title material-line-clip">
          <span className="material-line-content">{title}</span>
        </span>
      </button>
      {cited && (
        <div className="material-row-tags material-line-clip">
          <div className="material-line-content">
            <span className="context-literature-cited-tag">已引用</span>
          </div>
        </div>
      )}
      <button
        type="button"
        data-action="danger" data-icon-only
        className="material-remove"
        title={`移除引用：${title}`}
        aria-label={`移除引用：${title}`}
        onClick={() => onRemove(item)}
      >
        <Trash2 size={12} aria-hidden />
      </button>
    </div>
  );
}

const LITERATURE_CONTEXT_HINT_THRESHOLD = 10;
const LITERATURE_CONTEXT_HINT = '由于模型上下文限制，系统会优先筛选关联度最高的文献';

function UploadingMaterialsList({
  items,
  onDelete,
}: {
  items: LibraryItem[];
  onDelete?: (item: LibraryItem) => void;
}) {
  if (!items.length) return null;

  return (
    <section className="context-uploading-list" aria-label="正在上传列表" aria-live="polite">
      <div className="context-uploading-head">
        <span>正在上传</span>
      </div>
      <div className="context-uploading-items">
        {items.map((item) => (
          <div key={item.id} className="context-uploading-item">
            <span className="context-uploading-icon" aria-hidden>
              <UploadCloud className="h-3.5 w-3.5" strokeWidth={2.25} />
            </span>
            <div className="context-uploading-copy">
              <strong className="material-line-clip" title={item.fileName || item.title}>
                <span className="material-line-content">{item.fileName || item.title}</span>
              </strong>
              <span className="sr-only">正在上传</span>
              <i aria-hidden>
                <b />
              </i>
            </div>
            <button
              data-action="danger" data-icon-only
              type="button"
              className="context-uploading-delete"
              onClick={() => onDelete?.(item)}
              title={`取消上传：${item.fileName || item.title}`}
              aria-label={`取消上传：${item.fileName || item.title}`}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function AssetSection({
  title,
  onMoveByKeyboard,
  keyboardHintId,
  items,
  onPreview,
  onRemove,
  category,
  collapsible = false,
  emptyText,
  hint,
  citedItemIds,
  draggingId,
  dropActive,
  onDragItemStart,
  onDragItemEnd,
  onDragItemOver,
  onDropItem,
}: {
  title: string;
  onMoveByKeyboard?: (item: LibraryItem, offset: number) => void;
  keyboardHintId?: string;
  items: LibraryItem[];
  onPreview: (item: LibraryItem) => void;
  onRemove: (item: LibraryItem) => void;
  category?: string;
  collapsible?: boolean;
  emptyText?: string;
  hint?: ReactNode;
  citedItemIds?: number[];
  draggingId?: number | null;
  dropActive?: boolean;
  onDragItemStart?: (item: LibraryItem) => void;
  onDragItemEnd?: () => void;
  onDragItemOver?: (category: string) => void;
  onDropItem?: (category: string) => void;
}) {
  const [expanded, setExpanded] = useState(() => category !== UNCATEGORIZED_CATEGORY || items.length > 0);

  return (
    <div
      className={cn('context-material-section', dropActive && 'is-drop-target')}
      data-category={category}
      onDragOver={(event) => {
        if (!category || !onDragItemOver) return;
        if (!event.dataTransfer.types.includes('application/x-cms-material')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        onDragItemOver(category);
        if (!expanded) setExpanded(true);
      }}
      onDrop={(event) => {
        if (!category || !onDropItem || !event.dataTransfer.types.includes('application/x-cms-material')) return;
        event.preventDefault();
        setExpanded(true);
        onDropItem(category);
      }}
    >
      <div className="mb-1.5 flex items-center justify-between px-1 text-[12px] leading-[1.25]">
        <button
          type="button"
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1.5 rounded-lg py-0.5 text-left font-semibold text-foreground',
            collapsible && 'transition hover:text-primary'
          )}
          aria-expanded={expanded}
          onClick={() => collapsible && setExpanded((value) => !value)}
        >
          {collapsible && (
            <ChevronDown
              className={cn('h-3.5 w-3.5 shrink-0 transition-transform', !expanded && '-rotate-90')}
              strokeWidth={2.4}
            />
          )}
          <span className="truncate">{title}</span>
        </button>
      </div>
      {hint}
      {expanded && <div className="space-y-1">
        {items.length > 0 ? (
          items.map((item) => (
            <MaterialSourceRow
              key={item.id}
              item={item}
              onMoveByKeyboard={onMoveByKeyboard}
              keyboardHintId={keyboardHintId}
              cited={citedItemIds?.includes(item.id)}
              dragging={draggingId === item.id}
              onPreview={onPreview}
              onRemove={onRemove}
              onDragItemStart={onDragItemStart}
              onDragItemEnd={onDragItemEnd}
            />
          ))
        ) : (
          <div className="rounded-lg border border-dashed border-border/80 bg-white/70 px-2 py-3 text-center text-[11px] text-muted-foreground">
            {emptyText || '暂无引用素材'}
          </div>
        )}
      </div>}
    </div>
  );
}

interface MaterialSectionDef {
  title: string;
  groupId?: MaterialGroupId;
  cats?: string[];
  category: string;
}

const SECTIONS: MaterialSectionDef[] = [
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '品牌策略', groupId: 'strategy', category: '品牌策略' },
  { title: '任务提案', groupId: 'brief', category: 'Brief' },
];

const PROMO_SECTIONS: MaterialSectionDef[] = [
  { title: '品牌策略', groupId: 'strategy', category: '品牌策略' },
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '参考文献', groupId: 'literature', category: '参考文献' },
];

const CASE_SECTIONS: MaterialSectionDef[] = [
  { title: '病例素材', cats: ['病例素材'], category: '病例素材' },
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '点评示例', cats: ['点评示例'], category: '点评示例' },
];

const POSTER_SECTIONS: MaterialSectionDef[] = [
  { title: '视觉参考', cats: ['视觉参考'], category: '视觉参考' },
];

const VIDEO_SECTIONS: MaterialSectionDef[] = [
  { title: '参考文献', cats: ['参考文献'], category: '参考文献' },
  { title: '品牌元素', cats: ['品牌元素'], category: '品牌元素' },
  { title: '品牌策略', groupId: 'strategy', category: '品牌策略' },
  { title: '参考素材', cats: ['参考素材'], category: '参考素材' },
];

const EVIDENCE_SECTIONS: MaterialSectionDef[] = [
  { title: '目标解读材料', cats: ['目标解读材料'], category: '目标解读材料' },
  { title: '其他参考知识', groupId: 'knowledge', cats: ['其他参考知识'], category: '其他参考知识' },
];

const INSIGHT_SECTIONS: MaterialSectionDef[] = [
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '品牌策略', groupId: 'strategy', category: '品牌策略' },
];

const UNCATEGORIZED_SECTION: MaterialSectionDef = {
  title: UNCATEGORIZED_CATEGORY,
  cats: [UNCATEGORIZED_CATEGORY],
  category: UNCATEGORIZED_CATEGORY,
};

function sectionsForVariant(variant: ContextMaterialsPanelProps['variant']): MaterialSectionDef[] {
  if (variant === 'case') return CASE_SECTIONS;
  if (variant === 'poster') return POSTER_SECTIONS;
  if (variant === 'video') return VIDEO_SECTIONS;
  if (variant === 'evidence') return EVIDENCE_SECTIONS;
  if (variant === 'insight') return INSIGHT_SECTIONS;
  if (variant === 'promo') return PROMO_SECTIONS;
  return SECTIONS;
}

export type MaterialStage = 'storyline' | 'outline' | null;

const STORYLINE_STAGE_SECTIONS: MaterialSectionDef[] = [
  { title: '品牌策略', groupId: 'strategy', category: '品牌策略' },
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '参考文献', groupId: 'literature', category: '参考文献' },
];

const OUTLINE_STAGE_SECTIONS: MaterialSectionDef[] = [
  { title: '参考知识', groupId: 'knowledge', category: '参考知识' },
  { title: '参考文献', groupId: 'literature', category: '参考文献' },
];

/** 医学与推广等通用流程中，故事线与页面脚本环节各自只展示生成时参考的分类 */
function sectionsForStage(
  variant: ContextMaterialsPanelProps['variant'],
  stage: MaterialStage | undefined
): { sections: MaterialSectionDef[]; hint?: string } | null {
  if (variant !== 'promo' && variant !== 'default') return null;
  if (stage === 'storyline') {
    return { sections: STORYLINE_STAGE_SECTIONS, hint: '本步使用已分类且有效的素材。' };
  }
  if (stage === 'outline') {
    return { sections: OUTLINE_STAGE_SECTIONS };
  }
  return null;
}

function unifiedAddCategory(variant: ContextMaterialsPanelProps['variant'], unclassified?: boolean): string {
  if (unclassified) return '暂无分类';
  if (variant === 'poster') return '视觉参考';
  if (variant === 'video') return '参考素材';
  if (variant === 'evidence') return '目标解读材料';
  return '参考知识';
}

function sectionItems(section: MaterialSectionDef, referencedMaterials: LibraryItem[]): LibraryItem[] {
  const byGroup = section.groupId ? filterMaterialsByGroup(referencedMaterials, section.groupId) : [];
  const byCats = section.cats
    ? referencedMaterials.filter((item) => section.cats?.includes(item.cat))
    : [];
  if (section.groupId && section.cats) {
    const seen = new Set<number>();
    return [...byGroup, ...byCats].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }
  return section.groupId ? byGroup : byCats;
}

export function taskMaterialVariant(source?: string | null): ContextMaterialsPanelProps['variant'] {
  switch (source) {
    case 'case':
    case 'evidence':
    case 'insight':
    case 'promo': return source;
    case 'poster':
    case 'poster-plan-b':
    case 'poster-plan-c': return 'poster';
    default: return 'default';
  }
}

export function taskCategoryMaterials(library: LibraryItem[], source?: string | null): LibraryItem[] {
  const items = sectionsForVariant(taskMaterialVariant(source)).flatMap((section) => sectionItems(section, library));
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

export function ContextMaterialsPanel({
  library,
  uploadingItems = [],
  variant = 'default',
  stage,
  unclassified = false,
  citedItemIds,
  onOpenPicker,
  onPreview,
  onRemove,
  onRecategorize,
  onCancelUpload,
}: ContextMaterialsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const keyboardHintId = useId();
  const draggingRef = useRef<LibraryItem | null>(null);
  const [draggingItem, setDraggingItem] = useState<LibraryItem | null>(null);
  const [dropCategory, setDropCategory] = useState<string | null>(null);
  const [calendarDay, setCalendarDay] = useState(() => new Date().toDateString());
  // Refresh date-based badges even when the workbench stays open overnight.
  useEffect(() => {
    const refreshDay = () => setCalendarDay(new Date().toDateString());
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(refreshDay, midnight.getTime() - Date.now());
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [calendarDay]);
  const uploadingIds = new Set(uploadingItems.map((item) => item.id));
  const referencedMaterials = library.filter(
    (item) => (item.referenced ?? item.def) && !uploadingIds.has(item.id)
  );
  const staged = unclassified ? null : sectionsForStage(variant, stage);
  const sections = [
    ...(variant === 'promo' && !unclassified ? [UNCATEGORIZED_SECTION] : []),
    ...(unclassified
      ? [{ title: '暂无分类', cats: ['暂无分类'], category: '暂无分类' }]
      : staged?.sections ?? sectionsForVariant(variant)),
  ];

  return (
    <div ref={panelRef} className="reference-materials space-y-2">
      {onRecategorize && sections.length > 1 && (
        <span id={keyboardHintId} className="sr-only">按 Alt 加上、下方向键将素材移入相邻分类。</span>
      )}
      {staged?.hint && <p className="context-stage-hint">{staged.hint}</p>}
      <button
        type="button"
        className="context-materials-unified-add"
        onClick={() => onOpenPicker(unifiedAddCategory(variant, unclassified))}
        aria-label="添加材料"
      >
        <span className="context-materials-unified-add-icon">
          <Plus className="h-4 w-4" strokeWidth={2.4} />
        </span>
        <span>添加材料</span>
      </button>
      <UploadingMaterialsList items={uploadingItems} onDelete={onCancelUpload} />
      {sections.map((section, index) => {
        const items = sectionItems(section, referencedMaterials);
        const isUncategorized = section.category === UNCATEGORIZED_CATEGORY;
        const isLiterature = section.category === '参考文献' || section.groupId === 'literature';
        return (
          <AssetSection
            key={isUncategorized && items.length === 0 ? `${section.title}-empty` : section.title}
            keyboardHintId={onRecategorize && sections.length > 1 ? keyboardHintId : undefined}
            onMoveByKeyboard={onRecategorize && sections.length > 1 ? (item, offset) => {
              const target = sections[index + offset];
              if (!target) return;
              onRecategorize(item, target.category, target.title);
              requestAnimationFrame(() => {
                const group = panelRef.current?.querySelector(`[data-category="${CSS.escape(target.category)}"]`);
                const button = group?.querySelector<HTMLButtonElement>(`[data-material-id="${item.id}"]`)
                  ?? group?.querySelector<HTMLButtonElement>('button[aria-expanded]');
                button?.focus();
              });
            } : undefined}
            title={section.title}
            items={items}
            category={section.category}
            emptyText={isUncategorized ? '暂无未分类文件' : undefined}
            citedItemIds={citedItemIds}
            onPreview={onPreview}
            onRemove={onRemove}
            draggingId={draggingItem?.id ?? null}
            dropActive={Boolean(
              draggingItem &&
                dropCategory === section.category &&
                sectionItems(section, [draggingItem]).length === 0
            )}
            onDragItemStart={
              onRecategorize
                ? (item) => {
                    draggingRef.current = item;
                    window.requestAnimationFrame(() => {
                      if (draggingRef.current?.id === item.id) setDraggingItem(item);
                    });
                  }
                : undefined
            }
            onDragItemEnd={() => {
              draggingRef.current = null;
              setDraggingItem(null);
              setDropCategory(null);
            }}
            onDragItemOver={
              onRecategorize
                ? (category) => {
                    const item = draggingRef.current;
                    if (!item || sectionItems(section, [item]).length > 0) return;
                    setDropCategory((current) => (current === category ? current : category));
                  }
                : undefined
            }
            onDropItem={
              onRecategorize
                ? (category) => {
                    const item = draggingRef.current;
                    draggingRef.current = null;
                    setDraggingItem(null);
                    setDropCategory(null);
                    if (!item || sectionItems(section, [item]).length > 0) return;
                    onRecategorize(item, category, section.title);
                  }
                : undefined
            }
            collapsible
            hint={
              isUncategorized && items.length > 0 ? (
                <p className="context-literature-limit-hint">未分类素材不参与生成</p>
              ) : isLiterature && items.length > LITERATURE_CONTEXT_HINT_THRESHOLD ? (
                <p className="context-literature-limit-hint">{LITERATURE_CONTEXT_HINT}</p>
              ) : undefined
            }
          />
        );
      })}
    </div>
  );
}
