import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Images,
  LayoutDashboard,
  MessageSquare,
  Presentation,
  Search,
  Settings,
  Shield,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

type HistorySession = { id: string; title: string; updatedAt: number };
type HistoryCollect = { id: string; title: string; updatedAt: number; sessionId: string };
type NavId = 'brandKb' | 'assets' | 'library' | 'admin';

export type HomeBaySidebarProps = {
  onOpenBrandKb: () => void;
  onOpenAssets: () => void;
  onOpenLibrary: () => void;
  onOpenAdmin: () => void;
  canOpenAdmin: boolean;
  historyTab: 'generate' | 'collect';
  onHistoryTab: (tab: 'generate' | 'collect') => void;
  historySearch: string;
  onHistorySearch: (value: string) => void;
  sessions: HistorySession[];
  collects: HistoryCollect[];
  currentSessionId: string | null;
  onOpenSession: (id: string) => void;
  onOpenCollect: (id: string, sessionId: string) => void;
  accountSlot?: ReactNode;
  collapseStorageKey?: string;
  railStorageKey?: string;
};

const DEFAULT_COLLAPSE_KEY = 'cmsHomeBayHistoryCollapsed';
const DEFAULT_RAIL_KEY = 'cmsHomeBayRailExpanded';

function ShieldGearIcon() {
  return (
    <span className="home-bay-shield-gear" aria-hidden>
      <Shield className="home-bay-shield-gear-shield" strokeWidth={1.9} />
      <Settings className="home-bay-shield-gear-cog" strokeWidth={2.2} />
    </span>
  );
}

function readFlag(key: string, fallback = false) {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return fallback;
    return value === '1';
  } catch {
    return fallback;
  }
}

