import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BayAppsIcon,
  BayBookIcon,
  BayBookmarkIcon,
  BayHistoryIcon,
  BayPaletteIcon,
  BaySkillIcon,
} from '@/app/components/HomeBayNavIcons';
import {
  HomeBayHistoryPanel,
  type HistoryCollect,
  type HistorySession,
} from '@/app/components/HomeBayHistoryPanel';

type NavId = 'brandKb' | 'assets' | 'library' | 'skills' | 'admin';

export type HomeBaySidebarProps = {
  onOpenBrandKb: () => void;
  onOpenAssets: () => void;
  onOpenLibrary: () => void;
  onOpenSkills: () => void;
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
  onOpenSkills,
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
  const [historyCollapsed, setHistoryCollapsed] = useState(() => readFlag(collapseStorageKey, true));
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

  const navItems: {
    id: NavId;
    label: string;
    onClick: () => void;
    icon: ReactNode;
    locked?: boolean;
  }[] = [
    {
      id: 'brandKb',
      label: '品牌知识库',
      onClick: onOpenBrandKb,
      icon: <BayBookIcon />,
    },
    {
      id: 'assets',
      label: '品牌素材库',
      onClick: onOpenAssets,
      icon: <BayPaletteIcon />,
    },
    {
      id: 'library',
      label: '个人知识库',
      onClick: onOpenLibrary,
      icon: <BayBookmarkIcon />,
    },
    {
      id: 'skills',
      label: '我的 Skill',
      onClick: onOpenSkills,
      icon: <BaySkillIcon />,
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
            <BayHistoryIcon />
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
            <BayAppsIcon />
            <span className="home-bay-iconrail-label">后台管理</span>
            <span className="home-bay-iconrail-tip">后台管理</span>
          </button>
          {accountSlot ? <div className="home-bay-iconrail-account">{accountSlot}</div> : null}
        </div>
      </nav>

      {!historyCollapsed ? (
        <HomeBayHistoryPanel
          historyTab={historyTab}
          onHistoryTab={onHistoryTab}
          historySearch={historySearch}
          onHistorySearch={onHistorySearch}
          sessions={sessions}
          collects={collects}
          currentSessionId={currentSessionId}
          onOpenSession={onOpenSession}
          onOpenCollect={onOpenCollect}
        />
      ) : null}
    </div>
  );
}
