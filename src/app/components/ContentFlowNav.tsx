import { useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import {
  activeFlowStepId,
  buildContentFlowSteps,
  flowStepStatus,
  type ContentFlowEntry,
  type ContentFlowProgress,
  type ContentFlowStep,
  type ContentFlowStepId,
} from '@/lib/contentFlow';
import type { TabKey } from '@/types/session';

interface ContentFlowNavProps {
  entry: ContentFlowEntry | null;
  progress: ContentFlowProgress;
  activeTab: TabKey | null;
  currentStepId?: ContentFlowStepId;
  source?: string | null;
  productFormat?: string | null;
  steps?: ContentFlowStep[];
  onSelect: (step: ContentFlowStep) => void;
}

export function ContentFlowNav({
  entry,
  progress,
  activeTab,
  currentStepId,
  source,
  productFormat,
  steps: stepsOverride,
  onSelect,
}: ContentFlowNavProps) {
  const steps = stepsOverride ?? buildContentFlowSteps(entry, {
    insight: progress.insight,
    brief: progress.brief,
    literature: progress.literature,
    storyline: progress.storyline,
    outline: progress.outline,
    articleOutline: progress.articleOutline,
    longImageOutline: progress.longImageOutline,
    ppt: progress.ppt,
    copy: progress.copy,
    visual: progress.visual,
    video: progress.video,
    videoBrief: progress.videoBrief,
    videoHero: progress.videoHero,
    videoStoryboard: progress.videoStoryboard,
    videoFrames: progress.videoFrames,
    team: progress.team,
  }, source, productFormat);
  const currentId = currentStepId ?? activeFlowStepId(activeTab);
  const navRef = useRef<HTMLElement>(null);
  const [overflow, setOverflow] = useState(false);
  const stepLabels = steps.map(step => step.label).join('|');
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || !nav.parentElement) return;
    const wrapper = nav.parentElement;
    const measure = () => {
      const last = nav.lastElementChild;
      if (!last || !wrapper.clientWidth) return;
      const required = last.getBoundingClientRect().right - nav.getBoundingClientRect().left + nav.scrollLeft + 4;
      setOverflow(required > wrapper.clientWidth + 1);
      const current = nav.querySelector('[aria-current="step"]');
      if (!current) return;
      const bounds = nav.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.right > bounds.right - 4) nav.scrollLeft += item.right - bounds.right + 4;
      else if (item.left < bounds.left + 4) nav.scrollLeft += item.left - bounds.left - 4;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    observer.observe(nav);
    for (const item of nav.children) observer.observe(item);
    return () => observer.disconnect();
  }, [currentId, stepLabels]);
  const currentIndex = Math.max(0, steps.findIndex((item) => item.id === currentId));
  const items = steps.map((step, index) => {
    const status = flowStepStatus(step, index, currentId, progress, steps);
    const complete = !step.placeholder && Boolean(progress[step.id]);
    // 未做过的后续环节不可点；可回看当前及之前步骤，或已完成步骤。
    const locked = Boolean(!step.placeholder && index > currentIndex && !complete);
    return { step, status, complete, locked };
  });

  return (
    <div className="workbench-step-navigation">
    <nav ref={navRef} className={cn('content-flow-nav', items.length === 7 && 'has-seven-steps')} aria-label="内容生产流程">
      {items.map(({step, status, complete, locked}, index) => {
        return (
          <div key={`${step.id}-${index}`} className="content-flow-item">
            <button
              type="button"
              className={cn(
                'content-flow-node',
                `is-${status}`,
                complete && 'is-complete',
                locked && 'is-locked',
                step.required && 'is-required',
                step.placeholder && 'is-placeholder'
              )}
              onClick={() => {
                if (!step.placeholder && !locked) onSelect(step);
              }}
              disabled={step.placeholder || locked}
              aria-current={status === 'current' ? 'step' : undefined}
              aria-label={`第 ${index + 1} 步，${step.label}${complete || status === 'done' ? '，已完成' : locked ? '，未解锁' : ''}`}
              title={
                step.placeholder
                  ? '待第一步操作后展开'
                  : locked
                    ? '完成前面的环节后解锁'
                    : step.label
              }
            >
              <span className="content-flow-dot">
                {complete ? <Check className="h-3 w-3" strokeWidth={2.6} /> : step.placeholder ? '' : index + 1}
              </span>
              <span className="content-flow-label">{step.label}</span>
            </button>
          </div>
        );
      })}
    </nav>
    {overflow && <label className="workbench-steps-select">
      <span aria-hidden="true">全部步骤 <ChevronDown size={12} /></span>
      <select aria-label="全部步骤" value={currentId ?? ''} onChange={event => {
        const selectedId = event.target.value as ContentFlowStepId;
        const index = steps.findIndex((candidate) => candidate.id === selectedId);
        const item = items[index];
        if (!item || item.locked || item.step.placeholder) return;
        onSelect(item.step);
      }}>
        {items.map(({step, complete, status, locked}, index) => (
          <option key={`${step.id}-${index}`} value={step.id} disabled={step.placeholder || locked}>
            {index + 1}. {step.label}{complete || status === 'done' ? ' · 已完成' : locked ? ' · 未解锁' : ''}
          </option>
        ))}
      </select>
    </label>}
    </div>
  );
}
