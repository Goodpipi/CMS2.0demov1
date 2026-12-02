import { useLayoutEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ComplianceHit } from '@/lib/storylineCompliance';
import { ComplianceNoteCard } from './ComplianceNoteCard';
import '@/styles/ppt-inspector.css';

export type PptInspectorMode = 'notes' | 'compliance';

interface Props {
  mode: PptInspectorMode | null;
  page: number;
  notes: string;
  issues: ComplianceHit[];
  readOnly: boolean;
  onNotesChange: (value: string) => void;
  onClose: () => void;
}

export function PptSlideInspector({ mode, page, notes, issues, readOnly, onNotesChange, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const deck = panel.current?.closest('.ppt-deck-view');
    if (mode && deck && deck.scrollHeight > deck.clientHeight && getComputedStyle(deck).overflowY === 'auto') {
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [mode]);

  return (
    <section ref={panel} id="creator-ppt-inspector" className="ppt-slide-inspector" hidden={!mode}
      aria-labelledby="ppt-inspector-heading" onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}>
      {mode && <>
        <header className="ppt-inspector-heading">
          <h4 id="ppt-inspector-heading">{mode === 'notes' ? '讲者备注' : '合规问题'}</h4>
          <span>{`第 ${page} 页`}</span>
          {readOnly && <span>历史版本只读</span>}
          <div className="ppt-inspector-controls">
            <button type="button" data-action="quiet" data-icon-only title="收起面板" aria-label="收起面板" onClick={onClose}>
              <ChevronDown size={16} aria-hidden />
            </button>
          </div>
        </header>
        {mode === 'notes' ? (
          <textarea aria-label="本页讲者备注" value={notes} readOnly={readOnly}
            placeholder="写下本页讲解要点…" onChange={(event) => onNotesChange(event.target.value)} />
        ) : (
          <div className="ppt-inspector-issues" tabIndex={0} aria-label="本页合规问题">
            {issues.map((hit) => (
              <ComplianceNoteCard key={hit.issue.id} quote={hit.quote} issue={hit.issue} inline hideClose onClose={onClose} />
            ))}
          </div>
        )}
      </>}
    </section>
  );
}