export function HomeBaySidebar({
  onOpenBrandKb,
  onOpenAssets,
  onOpenLibrary,
  onOpenAdmin,
  canOpenAdmin,
  historyTab,
  onHistoryTab,
  historySearch,
  onHistorySearch,
  sessions,
  collects,
  currentSessionId,
  onOpenSession,
  onOpenCollect,
  accountSlot,
  collapseStorageKey = DEFAULT_COLLAPSE_KEY,
  railStorageKey = DEFAULT_RAIL_KEY,
}: HomeBaySidebarProps) {
  const [historyCollapsed, setHistoryCollapsed] = useState(() => readFlag(collapseStorageKey, false));
  const [railExpanded, setRailExpanded] = useState(() => readFlag(railStorageKey, false));

  useEffect(() => {
    try {
      localStorage.setItem(collapseStorageKey, historyCollapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapseStorageKey, historyCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(railStorageKey, railExpanded ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [railStorageKey, railExpanded]);

  const historyItems = historyTab === 'generate' ? sessions : collects;

  const navItems: {
    id: NavId;
    label: string;
    onClick: () => void;
    icon: ReactNode;
  }[] = [
    {
      id: 'brandKb',
      label: '品牌知识库',
      onClick: onOpenBrandKb,
      icon: <BookMarked className="h-4 w-4" strokeWidth={1.9} />,
    },
    {
      id: 'assets',
      label: '品牌素材库',
      onClick: onOpenAssets,
      icon: <Images className="h-4 w-4" strokeWidth={1.9} />,
    },
    {
      id: 'library',
      label: '个人知识库',
      onClick: onOpenLibrary,
      icon: <FolderOpen className="h-4 w-4" strokeWidth={1.9} />,
    },
  ];

  return (
    <div
      className={[
        'home-bay-sidebar',
        historyCollapsed ? 'is-history-collapsed' : '',
        railExpanded ? 'is-rail-expanded' : 'is-rail-collapsed',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <nav className="home-bay-iconrail" aria-label="主导航">
        <div className="home-bay-iconrail-top">
          <button
            type="button"
            className="home-bay-iconrail-btn home-bay-rail-toggle"
            aria-label={railExpanded ? '收起导航文字' : '展开导航文字'}
            title={railExpanded ? '收起导航文字' : '展开导航文字'}
            aria-expanded={railExpanded}
            onClick={() => setRailExpanded((value) => !value)}
          >
            {railExpanded ? (
              <ChevronLeft className="h-4 w-4" strokeWidth={2.2} />
            ) : (
              <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
            )}
            <span className="home-bay-iconrail-label">{railExpanded ? '收起' : '展开'}</span>
            <span className="home-bay-iconrail-tip">{railExpanded ? '收起导航文字' : '展开导航文字'}</span>
          </button>

          <button
            type="button"
            className={`home-bay-iconrail-btn home-bay-history-toggle${historyCollapsed ? '' : ' is-active'}`}
            aria-label={historyCollapsed ? '展开历史任务' : '收起历史任务'}
            title={historyCollapsed ? '展开历史任务' : '收起历史任务'}
            aria-expanded={!historyCollapsed}
            onClick={() => setHistoryCollapsed((value) => !value)}
          >
            <LayoutDashboard className="h-4 w-4" strokeWidth={1.9} />
            <span className="home-bay-iconrail-label">历史任务</span>
            <span className="home-bay-iconrail-tip">历史任务</span>
          </button>

          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="home-bay-iconrail-btn"
              aria-label={item.label}
              title={item.label}
              onClick={item.onClick}
            >
              {item.icon}
              <span className="home-bay-iconrail-label">{item.label}</span>
              <span className="home-bay-iconrail-tip">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="home-bay-iconrail-bottom">
          <div className="home-bay-iconrail-rule" aria-hidden />
          <button
            type="button"
            className={`home-bay-iconrail-btn${canOpenAdmin ? '' : ' is-locked'}`}
            aria-label="后台管理"
            title={canOpenAdmin ? '后台管理' : '后台管理（仅内容运营可访问）'}
            onClick={onOpenAdmin}
          >
            <ShieldGearIcon />
            <span className="home-bay-iconrail-label">后台管理</span>
            <span className="home-bay-iconrail-tip">后台管理</span>
          </button>
          {accountSlot ? <div className="home-bay-iconrail-account">{accountSlot}</div> : null}
        </div>
      </nav>

      {!historyCollapsed ? (
        <aside className="home-bay-history-pane wpanel" aria-label="历史任务">
          <div className="home-bay-history-toolbar">
            <label className="home-bay-history-search">
              <Search className="h-3.5 w-3.5" aria-hidden />
              <input
                value={historySearch}
                onChange={(event) => onHistorySearch(event.target.value)}
                placeholder={historyTab === 'collect' ? '搜索意见收集任务' : '搜索历史任务'}
              />
            </label>
          </div>

          <div className="home-bay-history-label">历史任务</div>

          <div className="home-bay-history-tabs" role="tablist" aria-label="历史任务类型">
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'generate'}
              className={historyTab === 'generate' ? 'is-active' : undefined}
              onClick={() => onHistoryTab('generate')}
            >
              内容生成
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'collect'}
              className={historyTab === 'collect' ? 'is-active' : undefined}
              onClick={() => onHistoryTab('collect')}
            >
              意见收集
            </button>
          </div>

          <div className="home-bay-history-list">
            {historyItems.length === 0 ? (
              <p className="home-bay-history-empty">
                {historyTab === 'collect' ? '暂无意见收集任务' : '暂无历史任务'}
              </p>
            ) : (
              historyItems.map((item) => {
                const isCollect = historyTab === 'collect';
                const active = !isCollect && item.id === currentSessionId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`home-bay-history-row${active ? ' is-active' : ''}`}
                    onClick={() =>
                      isCollect
                        ? onOpenCollect(item.id, (item as HistoryCollect).sessionId)
                        : onOpenSession(item.id)
                    }
                    title={item.title}
                  >
                    <span className={`home-bay-history-row-icon${isCollect ? ' is-collect' : ''}`} aria-hidden>
                      {isCollect ? (
                        <MessageSquare className="h-3.5 w-3.5" strokeWidth={2.2} />
                      ) : (
                        <Presentation className="h-3.5 w-3.5" strokeWidth={2.2} />
                      )}
                    </span>
                    <span className="home-bay-history-row-title">{item.title}</span>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      ) : null}
    </div>
  );
}
