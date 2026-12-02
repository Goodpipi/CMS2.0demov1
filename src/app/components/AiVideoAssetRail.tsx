import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  CheckSquare,
  Eye,
  EyeOff,
  FileText,
  Film,
  Filter,
  Image as ImageIcon,
  Music2,
  Search,
  Square,
  UserRound,
} from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import {
  AI_VIDEO_CHARACTERS,
  AI_VIDEO_MUSIC,
  AI_VIDEO_SCENES,
  AI_VIDEO_SCRIPT,
  focusForAsset,
  focusForClip,
  formatClock,
  formatRange,
  timelineDuration,
  type AiVideoAssetKind,
  type AiVideoClip,
  type AiVideoFocus,
} from '@/lib/aiVideoStudio';
import type { PreviewTarget } from '@/app/components/AiVideoStudio';

const FILTERS: { id: AiVideoAssetKind; label: string; icon: typeof FileText }[] = [
  { id: 'script', label: '脚本', icon: FileText },
  { id: 'character', label: '人物', icon: UserRound },
  { id: 'scene', label: '场景', icon: ImageIcon },
  { id: 'clip', label: '视频片段', icon: Film },
  { id: 'music', label: '背景音乐', icon: Music2 },
];

export function AiVideoAssetRail({
  clips,
  selectedId,
  onSelect,
  onPreview,
  onSeek,
}: {
  clips: AiVideoClip[];
  selectedId: string | null;
  onSelect: (focus: AiVideoFocus | null) => void;
  onPreview: (target: PreviewTarget) => void;
  onSeek: (time: number) => void;
}) {
  const [hiddenKinds, setHiddenKinds] = useState<AiVideoAssetKind[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const total = Math.max(timelineDuration(clips), 1);
  const show = (kind: AiVideoAssetKind) => !hiddenKinds.includes(kind);
  const choose = (focus: AiVideoFocus | null, seekTo?: number) => {
    const next = focus && focus.id === selectedId ? null : focus;
    onSelect(next);
    if (next && seekTo != null) onSeek(seekTo);
  };

  useEffect(() => {
    if (!filterOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilterOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [filterOpen]);

  const counts: Record<string, number> = {
    script: 1,
    character: AI_VIDEO_CHARACTERS.length,
    scene: AI_VIDEO_SCENES.length,
    clip: clips.length,
    music: 1,
  };

  return (
    <div className="ai-video-rail">
      <div className="ai-video-rail-tools" ref={filterRef}>
        <button
          type="button"
          className={`ai-video-filter-btn${hiddenKinds.length ? ' is-on' : ''}`}
          aria-label="筛选分类"
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen((open) => !open)}
        >
          <Filter className="h-3.5 w-3.5" />
        </button>
        {filterOpen && (
          <div className="ai-video-filter-menu" role="menu" aria-label="显示分类">
            <div className="ai-video-filter-menu-head">
              <span>显示</span>
              <button type="button" onClick={() => setHiddenKinds([])}>
                显示全部
              </button>
            </div>
            {FILTERS.map((item) => {
              const Icon = item.icon;
              const visible = !hiddenKinds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={visible}
                  className={visible ? 'is-on' : ''}
                  onClick={() =>
                    setHiddenKinds((current) =>
                      current.includes(item.id) ? current.filter((kind) => kind !== item.id) : [...current, item.id]
                    )
                  }
                >
                  {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  <em>{counts[item.id]}</em>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {hiddenKinds.length === FILTERS.length && <p className="ai-video-filter-empty">当前分类已全部隐藏</p>}
      {show('script') && (
        <RailSection title="脚本" count={1}>
          <RailRow
            title={AI_VIDEO_SCRIPT.title}
            meta={`分镜脚本 · ${AI_VIDEO_SCRIPT.pages.length} 个镜头`}
            icon={FileText}
            selected={selectedId === AI_VIDEO_SCRIPT.id}
            onOpen={() => choose(focusForAsset('script', AI_VIDEO_SCRIPT.id, AI_VIDEO_SCRIPT.title))}
            onPreview={() => onPreview({ kind: 'script' })}
          />
        </RailSection>
      )}
      {show('character') && (
        <RailSection title="人物" count={AI_VIDEO_CHARACTERS.length}>
          {AI_VIDEO_CHARACTERS.map((person) => (
            <RailRow
              key={person.id}
              title={person.name}
              meta={person.role}
              image={person.thumb}
              selected={selectedId === person.id}
              onOpen={() => choose(focusForAsset('character', person.id, person.name))}
              onPreview={() => onPreview({ kind: 'character', id: person.id })}
            />
          ))}
        </RailSection>
      )}
      {show('scene') && (
        <RailSection title="场景" count={AI_VIDEO_SCENES.length}>
          {AI_VIDEO_SCENES.map((scene) => (
            <RailRow
              key={scene.id}
              title={scene.name}
              meta="场景参考"
              image={scene.thumb}
              selected={selectedId === scene.id}
              onOpen={() => choose(focusForAsset('scene', scene.id, scene.name))}
              onPreview={() => onPreview({ kind: 'scene', id: scene.id })}
            />
          ))}
        </RailSection>
      )}
      {show('clip') && (
        <RailSection title="视频片段" count={clips.length}>
          {clips.map((clip, index) => (
            <RailRow
              key={clip.id}
              title={`${String(index + 1).padStart(2, '0')} ${clip.name}`}
              meta={`${formatRange(clip.start, clip.end)} · ${clip.duration}s`}
              image={clip.thumb}
              selected={selectedId === clip.id}
              onOpen={() => choose(focusForClip(clips, clip.id), clip.start)}
              onPreview={() => onPreview({ kind: 'clip', id: clip.id })}
            />
          ))}
        </RailSection>
      )}
      {show('music') && (
        <RailSection title="背景音乐" count={1}>
          <RailRow
            title={AI_VIDEO_MUSIC.name}
            meta={`背景音乐 · ${formatClock(total)}`}
            icon={Music2}
            selected={selectedId === AI_VIDEO_MUSIC.id}
            onOpen={() => choose(focusForAsset('music', AI_VIDEO_MUSIC.id, AI_VIDEO_MUSIC.name))}
            onPreview={() => onPreview({ kind: 'music' })}
          />
        </RailSection>
      )}
    </div>
  );
}

function RailSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <div className="context-material-section glass-card-subtle rounded-2xl p-2.5">
      <div className="mb-1.5 flex items-center justify-between px-1 text-[12px] leading-[1.25]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 py-0.5 font-semibold text-foreground">
          <span className="truncate">{title}</span>
          {count > 0 && (
            <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-gradient-to-br from-(--vi-13) to-(--sg-13) px-1 text-[10px] font-bold text-white shadow-[0_2px_6px_-1px_rgb(var(--vi-11-rgb)/0.5)]">
              {count}
            </span>
          )}
        </div>
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function RailRow({
  title,
  meta,
  image,
  icon: Icon,
  selected,
  onOpen,
  onPreview,
}: {
  title: string;
  meta: string;
  image?: string;
  icon?: typeof FileText;
  selected: boolean;
  onOpen: () => void;
  onPreview: () => void;
}) {
  return (
    <div className={cn('context-material-row group flex w-full items-start gap-1 rounded-xl border border-transparent p-1.5 transition hover:border-border/60 hover:bg-background/80 hover:shadow-soft', selected && 'is-selected')}>
      <button type="button" className="flex min-w-0 flex-1 items-start gap-2 text-left" onClick={onOpen}>
        {image ? (
          <img src={image} alt="" className="ai-video-rail-thumb" />
        ) : (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-(--vi-9) to-(--vi-10) shadow-[0_3px_8px_-2px_rgb(var(--vi-11-rgb)/0.4)] ring-1 ring-white/40">
            {Icon ? <Icon className="h-3.5 w-3.5 text-white" strokeWidth={2.4} /> : null}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium leading-tight text-foreground">{title}</div>
          <div className="mt-0.5 text-[10px] leading-[1.45] text-muted-foreground">{meta}</div>
        </div>
      </button>
      <div className="ai-video-rail-actions">
        <button type="button" aria-label="预览" title="预览" onClick={onPreview}>
          <Search className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={`is-check${selected ? ' is-on' : ''}`}
          aria-label={selected ? '取消选中' : '选中'}
          aria-pressed={selected}
          title={selected ? '取消选中' : '选中后可在对话中修改'}
          onClick={onOpen}
        >
          {selected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
