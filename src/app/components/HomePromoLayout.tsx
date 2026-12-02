import { BookMarked, ChevronRight, Images, Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { HomeEntryIntent, HomeEntrySource, ProductFormat } from '@/app/components/homeGuide';

export type HomePromoAction = {
  homeId: string;
  title: string;
  description: string;
  capability?: string;
  intent: HomeEntryIntent;
  prompt: string;
  art: 'case' | 'promo' | 'evidence' | 'poster' | 'insight' | 'more';
  mainStartsTask?: boolean;
  subentries?: {
    label: string;
    intent: HomeEntryIntent;
    source: HomeEntrySource;
    productFormat?: ProductFormat;
    entryLabel?: string;
  }[];
};

export type HomeSceneFilter = 'all' | HomePromoAction['homeId'];
export type HomeFormatFilter = 'all' | 'ppt' | 'post' | 'long' | 'poster' | 'kv' | 'video';

export const HOME_SCENE_FILTERS: { id: HomeSceneFilter; label: string }[] = [
  { id: 'all', label: '应用场景' },
  { id: 'case', label: '病例内容' },
  { id: 'promo', label: '医学与推广内容' },
  { id: 'evidence', label: '学术证据解读' },
  { id: 'poster', label: '会议物料' },
  { id: 'insight', label: '话题洞察' },
  { id: 'poster-plan', label: '海报与图片' },
  { id: 'video', label: '视频生成' },
];

export const HOME_FORMAT_FILTERS: { id: HomeFormatFilter; label: string }[] = [
  { id: 'all', label: '产物格式' },
  { id: 'ppt', label: 'PPT' },
  { id: 'post', label: '推文' },
  { id: 'long', label: '一图读懂' },
  { id: 'poster', label: '海报' },
  { id: 'kv', label: '主KV' },
  { id: 'video', label: '视频' },
];

export type HomeFormatEntry = {
  label: string;
  intent: HomeEntryIntent;
  source: HomeEntrySource;
  productFormat?: ProductFormat;
  entryLabel?: string;
};

export type HomeFormatCard = {
  id: string;
  title: string;
  description: string;
  art: HomePromoAction['art'] | 'mail';
  comingSoon?: boolean;
  entries: HomeFormatEntry[];
};

function sceneEntries(format: ProductFormat, formatName: string): HomeFormatEntry[] {
  return [
    {
      label: '医学与推广内容',
      intent: 'copy',
      source: 'promo',
      productFormat: format,
      entryLabel: `医学与推广内容${formatName}`,
    },
    {
      label: '病例',
      intent: 'ppt',
      source: 'case',
      productFormat: format,
      entryLabel: `病例${formatName}`,
    },
    {
      label: '学术证据解读',
      intent: 'ppt',
      source: 'evidence',
      productFormat: format,
      entryLabel: `学术证据解读${formatName}`,
    },
  ];
}

export const HOME_FORMAT_CARDS: HomeFormatCard[] = [
  {
    id: 'deck',
    title: '演示文稿',
    description: '按场景生成医学演示文稿',
    art: 'promo',
    entries: sceneEntries('PPT', '演示文稿'),
  },
  {
    id: 'article',
    title: '推文',
    description: '按场景生成医学推文',
    art: 'case',
    entries: sceneEntries('推文', '推文'),
  },
  {
    id: 'long',
    title: '一图读懂',
    description: '按场景生成一图读懂',
    art: 'evidence',
    entries: sceneEntries('长图', '一图读懂'),
  },
  {
    id: 'poster',
    title: '海报',
    description: '系列延展，或生成单张海报',
    art: 'poster',
    entries: [
      { label: '系列海报', intent: 'visual', source: 'poster-plan-b', entryLabel: '系列海报' },
      { label: '单张海报', intent: 'visual', source: 'insight', entryLabel: '单张海报' },
    ],
  },
  {
    id: 'meeting',
    title: '会议物料',
    description: '从主视觉到演示，准备会议物料',
    art: 'poster',
    entries: [{ label: '创建物料', intent: 'visual', source: 'poster', entryLabel: '会议物料' }],
  },
  {
    id: 'video',
    title: '视频',
    description: '患者教育与分镜视频',
    art: 'more',
    entries: [{ label: '开始创作', intent: 'video', source: 'more', entryLabel: '认识尿白蛋白' }],
  },
  {
    id: 'email',
    title: '邮件',
    description: '医生沟通与随访邮件',
    art: 'mail',
    comingSoon: true,
    entries: [],
  },
  {
    id: 'insight',
    title: '话题洞察',
    description: '发现趋势，探索选题方向',
    art: 'insight',
    entries: [{ label: '探索选题', intent: 'insight', source: 'promo', entryLabel: '话题洞察' }],
  },
];

export function homeEntryMatchesFormat(
  entry: { label: string; productFormat?: ProductFormat },
  format: HomeFormatFilter
): boolean {
  if (format === 'all') return true;
  if (format === 'ppt') return entry.productFormat === 'PPT' || /PPT/.test(entry.label);
  if (format === 'post') return entry.productFormat === '推文' || /推文/.test(entry.label);
  if (format === 'long') return entry.productFormat === '长图' || /一图|长图|病例卡/.test(entry.label);
  if (format === 'poster') return /海报/.test(entry.label) && !/PPT/.test(entry.label);
  if (format === 'kv') return /主KV|主视觉/.test(entry.label);
  return /视频|分镜/.test(entry.label);
}

type Props = {
  storageKey: string;
  homeInput: string;
  onHomeInputChange: (value: string) => void;
  onStartFromInput: () => void;
  onAddAttachment: () => void;
  attachments: { id: number; title: string }[];
  onRemoveAttachment: (id: number) => void;
  onOpenBrandKb: () => void;
  onOpenAssets: () => void;
  newTask: (
    prompt: string,
    intent: HomeEntryIntent,
    source?: HomeEntrySource,
    extras?: { productFormat?: ProductFormat; entryLabel?: string }
  ) => void;
  history: ReactNode;
};

const CARD_W = 292;
const CARD_GAP = 18;
const CARD_ROW = 308;

type CardPos = { x: number; y: number };

function defaultCardPos(index: number): CardPos {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: col * (CARD_W + CARD_GAP), y: row * (CARD_ROW + CARD_GAP) };
}

