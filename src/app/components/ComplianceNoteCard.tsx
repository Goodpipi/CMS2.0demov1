import { forwardRef, type CSSProperties } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import {
  COMPLIANCE_RISK_LABELS,
  splitStorylineCompliance,
  type StorylineComplianceIssue,
} from '@/lib/storylineCompliance';

export function ComplianceHighlightedText({
  text,
  activeIssueId,
  onOpen,
}: {
  text: string;
  activeIssueId?: string | null;
  onOpen: (issue: StorylineComplianceIssue, anchor: HTMLButtonElement) => void;
}) {
  const segments = splitStorylineCompliance(text);
  if (!segments.some((segment) => segment.issue)) return <>{text}</>;
  return (
    <>
      {segments.map((segment, index) =>
        segment.issue ? (
          <button
            key={`${segment.issue.id}-${index}`}
            type="button"
            data-issue-id={segment.issue.id}
            className={`storyline-flag risk-${segment.issue.risk}${activeIssueId === segment.issue.id ? ' is-on' : ''}`}
            aria-expanded={activeIssueId === segment.issue.id}
            onClick={(event) => {
              event.stopPropagation();
              onOpen(segment.issue!, event.currentTarget);
            }}
          >
            {segment.text}
          </button>
        ) : (
          <span key={`text-${index}`}>{segment.text}</span>
        )
      )}
    </>
  );
}

export const ComplianceNoteCard = forwardRef<
  HTMLDivElement,
  {
    quote: string;
    issue: StorylineComplianceIssue;
    onClose: () => void;
    style?: CSSProperties;
    inline?: boolean;
    hideClose?: boolean;
  }
>(function ComplianceNoteCard({ quote, issue, onClose, style, inline = false, hideClose = false }, ref) {
  const riskLabel = COMPLIANCE_RISK_LABELS[issue.risk];
  return (
    <div
      ref={ref}
      className={`storyline-compliance-card risk-${issue.risk}${inline ? ' is-inline' : ''}`}
      role={inline ? 'article' : 'dialog'}
      aria-label="合规说明"
      style={style}
    >
      <header>
        <ShieldAlert size={18} strokeWidth={1.8} aria-hidden="true" />
        <strong>{issue.type}</strong>
        <span className="storyline-compliance-risk-pill" aria-label={riskLabel}>
          {riskLabel}
        </span>
        {hideClose ? null : (
          <button type="button" data-action="quiet" data-icon-only aria-label="关闭" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </header>
      <dl>
        <div>
          <dt>对应原文</dt>
          <dd className="storyline-compliance-quote">“{quote}”</dd>
        </div>
        <div>
          <dt>违规原因</dt>
          <dd>{issue.reason}</dd>
        </div>
        <div>
          <dt>修改建议</dt>
          <dd>{issue.suggestion}</dd>
        </div>
      </dl>
    </div>
  );
});
