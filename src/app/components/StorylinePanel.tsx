import { useEffect, useRef, useState } from 'react';
import { splitStorylineCompliance, type StorylineComplianceIssue } from '@/lib/storylineCompliance';
import { ComplianceNoteCard } from './ComplianceNoteCard';

interface StorylinePanelProps {
  value: string;
  onChange: (text: string) => void;
  onRecommendLiterature: () => void;
  onNext: () => void;
  nextLabel?: string;
  onSubmitCompliance?: () => void;
}

export function StorylinePanel({
  value,
  onChange,
  onNext,
  nextLabel = '下一步：生成页面脚本',
  onSubmitCompliance,
}: StorylinePanelProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cardStyle, setCardStyle] = useState<{ top: number; left: number }>({ top: 12, left: 12 });
  const segments = splitStorylineCompliance(value);
  const activeSegment = segments.find((segment) => segment.issue?.id === activeId) ?? null;
  const active = activeSegment?.issue ?? null;

  const placeCard = (issueId: string) => {
    const stage = stageRef.current;
    const mark = stage?.querySelector<HTMLElement>(`[data-issue-id="${issueId}"]`);
    if (!stage || !mark) return;
    const host = stage.getBoundingClientRect();
    const rect = mark.getBoundingClientRect();
    const width = Math.min(340, host.width - 16);
    const left = Math.max(8, Math.min(rect.left - host.left, host.width - width - 8));
    const cardHeight = Math.min(cardRef.current?.offsetHeight ?? 230, host.height - 16);
    const below = rect.bottom - host.top + 8;
    const top = below + cardHeight > host.height - 8 ? Math.max(8, host.height - cardHeight - 8) : Math.max(8, below);
    setCardStyle({ top, left });
  };

  const openIssue = (issue: StorylineComplianceIssue) => {
    setActiveId((current) => (current === issue.id ? null : issue.id));
  };

  useEffect(() => {
    if (!activeId || editing) return;
    placeCard(activeId);
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (cardRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.storyline-flag')) return;
      setActiveId(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveId(null);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [activeId, editing, value]);

  return (
    <div className="workspace-surface-panel storyline-panel">
      <div className="topic-insight-title-row">
        <div className="content-brief-title-heading">
          <h1>故事线</h1>
          {onSubmitCompliance && (
            <button type="button" className="btn soft" onClick={onSubmitCompliance}>
              提交合规检查
            </button>
          )}
        </div>
        <button type="button" className="btn primary topic-insight-copy-btn" onClick={onNext}>
          {nextLabel}
        </button>
      </div>
      <div className="storyline-stage" ref={stageRef}>
        {editing ? (
          <textarea
            className="storyline-editor"
            value={value}
            autoFocus
            spellCheck={false}
            placeholder="请编辑故事线"
            onChange={(event) => onChange(event.target.value)}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Element && next.closest('button')) {
                window.setTimeout(() => setEditing(false), 0);
                return;
              }
              setEditing(false);
            }}
          />
        ) : (
          <div
            className="storyline-editor storyline-reader"
            data-i18n-skip
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('.storyline-flag')) return;
              setActiveId(null);
              setEditing(true);
            }}
          >
            {value
              ? segments.map((segment, index) =>
                  segment.issue ? (
                    <button
                      key={`${segment.issue.id}-${index}`}
                      type="button"
                      data-issue-id={segment.issue.id}
                      className={`storyline-flag${activeId === segment.issue.id ? ' is-on' : ''}`}
                      aria-expanded={activeId === segment.issue.id}
                      onClick={() => openIssue(segment.issue!)}
                    >
                      {segment.text}
                    </button>
                  ) : (
                    <span key={`text-${index}`}>{segment.text}</span>
                  )
                )
              : <span className="storyline-placeholder">请编辑故事线</span>}
          </div>
        )}
        {active && !editing && (
          <ComplianceNoteCard
            ref={cardRef}
            quote={activeSegment?.text || ''}
            issue={active}
            style={{ top: cardStyle.top, left: cardStyle.left }}
            onClose={() => setActiveId(null)}
          />
        )}
      </div>
    </div>
  );
}
