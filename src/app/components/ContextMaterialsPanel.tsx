import { useRef, useState, type ReactNode } from 'react';
import type { LibraryItem } from '@/types/library';
import {
  filterMaterialsByGroup,
  type MaterialGroupId,
  isMaterialExpired,
  isMaterialExpiringSoon,
  materialFormatLabel,
  materialSourceLabel,
} from '@/lib/libraryUtils';
import {
  BookMarked,
  ChevronDown,
  ChevronRight,
  GripVertical,
  LoaderCircle,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { UNCATEGORIZED_CATEGORY } from '@/lib/composerIntake';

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

function toneClasses(item: LibraryItem) {
  if (isMaterialExpired(item)) return 'from-[#9aa7b5] to-[#7d8a97]';
  if (item.cms) return 'from-[#8AD329] to-[#6FBD1F]';
  return 'from-[#54B9F9] to-[#3BA6E8]';
}

function MaterialSourceRow({
  item,
  cited,
  dragging,
  onPreview,
  onRemove,
  onDragItemStart,
  onDragItemEnd,
}: {
  item: LibraryItem;
  cited?: boolean;
  dragging?: boolean;
  onPreview: (item: LibraryItem) => void;
  onRemove: (item: LibraryItem) => void;
  onDragItemStart?: (item: LibraryItem) => void;
  onDragItemEnd?: () => void;
}) {
  const expired = isMaterialExpired(item);
  const expiring = isMaterialExpiringSoon(item);
  const draggable = Boolean(onDragItemStart);

  return (
    <div
      className={cn(
        'context-material-row group flex w-full items-start gap-1 rounded-xl border border-transparent p-1.5 transition',
        expired
          ? 'opacity-55 grayscale-[.35]'
          : 'hover:border-border/60 hover:bg-background/80 hover:shadow-soft',
        draggable && 'is-draggable',
        dragging && 'is-dragging'
      )}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-start gap-2 text-left"
        draggable={draggable}
        onDragStart={(event) => {
          if (!onDragItemStart) return;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', `material:${item.id}`);
          onDragItemStart(item);
        }}
        onDragEnd={() => onDragItemEnd?.()}
        onClick={() => onPreview(item)}
        title={
          draggable
            ? '拖动到其他分类'
            : expired
              ? '该文件已过期，生成内容时将不会参考'
              : '点击查看详情'
        }
      >
      {draggable && (
        <span className="context-material-grip" aria-hidden>
          <GripVertical className="h-3.5 w-3.5" strokeWidth={2.4} />
        </span>
      )}
      <span
        className={cn(
          'grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br shadow-[0_3px_8px_-2px_rgba(59, 150, 210,0.4)] ring-1 ring-white/40',
          toneClasses(item)
        )}
      >
        <BookMarked className="h-3.5 w-3.5 text-white" strokeWidth={2.4} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground">{item.title}</div>
          {cited && <span className="context-literature-cited-tag">已引用</span>}
        </div>
        <div className="mt-0.5 text-[10px] leading-[1.45] text-muted-foreground">
          {[
            materialFormatLabel(item),
            materialSourceLabel(item),
            item.cms && item.validUntil && !expired ? `有效期至 ${item.validUntil}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          {expiring && <span className="text-destructive"> · 即将过期</span>}
          {expired && <span className="text-destructive"> · 已过期</span>}
        </div>
      </div>
      <ChevronRight className="mt-1 h-3 w-3 text-muted-foreground opacity-0 transition group-hover:opacity-60" />
      </button>
      <button
        type="button"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
        onClick={() => onRemove(item)}
        title={`移除引用：${item.title}`}
        aria-label={`移除引用：${item.title}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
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
        <em>{items.length}</em>
      </div>
      <div className="context-uploading-items">
        {items.map((item) => (
          <div key={item.id} className="context-uploading-item">
            <span className="context-uploading-icon" aria-hidden>
              <UploadCloud className="h-3.5 w-3.5" strokeWidth={2.25} />
            </span>
            <div className="context-uploading-copy">
              <strong title={item.fileName || item.title}>{item.fileName || item.title}</strong>
              <span>
                <LoaderCircle className="h-3 w-3 animate-spin" strokeWidth={2.3} />
                正在上传
              </span>
              <i aria-hidden>
                <b />
              </i>
            </div>
            <button
              type="button"
              className="context-uploading-delete"
              onClick={() => onDelete?.(item)}
              title={`删除上传：${item.fileName || item.title}`}
              aria-label={`删除上传：${item.fileName || item.title}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function AssetSection({
  title,
  badge,
  items,
  addable,
  onOpenPicker,
  onPreview,
  onRemove,
  category,
  collapsible = false,
  extraActions,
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
  badge?: number;
  items: LibraryItem[];
  addable?: boolean;
  onOpenPicker?: (cat: string) => void;
  onPreview: (item: LibraryItem) => void;
  onRemove: (item: LibraryItem) => void;
  category?: string;
  collapsible?: boolean;
  extraActions?: ReactNode;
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
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      className={cn('context-material-section glass-card-subtle rounded-2xl p-2.5', dropActive && 'is-drop-target')}
      onDragOver={(event) => {
        if (!category || !onDragItemOver) return;
        if (!Array.from(event.dataTransfer.types).includes('text/plain')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        onDragItemOver(category);
        if (!expanded) setExpanded(true);
      }}
      onDrop={(event) => {
        if (!category || !onDropItem) return;
        event.preventDefault();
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
          {badge !== undefined && badge > 0 && (
            <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-gradient-to-br from-[#54B9F9] to-[#8AD329] px-1 text-[10px] font-bold text-white shadow-[0_2px_6px_-1px_rgba(59,150,210,0.5)]">
              {badge}
            </span>
          )}
        </button>
        {addable && category && onOpenPicker && (
          <button
            type="button"
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium text-primary transition hover:bg-primary/10"
            style={{ fontSize: 'inherit', lineHeight: 'inherit' }}
            onClick={() => onOpenPicker(category)}
          >
            <Plus className="h-3 w-3" strokeWidth={2.4} />
            添加
          </button>
        )}
        {extraActions}
      </div>
      {hint}
      {expanded && <div className="space-y-1">
        {items.length > 0 ? (
          items.map((item) => (
            <MaterialSourceRow
              key={item.id}
              item={item}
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
): { sections: MaterialSectionDef[]; hint: string } | null {
  if (variant !== 'promo' && variant !== 'default') return null;
  if (stage === 'storyline') {
    return { sections: STORYLINE_STAGE_SECTIONS, hint: '故事线生成参考：品牌策略、参考知识、参考文献' };
  }
  if (stage === 'outline') {
    return { sections: OUTLINE_STAGE_SECTIONS, hint: '页面脚本生成参考：参考知识、参考文献；循证引用仅来自参考文献' };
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
  const draggingRef = useRef<LibraryItem | null>(null);
  const [draggingItem, setDraggingItem] = useState<LibraryItem | null>(null);
  const [dropCategory, setDropCategory] = useState<string | null>(null);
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
    <div className="space-y-2">
      {staged ? <p className="context-stage-hint">{staged.hint}</p> : null}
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
      {sections.map((section) => {
        const items = sectionItems(section, referencedMaterials);
        const isUncategorized = section.category === UNCATEGORIZED_CATEGORY;
        const isLiterature = section.category === '参考文献' || section.groupId === 'literature';
        return (
          <AssetSection
            key={section.title}
            title={section.title}
            badge={items.length}
            items={items}
            category={section.category}
            emptyText={isUncategorized ? '暂无未分类文件' : undefined}
            citedItemIds={citedItemIds}
            onOpenPicker={onOpenPicker}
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
              isLiterature && items.length > LITERATURE_CONTEXT_HINT_THRESHOLD ? (
                <p className="context-literature-limit-hint">{LITERATURE_CONTEXT_HINT}</p>
              ) : undefined
            }
          />
        );
      })}
    </div>
  );
}
