import type { LibraryItem } from '@/types/library';
import {
  formatMaterialAddedTime,
  isMaterialExpired,
  isMaterialExpiringSoon,
  materialFormatLabel,
  materialSourceLabel,
} from '@/lib/libraryUtils';
import { Check, FileText, Trash2 } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';

function toneGradient(item: LibraryItem) {
  if (isMaterialExpired(item)) return 'from-(--nt-9) to-(--nt-11)';
  if (item.cms) return 'from-(--sg-8) to-(--sg-9)';
  return 'from-(--vi-9) to-(--vi-10)';
}

interface LibraryMaterialCardProps {
  item: LibraryItem;
  selected: boolean;
  onToggleSelect: () => void;
  onPreview: () => void;
  onDelete: () => void;
}

export function LibraryMaterialCard({
  item,
  selected,
  onToggleSelect,
  onPreview,
  onDelete,
}: LibraryMaterialCardProps) {
  const expired = isMaterialExpired(item);
  const expiring = isMaterialExpiringSoon(item);
  const fileName = item.fileName?.trim() || item.title;

  return (
    <article
      className={cn(
        'group relative overflow-hidden rounded-2xl glass-card glass-hover p-3.5 transition',
        expired ? 'opacity-80' : 'hover:-translate-y-0.5 hover:shadow-glow',
        selected
          ? 'border-(color:--vi-9) ring-2 ring-(color:--vi-9)/30'
          : 'border-border/60 hover:border-primary/40'
      )}
      onClick={onPreview}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPreview();
        }
      }}
      role="button"
      tabIndex={0}
    >
      {selected && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-(--vi-9)/8 to-(--sg-8)/8" />
      )}

      <button
        type="button"
        className="library-admin-delete opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        data-action="danger"
        data-icon-only
        title="删除知识"
        aria-label={`删除 ${fileName}`}
      >
        <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />
      </button>

      <div className="relative z-10 mb-2.5 flex items-center justify-between pr-8">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
          className={cn(
            'grid h-5 w-5 place-items-center rounded-md border transition',
            selected
              ? 'border-(color:--vi-9) bg-gradient-to-br from-(--vi-13) to-(--vi-13) text-white shadow-[0_3px_8px_-2px_rgb(var(--vi-11-rgb)/0.5)]'
              : 'border-border bg-background hover:border-primary'
          )}
          aria-label={`选择素材 ${fileName}`}
        >
          {selected && <Check className="h-3 w-3" strokeWidth={3.5} />}
        </button>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold',
              item.cms ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'
            )}
          >
            {materialSourceLabel(item)}
          </span>
          {expired ? (
            <span className="rounded-md border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-destructive">
              已过期
            </span>
          ) : null}
          {expiring ? (
            <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700">
              即将过期
            </span>
          ) : null}
        </div>
      </div>

      <div className="relative z-10 flex items-start gap-2.5">
        <span
          className={cn(
            'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br shadow-[0_4px_10px_-2px_rgb(var(--vi-11-rgb)/0.4)] ring-1 ring-white/40',
            toneGradient(item)
          )}
        >
          <FileText className="h-4 w-4 text-white" strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground">{fileName}</h4>
          <dl className="mt-1.5 space-y-0.5 text-[11px] leading-[1.45] text-muted-foreground">
            <div>格式：{materialFormatLabel(item)}</div>
            <div>来源：{materialSourceLabel(item)}</div>
            <div>品牌：{item.brand || '全品牌通用'}</div>
            {item.cms && item.validUntil ? (
              <div className={expired ? 'text-destructive' : undefined}>
                有效期至 {item.validUntil}
              </div>
            ) : null}
            <div>添加于 {formatMaterialAddedTime(item.addedAt)}</div>
          </dl>
        </div>
      </div>
    </article>
  );
}
