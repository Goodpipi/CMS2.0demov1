import type { LibraryItem } from '@/types/library';

interface Props {
  task: string;
  product?: string;
  audience?: string;
  content: string;
  references: LibraryItem[];
  checks: string[];
  reviews: string;
  submitted: boolean;
  onConfirm: () => void;
}

export function VeevaSubmissionPanel({ task, product, audience, content, references, checks, reviews, submitted, onConfirm }: Props) {
  const status = submitted ? '已完成演示提交' : '待确认提交';
  const referenceStatus = references.length ? `${references.length} 份有效素材` : '暂无有效引用';
  const checklist = [
    ['内容文件', content],
    ['素材引用', referenceStatus],
    ['合规检查记录', checks.join('、') || '尚未提交检查'],
    ['团队意见记录', reviews],
  ];
  const exportReport = () => {
    const lines = [
      'Veeva Vault 演示审计报告', task, status,
      ...(product ? [`产品　${product}`] : []),
      ...(audience ? [`受众　${audience}`] : []),
      ...checklist.map(([name, value]) => `${name}　${value}`),
      ...references.map((item) => `· ${item.title}（${item.cms ? 'CMS' : '本地'}）`),
    ];
    const url = URL.createObjectURL(new Blob(['\ufeff', lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Veeva-演示审计报告.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="flow-stage">
      <section className="detail-card workspace-surface-panel submission-package" aria-label="Veeva Vault 演示提交包">
        <div className="submission-heading">
          <h4>Veeva Vault 演示提交包</h4>
          <span className="submission-status" role="status">{status}</span>
        </div>
        <p className="small">示例编号 VV-2026-05821</p>
        <dl>
          {product && <><dt>产品</dt><dd>{product}</dd></>}
          {audience && <><dt>受众</dt><dd>{audience}</dd></>}
          {checklist.map(([name, value]) => (
            <div className="submission-check" key={name}>
              <dt>{name}</dt><dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <footer className="content-submit-actions stage-dock">
        <button data-action="secondary" type="button" className="btn soft" onClick={exportReport}>下载审计报告</button>
        <button data-action="primary" type="button" className="btn primary" disabled={submitted} onClick={onConfirm}>
          {submitted ? '已确认提交' : '确认提交'}
        </button>
      </footer>
    </div>
  );
}