function loadPositions(key: string, ids: string[]): Record<string, CardPos> {
  const defaults = Object.fromEntries(ids.map((id, index) => [id, defaultCardPos(index)]));
  try {
    const raw = localStorage.getItem(`${key}:positions`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, CardPos>;
    const next = { ...defaults };
    ids.forEach((id) => {
      const item = parsed?.[id];
      if (item && Number.isFinite(item.x) && Number.isFinite(item.y)) {
        next[id] = { x: Math.max(0, item.x), y: Math.max(0, item.y) };
      }
    });
    return next;
  } catch {
    return defaults;
  }
}

function savePositions(key: string, positions: Record<string, CardPos>) {
  try {
    localStorage.setItem(`${key}:positions`, JSON.stringify(positions));
  } catch {
    /* ignore */
  }
}

function CardArt({ art }: { art: HomeFormatCard['art'] }) {
  if (art === 'case') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="22" y="8" width="46" height="56" rx="8" fill="var(--nt-3)" />
        <rect x="28" y="16" width="34" height="40" rx="4" fill="#fff" />
        <path d="M34 24h22M34 32h16M34 40h18" stroke="var(--vi-8)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="58" cy="48" r="8" fill="var(--sg-8)" />
        <path d="M55 48.2l2 2 4.2-4.4" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (art === 'promo') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="18" y="12" width="40" height="48" rx="6" fill="var(--nt-3)" transform="rotate(-8 38 36)" />
        <rect x="30" y="10" width="40" height="50" rx="6" fill="#fff" stroke="var(--nt-5)" />
        <path d="M38 24h24M38 32h18M38 40h20" stroke="var(--vi-9)" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="38" y="46" width="16" height="6" rx="3" fill="var(--sg-8)" />
      </svg>
    );
  }
  if (art === 'evidence') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="16" y="14" width="56" height="46" rx="8" fill="var(--nt-2)" />
        <rect x="26" y="38" width="8" height="14" rx="2" fill="var(--vi-7)" />
        <rect x="38" y="28" width="8" height="24" rx="2" fill="var(--vi-9)" />
        <rect x="50" y="22" width="8" height="30" rx="2" fill="var(--sg-8)" />
      </svg>
    );
  }
  if (art === 'poster') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="20" y="16" width="48" height="34" rx="6" fill="var(--nt-4)" />
        <path d="M28 40l10-12 8 8 6-6 8 10H28z" fill="var(--vi-9)" opacity=".85" />
        <rect x="34" y="50" width="20" height="4" rx="2" fill="var(--vi-7)" />
        <rect x="40" y="54" width="8" height="8" rx="1" fill="var(--nt-5)" />
      </svg>
    );
  }
  if (art === 'insight') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <circle cx="44" cy="32" r="16" fill="#fff6d8" />
        <path d="M44 20a12 12 0 0 1 6 22c-1.4 1-2 2.2-2 4h-8c0-1.8-.6-3-2-4a12 12 0 0 1 6-22z" fill="#ffc857" />
        <rect x="38" y="50" width="12" height="4" rx="2" fill="var(--sg-8)" />
        <path d="M36 58h16" stroke="var(--nt-7)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (art === 'mail') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="16" y="18" width="56" height="38" rx="8" fill="var(--nt-3)" />
        <path d="M20 24l24 16 24-16" fill="none" stroke="var(--vi-9)" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M20 50l16-12M68 50L52 38" fill="none" stroke="var(--sg-8)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
      <rect x="16" y="14" width="56" height="44" rx="10" fill="var(--sg-3)" />
      <circle cx="44" cy="36" r="12" fill="#fff" />
      <path d="M41 30.5v11l9-5.5-9-5.5z" fill="var(--vi-10)" />
    </svg>
  );
}

