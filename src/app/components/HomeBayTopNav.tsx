import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

export type HomeBayTopNavProps = {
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
  onDeleteSession?: (id: string, title: string) => void;
  onOpenCollect: (id: string, sessionId: string) => void;
};

type NavItem = {
  id: string;
  label: string;
  onClick: () => void;
  icon: ReactNode;
  locked?: boolean;
};

export function HomeBayTopNav({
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
  onDeleteSession,
  onOpenCollect,
}: HomeBayTopNavProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!historyOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHistoryOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [historyOpen]);

  const navItems: NavItem[] = [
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
    {
      id: 'admin',
      label: '后台管理',
      onClick: onOpenAdmin,
      icon: <BayAppsIcon />,
      locked: !canOpenAdmin,
    },
  ];

  return (
    <div className="home-bay-topnav-dock" ref={rootRef}>
      <nav className="home-bay-topnav-rail" aria-label="主导航">
        <button
          type="button"
          className={`home-bay-topnav-btn${historyOpen ? ' is-active' : ''}`}
          aria-label={historyOpen ? '关闭历史任务' : '打开历史任务'}
          title="历史任务"
          aria-expanded={historyOpen}
          aria-controls={historyOpen ? titleId : undefined}
          onClick={() => setHistoryOpen((open) => !open)}
        >
          <BayHistoryIcon />
          <span className="home-bay-topnav-tip">历史任务</span>
        </button>

        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`home-bay-topnav-btn${item.locked ? ' is-locked' : ''}`}
            aria-label={item.label}
            title={item.locked ? `${item.label}（仅内容运营可访问）` : item.label}
            onClick={item.onClick}
          >
            {item.icon}
            <span className="home-bay-topnav-tip">{item.label}</span>
          </button>
        ))}
      </nav>

      {historyOpen ? (
        <div className="home-bay-history-pop" role="dialog" aria-modal="false" aria-labelledby={titleId}>
          <HomeBayHistoryPanel
            className="home-bay-history-pane home-bay-history-pane--pop wpanel"
            labelledBy={titleId}
            historyTab={historyTab}
            onHistoryTab={onHistoryTab}
            historySearch={historySearch}
            onHistorySearch={onHistorySearch}
            sessions={sessions}
            collects={collects}
            currentSessionId={currentSessionId}
            onOpenSession={(id) => {
              setHistoryOpen(false);
              onOpenSession(id);
            }}
            onDeleteSession={onDeleteSession && ((id, title) => {
              setHistoryOpen(false);
              onDeleteSession(id, title);
            })}
            onOpenCollect={(id, sessionId) => {
              setHistoryOpen(false);
              onOpenCollect(id, sessionId);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
