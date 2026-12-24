import { MessageSquare, Presentation, Search, X } from 'lucide-react';

export type HistorySession = { id: string; title: string; updatedAt: number; stageLabel?: string | null; canDelete?: boolean };
export type HistoryCollect = { id: string; title: string; updatedAt: number; sessionId: string; stageLabel?: string | null };

export type HomeBayHistoryPanelProps = {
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
  className?: string;
  labelledBy?: string;
};

export function HomeBayHistoryPanel({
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
  className,
  labelledBy,
}: HomeBayHistoryPanelProps) {
  const historyItems = historyTab === 'generate' ? sessions : collects;

  return (
    <div className={className ?? 'home-bay-history-pane wpanel'} aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : '历史任务'}>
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

      <div className="home-bay-history-label" id={labelledBy}>
        历史任务
      </div>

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
            const stageLabel = item.stageLabel || (isCollect ? '意见收集' : null);
            return (
              <div key={item.id} className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  className={`home-bay-history-row flex-1${active ? ' is-active' : ''}`}
                  onClick={() =>
                    isCollect
                      ? onOpenCollect(item.id, (item as HistoryCollect).sessionId)
                      : onOpenSession(item.id)
                  }
                  title={stageLabel ? `${item.title} · ${stageLabel}` : item.title}
                >
                  <span className={`home-bay-history-row flex-1-icon${isCollect ? ' is-collect' : ''}`} aria-hidden>
                    {isCollect ? (
                      <MessageSquare className="h-3.5 w-3.5" strokeWidth={2.2} />
                    ) : (
                      <Presentation className="h-3.5 w-3.5" strokeWidth={2.2} />
                    )}
                  </span>
                  <span className="home-bay-history-row-copy">
                    <span className="home-bay-history-row-title">{item.title}</span>
                    {stageLabel ? (
                      <em className="home-bay-history-stage-tag" title="当前业务节点">
                        {stageLabel}
                      </em>
                    ) : null}
                  </span>
                </button>
                {onDeleteSession && 'canDelete' in item && item.canDelete && (
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-700"
                    aria-label={`删除任务：${item.title}`}
                    title="删除任务"
                    onClick={() => onDeleteSession(item.id, item.title)}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