export function HomePromoLayout({
  storageKey,
  homeInput,
  onHomeInputChange,
  onStartFromInput,
  onAddAttachment,
  attachments,
  onRemoveAttachment,
  onOpenBrandKb,
  onOpenAssets,
  newTask,
  history,
}: Props) {
  const cards = HOME_FORMAT_CARDS;
  const idToCard = useMemo(() => {
    const map = new Map<string, HomeFormatCard>();
    cards.forEach((card) => map.set(card.id, card));
    return map;
  }, [cards]);
  const knownIds = useMemo(() => cards.map((card) => card.id), [cards]);
  const [positions, setPositions] = useState<Record<string, CardPos>>(() => loadPositions(storageKey, knownIds));
  const [stack, setStack] = useState<string[]>(() => knownIds);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  useEffect(() => {
    setPositions((prev) => {
      const next = { ...prev };
      let changed = false;
      knownIds.forEach((id, index) => {
        if (!next[id]) {
          next[id] = defaultCardPos(index);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
    setStack((prev) => {
      const kept = prev.filter((id) => knownIds.includes(id));
      const missing = knownIds.filter((id) => !kept.includes(id));
      return missing.length ? [...kept, ...missing] : prev;
    });
  }, [knownIds]);

  const bringToFront = useCallback((id: string) => {
    setStack((prev) => [...prev.filter((item) => item !== id), id]);
  }, []);

  const onCardPointerDown = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const board = boardRef.current;
    const pos = positions[id];
    if (!board || !pos) return;
    const origin = board.getBoundingClientRect();
    dragRef.current = {
      id,
      offsetX: event.clientX - origin.left - pos.x,
      offsetY: event.clientY - origin.top - pos.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingId(id);
    bringToFront(id);
  };

  const onCardPointerMove = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    const drag = dragRef.current;
    const board = boardRef.current;
    if (!drag || drag.id !== id || !board) return;
    const origin = board.getBoundingClientRect();
    const x = Math.max(0, event.clientX - origin.left - drag.offsetX);
    const y = Math.max(0, event.clientY - origin.top - drag.offsetY);
    setPositions((prev) => ({ ...prev, [id]: { x, y } }));
  };

  const finishDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDraggingId(null);
    setPositions((prev) => {
      savePositions(storageKey, prev);
      return prev;
    });
  };

  const boardSize = useMemo(() => {
    let width = CARD_W;
    let height = CARD_ROW;
    knownIds.forEach((id) => {
      const pos = positions[id];
      if (!pos) return;
      width = Math.max(width, pos.x + CARD_W);
      height = Math.max(height, pos.y + CARD_ROW);
    });
    return { width, height };
  }, [knownIds, positions]);

  const startEntry = (entry: HomeFormatEntry) => {
    newTask(entry.label, entry.intent, entry.source, {
      productFormat: entry.productFormat,
      entryLabel: entry.entryLabel ?? entry.label,
    });
  };

  return (
    <div className="home-bay">
      <header className="home-bay-hero">
        <h1>
          CMS 智能 <em>AI</em> 内容生成平台
        </h1>
      </header>

      <div className="home-bay-body">
        <div className="home-bay-main">
          <div className="home-bay-compose">
            <div className="home-bay-prompt">
              <div className="home-bay-prompt-label">今天你有什么灵感？</div>
              <div className="home-bay-prompt-box">
                <button type="button" data-action="quiet" data-icon-only className="home-bay-plus" aria-label="添加附件" title="添加附件" onClick={onAddAttachment}>
                  +
                </button>
                <textarea
                  value={homeInput}
                  rows={1}
                  onChange={(event) => onHomeInputChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      onStartFromInput();
                    }
                  }}
                  placeholder="描述你的创作需求，开启新的内容任务…"
                />
                <button type="button" data-action="primary" data-icon-only className="home-bay-send" aria-label="发送" title="发送" onClick={onStartFromInput}>
                  <Send className="h-4 w-4" strokeWidth={2.4} />
                </button>
              </div>
              {attachments.length > 0 && (
                <div className="home-bay-files">
                  {attachments.map((file) => (
                    <button key={file.id} type="button" data-action="danger"
                      title={`移除附件：${file.title}`} aria-label={`移除附件：${file.title}`}
                      onClick={() => onRemoveAttachment(file.id)}>
                      {file.title} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="home-bay-compose-rule" aria-hidden />
            <button type="button" className="home-bay-shortcut" onClick={onOpenBrandKb}>
              <span className="home-bay-shortcut-icon is-kb">
                <BookMarked className="h-4 w-4" strokeWidth={2.2} />
              </span>
              品牌知识库
            </button>
            <button type="button" className="home-bay-shortcut" onClick={onOpenAssets}>
              <span className="home-bay-shortcut-icon is-asset">
                <Images className="h-4 w-4" strokeWidth={2.2} />
              </span>
              品牌素材库
            </button>
          </div>

          <div
            ref={boardRef}
            className="home-bay-board"
            style={{ minHeight: boardSize.height, minWidth: boardSize.width }}
          >
            {stack.map((id) => {
              const card = idToCard.get(id);
              const pos = positions[id];
              if (!card || !pos) return null;
              const zIndex = stack.indexOf(id) + 1;
              return (
                <article
                  key={id}
                  className={`home-bay-card art-${card.art}${card.comingSoon ? ' is-soon' : ''}${draggingId === id ? ' is-dragging' : ''}`}
                  style={{ left: pos.x, top: pos.y, zIndex, width: CARD_W }}
                  onPointerDown={(event) => onCardPointerDown(event, id)}
                  onPointerMove={(event) => onCardPointerMove(event, id)}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                >
                  <i className="home-bay-card-tab" aria-hidden />
                  <div className="home-bay-art-wrap">
                    <CardArt art={card.art} />
                  </div>
                  <strong>{card.title}</strong>
                  <span>{card.description}</span>
                  {card.comingSoon ? (
                    <em className="home-bay-soon">即将开放</em>
                  ) : card.entries.length ? (
                    <div className="home-bay-pills">
                      {card.entries.map((entry) => (
                        <button key={entry.label} type="button" onClick={() => startEntry(entry)}>
                          {entry.label}
                          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </div>
        <aside className="home-bay-history">{history}</aside>
      </div>
    </div>
  );
}
