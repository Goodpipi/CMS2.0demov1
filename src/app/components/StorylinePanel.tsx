import { NextStepButton } from '@/app/components/NextStepButton';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { splitStorylineCompliance } from '@/lib/storylineCompliance';
import { ComplianceNoteCard } from './ComplianceNoteCard';
import { RegenerateButton } from './RegenerateButton';

interface StorylinePanelProps {
  value: string;
  onChange: (text: string) => void;
  onRecommendLiterature: () => void;
  onNext: () => void;
  nextLabel?: string;
  onSubmitCompliance?: () => void;
  onRegenerate?: () => void;
  readOnly?: boolean;
}

export function StorylinePanel({
  value,
  onChange,
  onNext,
  nextLabel = '生成页面脚本',
  onSubmitCompliance,
  onRegenerate,
  readOnly = false,
}: StorylinePanelProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const annotationsRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [activeStart, setActiveStart] = useState<number | null>(null);
  const [cardStyle, setCardStyle] = useState<{ top: number; left: number }>({ top: 12, left: 12 });
  const segments = splitStorylineCompliance(value);
  const hasIssues = segments.some((segment) => segment.issue);
  const activeSegment = segments.find((segment) => segment.start === activeStart);
  const active = activeSegment?.issue ?? null;

  useLayoutEffect(() => {
    if (hasIssues && annotationsRef.current && editorRef.current) {
      annotationsRef.current.scrollTop = editorRef.current.scrollTop;
    }
  }, [hasIssues, value]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const mark = anchorRef.current;
    if (!active || !stage || !mark) return;
    const placeCard = () => {
      const host = stage.getBoundingClientRect();
      const rect = mark.getBoundingClientRect();
      const width = cardRef.current?.offsetWidth ?? host.width - 16;
      const left = Math.max(8, Math.min(rect.left - host.left, host.width - width - 8));
      const cardHeight = Math.min(cardRef.current?.offsetHeight ?? 230, host.height - 16);
      const below = rect.bottom - host.top + 8;
      const top = Math.max(8, Math.min(below, host.height - cardHeight - 8));
      setCardStyle({ top, left });
    };
    placeCard();
    cardRef.current?.querySelector('button')?.focus({ preventScroll: true });
    const observer = new ResizeObserver(placeCard);
    observer.observe(stage);
    stage.addEventListener('scroll', placeCard, true);
    return () => {
      observer.disconnect();
      stage.removeEventListener('scroll', placeCard, true);
    };
  }, [active, activeStart]);

  const closeIssue = () => {
    setActiveStart(null);
    anchorRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!active) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (cardRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.storyline-flag')) return;
      setActiveStart(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeIssue();
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [active]);

  return (
    <div className="flow-stage">
      <section className="workspace-surface-panel storyline-panel" aria-labelledby="storyline-title">
        <div className="topic-insight-title-row">
          <div className="content-brief-title-heading">
            <h1 id="storyline-title">故事线</h1>
          </div>
          <div className="flex items-center gap-2">
            {onRegenerate && !readOnly && <RegenerateButton label="重新生成故事线" onClick={onRegenerate} />}
            {onSubmitCompliance && (
              <button data-action="review" type="button" onClick={onSubmitCompliance}>
                <ShieldCheck size={16} strokeWidth={1.85} aria-hidden />
                合规检查
              </button>
            )}
          </div>
        </div>
        <div className="storyline-stage" ref={stageRef}>
          <textarea
            ref={editorRef}
            className="storyline-editor"
            value={value}
            readOnly={readOnly}
            spellCheck={false}
            aria-label={readOnly ? '故事线' : '编辑故事线'}
            placeholder="请编辑故事线"
            onChange={(event) => { setActiveStart(null); onChange(event.target.value); }}
            onScroll={(event) => {
              if (annotationsRef.current) annotationsRef.current.scrollTop = event.currentTarget.scrollTop;
            }}
          />
          {hasIssues && (
            <div className="storyline-annotations" ref={annotationsRef} data-i18n-skip
              onScroll={(event) => {
                // Tabbing to a mark or locating a risk can scroll the annotations first.
                if (editorRef.current) editorRef.current.scrollTop = event.currentTarget.scrollTop;
              }}>
              {segments.map((segment) => segment.issue ? (
                <span key={segment.start} role="button" tabIndex={0}
                  className={`storyline-flag${activeStart === segment.start ? ' is-on' : ''}`}
                  data-issue-id={segment.issue.id} aria-haspopup="dialog"
                  aria-expanded={activeStart === segment.start}
                  onClick={(event) => {
                    anchorRef.current = event.currentTarget;
                    setActiveStart((current) => current === segment.start ? null : segment.start);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    event.currentTarget.click();
                  }}>
                  {segment.text}
                </span>
              ) : <span key={segment.start} aria-hidden="true">{segment.text}</span>)}
            </div>
          )}
          {active && (
            <ComplianceNoteCard
              ref={cardRef}
              quote={activeSegment?.text || ''}
              issue={active}
              style={{ top: cardStyle.top, left: cardStyle.left }}
              onClose={closeIssue}
            />
          )}
        </div>
      </section>
      <div className="stage-dock">
        <NextStepButton type="button" onClick={onNext}>
          {nextLabel}
        </NextStepButton>
      </div>
    </div>
  );
}
