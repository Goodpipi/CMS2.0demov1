import { BookMarked, Images, Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type DragEvent, type ReactNode } from 'react';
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
    entries: [{ label: '开始创建', intent: 'visual', source: 'poster', entryLabel: '会议物料' }],
  },
  {
    id: 'video',
    title: '视频',
    description: '患者教育与分镜视频',
    art: 'more',
    comingSoon: true,
    entries: [],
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

function loadOrder(key: string, allowed: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return allowed;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return allowed;
    const set = new Set(allowed);
    const next = (parsed.filter((id) => typeof id === 'string') as string[]).filter((id) => set.has(id));
    const uniq: string[] = [];
    const seen = new Set<string>();
    for (const id of next) {
      if (!seen.has(id)) {
        seen.add(id);
        uniq.push(id);
      }
    }
    if (uniq.length !== allowed.length) return allowed;
    return uniq;
  } catch {
    return allowed;
  }
}

function saveOrder(key: string, order: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(order));
  } catch {
    /* ignore */
  }
}

function CardArt({ art }: { art: HomeFormatCard['art'] }) {
  if (art === 'case') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="22" y="8" width="46" height="56" rx="8" fill="#e7f6ff" />
        <rect x="28" y="16" width="34" height="40" rx="4" fill="#fff" />
        <path d="M34 24h22M34 32h16M34 40h18" stroke="#7ec8f5" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="58" cy="48" r="8" fill="#8ad329" />
        <path d="M55 48.2l2 2 4.2-4.4" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (art === 'promo') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="18" y="12" width="40" height="48" rx="6" fill="#eef8ff" transform="rotate(-8 38 36)" />
        <rect x="30" y="10" width="40" height="50" rx="6" fill="#fff" stroke="#d7ecf8" />
        <path d="M38 24h24M38 32h18M38 40h20" stroke="#54b9f9" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="38" y="46" width="16" height="6" rx="3" fill="#8ad329" />
      </svg>
    );
  }
  if (art === 'evidence') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="16" y="14" width="56" height="46" rx="8" fill="#f3f9ff" />
        <rect x="26" y="38" width="8" height="14" rx="2" fill="#9fd7fb" />
        <rect x="38" y="28" width="8" height="24" rx="2" fill="#54b9f9" />
        <rect x="50" y="22" width="8" height="30" rx="2" fill="#8ad329" />
      </svg>
    );
  }
  if (art === 'poster') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="20" y="16" width="48" height="34" rx="6" fill="#e8f4ff" />
        <path d="M28 40l10-12 8 8 6-6 8 10H28z" fill="#54b9f9" opacity=".85" />
        <rect x="34" y="50" width="20" height="4" rx="2" fill="#b9d7ea" />
        <rect x="40" y="54" width="8" height="8" rx="1" fill="#d5e6f2" />
      </svg>
    );
  }
  if (art === 'insight') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <circle cx="44" cy="32" r="16" fill="#fff6d8" />
        <path d="M44 20a12 12 0 0 1 6 22c-1.4 1-2 2.2-2 4h-8c0-1.8-.6-3-2-4a12 12 0 0 1 6-22z" fill="#ffc857" />
        <rect x="38" y="50" width="12" height="4" rx="2" fill="#8ad329" />
        <path d="M36 58h16" stroke="#c5d5e2" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (art === 'mail') {
    return (
      <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
        <rect x="16" y="18" width="56" height="38" rx="8" fill="#eef6ff" />
        <path d="M20 24l24 16 24-16" fill="none" stroke="#54b9f9" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M20 50l16-12M68 50L52 38" fill="none" stroke="#8ad329" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 88 72" className="home-bay-art" aria-hidden>
      <rect x="16" y="14" width="56" height="44" rx="10" fill="#e7f8ef" />
      <circle cx="44" cy="36" r="12" fill="#fff" />
      <path d="M41 30.5v11l9-5.5-9-5.5z" fill="#3ba6e8" />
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
  const [order, setOrder] = useState<string[]>(() => loadOrder(storageKey, knownIds));

  useEffect(() => {
    setOrder((prev) => {
      const allowed = new Set(knownIds);
      const kept = prev.filter((id) => allowed.has(id));
      const missing = knownIds.filter((id) => !kept.includes(id));
      if (missing.length === 0 && kept.length === knownIds.length) return prev;
      return [...kept, ...missing];
    });
  }, [knownIds]);

  const persistOrder = useCallback(
    (next: string[]) => {
      setOrder(next);
      saveOrder(storageKey, next);
    },
    [storageKey]
  );

  const moveId = useCallback(
    (from: number, to: number) => {
      if (from === to || from < 0 || to < 0) return;
      const next = [...order];
      const [removed] = next.splice(from, 1);
      next.splice(to, 0, removed);
      persistOrder(next);
    },
    [order, persistOrder]
  );

  const onDragStart = (event: DragEvent<HTMLElement>, index: number) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    event.currentTarget.classList.add('is-dragging');
  };

  const startEntry = (entry: HomeFormatEntry) => {
    newTask(entry.label, entry.intent, entry.source, {
      productFormat: entry.productFormat,
      entryLabel: entry.entryLabel ?? entry.label,
    });
  };

  return (
    <div className="home-bay">
      <header className="home-bay-hero">
        <h1>让医学灵感，成为优质内容</h1>
        <p>CMS 智能 AI 内容生成平台</p>
      </header>

      <div className="home-bay-body">
        <div className="home-bay-main">
          <div className="home-bay-compose">
            <div className="home-bay-prompt">
              <div className="home-bay-prompt-label">今天你有什么灵感？</div>
              <div className="home-bay-prompt-box">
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
                {attachments.length > 0 && (
                  <div className="home-bay-files">
                    {attachments.map((file) => (
                      <button key={file.id} type="button" onClick={() => onRemoveAttachment(file.id)}>
                        {file.title} ×
                      </button>
                    ))}
                  </div>
                )}
                <div className="home-bay-prompt-tools">
                  <button type="button" className="home-bay-plus" aria-label="添加附件" title="添加附件" onClick={onAddAttachment}>
                    +
                  </button>
                  <button type="button" className="home-bay-send" aria-label="发送" onClick={onStartFromInput}>
                    <Send className="h-4 w-4" strokeWidth={2.4} />
                  </button>
                </div>
              </div>
            </div>
            <button type="button" className="home-bay-shortcut" onClick={onOpenAssets}>
              <span className="home-bay-shortcut-icon is-asset">
                <Images className="h-4 w-4" strokeWidth={2.2} />
              </span>
              品牌素材库
            </button>
            <button type="button" className="home-bay-shortcut" onClick={onOpenBrandKb}>
              <span className="home-bay-shortcut-icon is-kb">
                <BookMarked className="h-4 w-4" strokeWidth={2.2} />
              </span>
              品牌知识库
            </button>
          </div>

          <div className="home-bay-grid">
            {order.map((id, index) => {
              const card = idToCard.get(id);
              if (!card) return null;
              return (
                <article
                  key={id}
                  className={`home-bay-card art-${card.art}${card.comingSoon ? ' is-soon' : ''}`}
                  draggable
                  onDragStart={(event) => onDragStart(event, index)}
                  onDragEnd={(event) => {
                    event.currentTarget.classList.remove('is-dragging');
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = Number(event.dataTransfer.getData('text/plain'));
                    if (!Number.isNaN(from)) moveId(from, index);
                  }}
                >
                  <div className="home-bay-card-copy">
                    <strong>{card.title}</strong>
                    <span>{card.description}</span>
                    {card.comingSoon ? (
                      <em className="home-bay-soon">即将开放</em>
                    ) : card.entries.length ? (
                      <div className="home-bay-pills">
                        {card.entries.map((entry) => (
                          <button key={entry.label} type="button" onClick={() => startEntry(entry)}>
                            {entry.label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <CardArt art={card.art} />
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
