import { Check, ChevronDown, CircleAlert, CircleHelp, LoaderCircle } from 'lucide-react';
import type { PosterActivityStep } from '@/types/session';
import '@/styles/poster-activity.css';

const icons = {
  running: LoaderCircle,
  done: Check,
  failed: CircleAlert,
  interrupted: CircleHelp,
};

const copy = {
  zh: { heading: '执行记录', running: '进行中', done: '已完成', failed: '失败', interrupted: '状态未确认' },
  en: { heading: 'Activity', running: 'In progress', done: 'Completed', failed: 'Failed', interrupted: 'Status unknown' },
};

export function PosterActivity({ steps, locale = 'zh' }: {
  steps: PosterActivityStep[];
  locale?: keyof typeof copy;
}) {
  const latest = steps.at(-1);
  if (!latest) return null;

  const labels = copy[locale];
  const LatestIcon = icons[latest.status];

  return (
    <details className="poster-activity">
      <summary className="poster-activity-summary">
        <span className="sr-only">{labels.heading}</span>
        <span className="poster-activity-current" aria-live="polite" aria-atomic="true">
          <LatestIcon className="poster-activity-status-icon" data-status={latest.status} size={14} aria-hidden="true" />
          <span className="poster-activity-current-label">{latest.label}</span>
          <span className="sr-only">{labels[latest.status]}</span>
        </span>
        <ChevronDown className="poster-activity-chevron" size={14} aria-hidden="true" />
      </summary>
      <ol className="poster-activity-steps">
        {steps.map((step) => {
          const Icon = icons[step.status];
          return (
            <li key={step.id} data-status={step.status}>
              <Icon className="poster-activity-status-icon" data-status={step.status} size={14} aria-hidden="true" />
              <div>
                <span className="poster-activity-step-label">{step.label}</span>
                <span className="sr-only">{labels[step.status]}</span>
                {step.detail && <div className="poster-activity-step-detail">{step.detail}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
