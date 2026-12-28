import { LiteratureRecommendButton } from './literatureUi';
import { NextStepButton } from '@/app/components/NextStepButton';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ShieldCheck } from 'lucide-react';
import { splitStorylineCompliance } from '@/lib/storylineCompliance';
import { ComplianceNoteCard } from './ComplianceNoteCard';
import { RegenerateButton } from './RegenerateButton';
import { GenerateLangSelect } from './GenerateLangSelect';
import type { Lang } from '@/lib/i18n';

interface StorylinePanelProps {
  value: string;
  onChange: (text: string) => void;
  onRecommendLiterature?: () => void;
  onNext: () => void;
  nextLabel?: string;
  onSubmitCompliance?: () => void;
  onRegenerate?: () => void;
  readOnly?: boolean;
}

export function StorylinePanel({
  value,
  onChange,
  onRecommendLiterature,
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

  const [evidenceMode, setEvidenceMode] = useState<'quick' | 'deep'>('quick');
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const evidenceRef = useRef<HTMLDivElement>(null);
  const scriptButton = nextLabel === '生成页面脚本';

  useEffect(() => {
    if (!evidenceOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (evidenceRef.current?.contains(event.target as Node)) return;
      setEvidenceOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEvidenceOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [evidenceOpen]);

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
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onRegenerate && !readOnly && <RegenerateButton label="重新生成故事线" onClick={onRegenerate} />}
            {onSubmitCompliance && (
              <button data-action="review" type="button" onClick={onSubmitCompliance}>
                <ShieldCheck size={16} strokeWidth={1.85} aria-hidden />
                合规检查
              </button>
            )}
            {onRecommendLiterature && !readOnly && <LiteratureRecommendButton onClick={onRecommendLiterature} />}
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
                  className={`storyline-flag risk-${segment.issue.risk}${activeStart === segment.start ? ' is-on' : ''}`}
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
        {scriptButton ? (
          <div className="storyline-script-wrap" ref={evidenceRef}>
            <div className="storyline-script-anchor">
              <div className="next-step-button storyline-script-button" data-action="primary">
                <button type="button" className="storyline-script-label" onClick={onNext}>
                  {nextLabel}
                </button>
                <span className="storyline-script-split" aria-hidden="true" />
                <button
                  type="button"
                  className="storyline-script-symbol"
                  aria-label="选择循证方式"
                  aria-haspopup="menu"
                  aria-expanded={evidenceOpen}
                  onClick={() => setEvidenceOpen((open) => !open)}
                >
                  <ChevronDown size={16} strokeWidth={2.1} aria-hidden />
                </button>
              </div>
              {evidenceOpen && (
                <div className="storyline-evidence-menu" role="menu" aria-label="生成脚本时的循证方式">
                  <p>生成脚本时的循证方式</p>
                  {([
                    ['quick', '快速循证'],
                    ['deep', '深度循证'],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={evidenceMode === id}
                      className={evidenceMode === id ? 'is-selected' : undefined}
                      onClick={() => {
                        setEvidenceMode(id);
                        setEvidenceOpen(false);
                      }}
                    >
                      <span>{label}</span>
                      {evidenceMode === id ? <Check size={16} strokeWidth={2.2} aria-hidden /> : null}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="storyline-evidence-hint">
              {evidenceMode === 'quick' ? '将基于快速循证生成页面脚本' : '将基于深度循证生成页面脚本'}
            </p>
          </div>
        ) : (
          <NextStepButton type="button" onClick={onNext}>
            {nextLabel}
          </NextStepButton>
        )}
      </div>
    </div>
  );
}
