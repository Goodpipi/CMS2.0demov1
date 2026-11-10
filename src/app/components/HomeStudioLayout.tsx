import {
  BookMarked,
  BookOpen,
  ChevronRight,
  Image as ImageIcon,
  Images,
  Lightbulb,
  MessageSquare,
  Mic,
  Paperclip,
  Pin,
  Presentation,
  Search,
  Send,
  Settings,
  Stethoscope,
  Video,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { HomeEntryIntent, HomeEntrySource, ProductFormat } from '@/app/components/homeGuide';
import {
  HOME_FORMAT_FILTERS,
  HOME_SCENE_FILTERS,
  homeEntryMatchesFormat,
  type HomeFormatFilter,
  type HomePromoAction,
  type HomeSceneFilter,
} from '@/app/components/HomePromoLayout';
import { useSpeechRecognition } from '@/lib/useSpeechRecognition';

export type StudioShortcut = {
  id: string;
  sceneId: string;
  formatId: Exclude<HomeFormatFilter, 'all'>;
  label: string;
};

type HistorySession = { id: string; title: string; updatedAt: number };
type HistoryCollect = { id: string; title: string; updatedAt: number; sessionId: string };

type Props = {
  actions: HomePromoAction[];
  userName: string;
  homeInput: string;
  onHomeInputChange: (value: string) => void;
  onSend: (override?: { sceneId: HomeSceneFilter; formatId: HomeFormatFilter; entryLabel?: string }) => void;
  onAddAttachment: () => void;
  attachments: { id: number; title: string }[];
  onRemoveAttachment: (id: number) => void;
  sceneFilter: HomeSceneFilter;
  formatFilter: HomeFormatFilter;
  onSceneFilterChange: (value: HomeSceneFilter) => void;
  onFormatFilterChange: (value: HomeFormatFilter) => void;
  onOpenBrandKb: () => void;
  onOpenAssets: () => void;
  onOpenLibrary: () => void;
  onShowClassic: () => void;
  onShowPromo: () => void;
  onNotice: (message: string) => void;
  account: ReactNode;
  toolbar: ReactNode;
  historyTab: 'generate' | 'collect';
  onHistoryTab: (tab: 'generate' | 'collect') => void;
  historySearch: string;
  onHistorySearch: (value: string) => void;
  sessions: HistorySession[];
  collects: HistoryCollect[];
  currentSessionId: string | null;
  onOpenSession: (id: string) => void;
  onDeleteSession: (id: string, title: string) => void;
  undeletableIds?: string[];
};

const SHORTCUT_KEY = 'cmsHomeStudioShortcuts';

const FORMAT_WORD: Record<StudioShortcut['formatId'], string> = {
  ppt: '演示幻灯',
  post: '推文',
  long: '一图读懂',
  poster: '海报',
  kv: '主KV',
  video: '视频',
};

const DEFAULT_SHORTCUTS: StudioShortcut[] = [
  { id: 'promo:ppt', sceneId: 'promo', formatId: 'ppt', label: '医学与推广内容演示幻灯' },
  { id: 'evidence:long', sceneId: 'evidence', formatId: 'long', label: '指南解读一图读懂' },
  { id: 'case:long', sceneId: 'case', formatId: 'long', label: '病例一图读懂' },
  { id: 'poster:poster', sceneId: 'poster', formatId: 'poster', label: '会议物料' },
];

const SCENE_ICONS = {
  promo: Presentation,
  case: Stethoscope,
  evidence: BookOpen,
  poster: ImageIcon,
  insight: Lightbulb,
  'poster-plan': Images,
  video: Video,
} as const;

function shortcutLabel(scene: HomePromoAction, formatId: StudioShortcut['formatId']): string {
  if (scene.homeId === 'promo' && formatId === 'ppt') return '医学与推广内容演示幻灯';
  if (scene.homeId === 'evidence' && formatId === 'long') return '指南解读一图读懂';
  if (scene.homeId === 'case' && formatId === 'long') return '病例一图读懂';
  if (scene.homeId === 'poster' && formatId === 'poster') return '会议物料';
  const entry = scene.subentries?.find((item) => homeEntryMatchesFormat(item, formatId));
  if (entry) return entry.label;
  return `${scene.title}${FORMAT_WORD[formatId]}`;
}

function loadShortcuts(actions: HomePromoAction[]): StudioShortcut[] {
  try {
    const raw = localStorage.getItem(SHORTCUT_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_SHORTCUTS;
    const scenes = new Set(actions.map((item) => item.homeId));
    const formats = new Set(HOME_FORMAT_FILTERS.map((item) => item.id));
    const next: StudioShortcut[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Partial<StudioShortcut>;
      if (typeof row.sceneId !== 'string' || !scenes.has(row.sceneId)) continue;
      if (typeof row.formatId !== 'string' || row.formatId === 'all' || !formats.has(row.formatId)) continue;
      const formatId = row.formatId as StudioShortcut['formatId'];
      const scene = actions.find((action) => action.homeId === row.sceneId);
      if (!scene) continue;
      next.push({
        id: `${row.sceneId}:${formatId}`,
        sceneId: row.sceneId,
        formatId,
        label: typeof row.label === 'string' && row.label.trim() ? row.label : shortcutLabel(scene, formatId),
      });
    }
    return next;
  } catch {
    return DEFAULT_SHORTCUTS;
  }
}

function dayBucket(timestamp: number): 'today' | 'week' | 'earlier' {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (timestamp >= start.getTime()) return 'today';
  if (timestamp >= start.getTime() - 6 * 86400000) return 'week';
  return 'earlier';
}

const BUCKET_LABEL = { today: '今天', week: '近7天', earlier: '更早' } as const;

export function HomeStudioLayout({
  actions,
  userName,
  homeInput,
  onHomeInputChange,
  onSend,
  onAddAttachment,
  attachments,
  onRemoveAttachment,
  sceneFilter,
  formatFilter,
  onSceneFilterChange,
  onFormatFilterChange,
  onOpenBrandKb,
  onOpenAssets,
  onOpenLibrary,
  onShowClassic,
  onShowPromo,
  onNotice,
  account,
  toolbar,
  historyTab,
  onHistoryTab,
  historySearch,
  onHistorySearch,
  sessions,
  collects,
  currentSessionId,
  onOpenSession,
  onDeleteSession,
  undeletableIds = [],
}: Props) {
  const [shortcuts, setShortcuts] = useState<StudioShortcut[]>(() => loadShortcuts(actions));
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpensUp, setMenuOpensUp] = useState(false);
  const [gearOpen, setGearOpen] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState(actions[0]?.homeId ?? 'promo');
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef(homeInput);
  draftRef.current = homeInput;

  const speech = useSpeechRecognition({
    lang: 'zh-CN',
    onFinal: (chunk) => {
      const piece = chunk.trim();
      if (!piece) return;
      const base = draftRef.current.trim();
      onHomeInputChange(base ? `${base}${piece}` : piece);
    },
  });

  useEffect(() => {
    try {
      localStorage.setItem(SHORTCUT_KEY, JSON.stringify(shortcuts));
    } catch {
      /* ignore */
    }
  }, [shortcuts]);

  useLayoutEffect(() => {
    if (!moreOpen || !moreRef.current) return;
    const rect = moreRef.current.getBoundingClientRect();
    setMenuOpensUp(window.innerHeight - rect.bottom < 320 && rect.top > 320);
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen && !gearOpen && !rowMenuId) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (moreOpen && moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (gearOpen && gearRef.current && !gearRef.current.contains(target)) setGearOpen(false);
      if (rowMenuId && !(target instanceof Element && target.closest('.home-studio-row-menu, .home-studio-more-btn'))) {
        setRowMenuId(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        setGearOpen(false);
        setRowMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreOpen, gearOpen, rowMenuId]);

  const formats = HOME_FORMAT_FILTERS.filter((item) => item.id !== 'all');
  const pinnedIds = useMemo(() => new Set(shortcuts.map((item) => item.id)), [shortcuts]);
  const activeScene = actions.find((item) => item.homeId === activeSceneId) ?? actions[0];

  const historyItems = historyTab === 'generate' ? sessions : collects;
  const groups = (['today', 'week', 'earlier'] as const)
    .map((key) => ({
      key,
      label: BUCKET_LABEL[key],
      items: historyItems.filter((item) => dayBucket(item.updatedAt) === key),
    }))
    .filter((group) => group.items.length > 0);

  const toggleShortcut = (scene: HomePromoAction, formatId: StudioShortcut['formatId']) => {
    const id = `${scene.homeId}:${formatId}`;
    const exists = shortcuts.some((item) => item.id === id);
    if (exists) {
      setShortcuts((prev) => prev.filter((item) => item.id !== id));
      onNotice('已从首页快捷移除');
      return;
    }
    const label = shortcutLabel(scene, formatId);
    setShortcuts((prev) => [...prev, { id, sceneId: scene.homeId, formatId, label }]);
    onNotice(`已放到首页「${label}」`);
  };

  const launchShortcut = (shortcut: StudioShortcut) => {
    onSend({
      sceneId: shortcut.sceneId as HomeSceneFilter,
      formatId: shortcut.formatId,
      entryLabel: shortcut.label,
    });
  };

  const toggleVoice = () => {
    if (speech.status === 'unsupported') {
      onNotice('当前浏览器不支持语音输入，请使用 Chrome / Edge');
      return;
    }
    if (speech.listening) {
      speech.stop();
      return;
    }
    const ok = speech.start();
    if (!ok) onNotice('无法启动语音识别，请检查麦克风权限');
  };

  return (
    <div className="home-studio">
      <aside className="home-studio-side">
        <div className="home-studio-brand">
          <img src="/brand-logo-mark.png" alt="" />
          <div>
            <strong>CMS</strong>
            <span>智能内容生成平台</span>
          </div>
        </div>

        <label className="home-studio-search">
          <Search className="h-3.5 w-3.5" />
          <input
            value={historySearch}
            onChange={(event) => onHistorySearch(event.target.value)}
            placeholder="搜索历史记录"
          />
        </label>

        <div className="home-studio-history-head">
          <h3>历史记录</h3>
          <div className="home-studio-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'generate'}
              className={historyTab === 'generate' ? 'is-active' : ''}
              onClick={() => onHistoryTab('generate')}
            >
              内容生成
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'collect'}
              className={historyTab === 'collect' ? 'is-active' : ''}
              onClick={() => onHistoryTab('collect')}
            >
              意见收集
            </button>
          </div>
        </div>

        <div className="home-studio-history">
          {groups.length === 0 ? (
            <p className="home-studio-empty">{historyTab === 'collect' ? '暂无意见收集' : '暂无历史记录'}</p>
          ) : (
            groups.map((group) => (
              <section key={group.key}>
                <h4>{group.label}</h4>
                {group.items.map((item) => {
                  const active = historyTab === 'generate' && item.id === currentSessionId;
                  return (
                    <div key={item.id} className={`home-studio-row${active ? ' is-active' : ''}`}>
                      <button
                        type="button"
                        onClick={() =>
                          historyTab === 'generate'
                            ? onOpenSession(item.id)
                            : onOpenSession((item as HistoryCollect).sessionId)
                        }
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span title={item.title}>{item.title}</span>
                      </button>
                      {historyTab === 'generate' && !undeletableIds.includes(item.id) && (
                        <span className="home-studio-row-menu">
                          <button
                            type="button"
                            className="home-studio-more-btn"
                            aria-label="更多"
                            onClick={() => setRowMenuId((prev) => (prev === item.id ? null : item.id))}
                          >
                            ···
                          </button>
                          {rowMenuId === item.id && (
                            <button
                              type="button"
                              className="home-studio-row-delete"
                              onClick={() => {
                                setRowMenuId(null);
                                onDeleteSession(item.id, item.title);
                              }}
                            >
                              删除
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                  );
                })}
              </section>
            ))
          )}
        </div>

        <div className="home-studio-foot">
          {account}
          <div className="home-studio-gear" ref={gearRef}>
            <button
              type="button"
              aria-label="设置"
              aria-expanded={gearOpen}
              onClick={() => setGearOpen((open) => !open)}
            >
              <Settings className="h-4 w-4" />
            </button>
            {gearOpen && (
              <div className="home-studio-gear-panel">
                <button type="button" onClick={onShowClassic}>
                  经典首页
                </button>
                <button type="button" onClick={onShowPromo}>
                  新版首页
                </button>
                <div className="home-studio-gear-tools">{toolbar}</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      <div className="home-studio-main">
        <div className="home-studio-top">
          <button type="button" onClick={onOpenAssets}>
            <span className="is-asset">
              <Images className="h-4 w-4" />
            </span>
            品牌素材库
          </button>
          <button type="button" onClick={onOpenBrandKb}>
            <span className="is-kb">
              <BookMarked className="h-4 w-4" />
            </span>
            品牌知识库
          </button>
          <button type="button" onClick={onOpenLibrary}>
            <span className="is-lib">
              <BookOpen className="h-4 w-4" />
            </span>
            个人知识收藏
          </button>
        </div>

        <div className="home-studio-stage">
          <header className="home-studio-hello">
            <img src="/brand-logo-mark.png" alt="" />
            <div>
              <p>你好，{userName}</p>
              <h2>CMS 智能内容生成平台</h2>
              <span>让医学灵感，成为优质内容</span>
            </div>
          </header>

          <div className="home-studio-composer">
            <textarea
              rows={2}
              value={homeInput}
              placeholder="描述你的创作需求，开启新的内容任务…"
              onChange={(event) => onHomeInputChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  onSend();
                }
              }}
            />
            {speech.listening && speech.interimTranscript && (
              <p className="home-studio-interim">{speech.interimTranscript}</p>
            )}
            {attachments.length > 0 && (
              <div className="home-studio-files">
                {attachments.map((file) => (
                  <button key={file.id} type="button" onClick={() => onRemoveAttachment(file.id)}>
                    {file.title} ×
                  </button>
                ))}
              </div>
            )}
            <div className="home-studio-tools">
              <button type="button" className="home-studio-tool" onClick={onAddAttachment}>
                <Paperclip className="h-4 w-4" />
                添加附件
              </button>
              <select
                aria-label="应用场景"
                value={sceneFilter}
                onChange={(event) => onSceneFilterChange(event.target.value as HomeSceneFilter)}
              >
                {HOME_SCENE_FILTERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id === 'all' ? '应用场景' : item.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="产物格式"
                value={formatFilter}
                onChange={(event) => onFormatFilterChange(event.target.value as HomeFormatFilter)}
              >
                {HOME_FORMAT_FILTERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id === 'all' ? '产物格式' : item.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`home-studio-voice${speech.listening ? ' is-on' : ''}`}
                onClick={toggleVoice}
              >
                <Mic className="h-4 w-4" />
                {speech.listening ? '正在聆听' : '语音输入'}
              </button>
              <button type="button" className="home-studio-send" aria-label="发送" onClick={() => onSend()}>
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="home-studio-shortcuts">
            {shortcuts.map((shortcut) => {
              const Icon = SCENE_ICONS[shortcut.sceneId as keyof typeof SCENE_ICONS] ?? Presentation;
              return (
                <button
                  key={shortcut.id}
                  type="button"
                  className={`home-studio-chip is-${shortcut.sceneId}`}
                  onClick={() => launchShortcut(shortcut)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {shortcut.label}
                </button>
              );
            })}
            <div className="home-studio-more" ref={moreRef}>
              <button
                type="button"
                className="home-studio-more-link"
                aria-expanded={moreOpen}
                onClick={() => {
                  setMoreOpen((open) => !open);
                  if (sceneFilter !== 'all') setActiveSceneId(sceneFilter);
                }}
              >
                查看更多
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              {moreOpen && activeScene && (
                <div className={`home-studio-menu${menuOpensUp ? ' is-up' : ''}`} role="menu">
                  <div>
                    <p>应用场景</p>
                    {actions.map((scene) => (
                      <button
                        key={scene.homeId}
                        type="button"
                        className={scene.homeId === activeScene.homeId ? 'is-active' : ''}
                        onMouseEnter={() => setActiveSceneId(scene.homeId)}
                        onFocus={() => setActiveSceneId(scene.homeId)}
                        onClick={() => {
                          setActiveSceneId(scene.homeId);
                          onSceneFilterChange(scene.homeId as HomeSceneFilter);
                        }}
                      >
                        {scene.title}
                      </button>
                    ))}
                  </div>
                  <div>
                    <p>产物格式</p>
                    {formats.map((format) => {
                      const formatId = format.id as StudioShortcut['formatId'];
                      const pinned = pinnedIds.has(`${activeScene.homeId}:${formatId}`);
                      return (
                        <div key={format.id} className={`home-studio-format${pinned ? ' is-pinned' : ''}`}>
                          <button
                            type="button"
                            onClick={() => {
                              onSceneFilterChange(activeScene.homeId as HomeSceneFilter);
                              onFormatFilterChange(formatId);
                              setMoreOpen(false);
                            }}
                          >
                            {format.label}
                          </button>
                          <button
                            type="button"
                            className="home-studio-pin"
                            aria-label={pinned ? '取消首页快捷' : '设为首页快捷'}
                            title={pinned ? '取消首页快捷' : '设为首页快捷'}
                            onClick={() => toggleShortcut(activeScene, formatId)}
                          >
                            <Pin className="h-3.5 w-3.5" fill={pinned ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function studioLaunchContext(
  actions: HomePromoAction[],
  sceneId: string,
  formatId: HomeFormatFilter
): {
  intent: HomeEntryIntent;
  source?: HomeEntrySource;
  productFormat?: ProductFormat;
  entryLabel?: string;
} {
  const scene = actions.find((item) => item.homeId === sceneId);
  const matched =
    formatId === 'all' ? undefined : scene?.subentries?.find((entry) => homeEntryMatchesFormat(entry, formatId));
  const source =
    matched?.source ??
    (scene?.homeId === 'poster-plan'
      ? 'poster-plan-b'
      : scene?.homeId === 'video'
        ? 'more'
        : scene?.homeId === 'insight'
          ? undefined
          : scene?.art);
  const productFormat =
    matched?.productFormat ??
    (formatId === 'ppt' ? 'PPT' : formatId === 'post' ? '推文' : formatId === 'long' ? '长图' : undefined);
  return {
    intent: matched?.intent ?? scene?.intent ?? 'general',
    source: source === 'poster-plan-c' ? 'insight' : source,
    productFormat,
    entryLabel: matched?.entryLabel ?? matched?.label,
  };
}
