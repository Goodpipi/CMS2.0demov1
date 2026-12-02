import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BookOpen, X } from 'lucide-react';
import { TaskCitationContext } from '@/lib/taskCitationContext';
import { citationMatchesItem, taskLiteratureItems } from '@/lib/literatureCite';
import { createPortal } from 'react-dom';
import type { OutlineBulletEvidence, OutlineRefImage } from '@/types/content';
import type { StorylineComplianceIssue } from '@/lib/storylineCompliance';
import { evidenceStatusLabel } from '@/lib/outlineEvidence';
import { ComplianceHighlightedText } from './ComplianceNoteCard';

export function OutlineFieldHeader({
  label,
  icon,
  showAi,
  aiActive,
  onAi,
}: {
  label: string;
  icon?: ReactNode;
  showAi?: boolean;
  aiActive?: boolean;
  onAi?: () => void;
}) {
  return (
    <div className="ppt-page-field-head">
      {showAi && onAi ? (
        <button
          data-action="secondary"
          type="button"
          aria-expanded={aiActive}
          className={`ppt-page-ai-btn ${aiActive ? 'is-active' : ''}`}
          onClick={onAi}
        >
          AI修改
        </button>
      ) : null}
      <span>{icon}{label}</span>
    </div>
  );
}

export function OutlineAiPrompt({
  value,
  placeholder,
  onChange,
  onSubmit,
  onCancel,
  extra,
}: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  /** 显示在操作区左侧的附加按钮，例如撤销 */
  extra?: ReactNode;
}) {
  return (
    <div className="outline-ai-prompt">
      <textarea
        className="outline-ai-prompt-input"
        value={value}
        placeholder={placeholder}
        autoFocus
        rows={3}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="outline-ai-prompt-actions">
        {extra ? <div className="outline-ai-prompt-extra">{extra}</div> : null}
        <button data-action="quiet" type="button" className="btn" onClick={onCancel}>
          取消
        </button>
        <button data-action="secondary" type="button" className="btn" disabled={!value.trim()} onClick={onSubmit}>
          按此修改
        </button>
      </div>
    </div>
  );
}

export function OutlineManualCiteImageForm({
  onCancel,
  onAdd,
}: {
  onCancel: () => void;
  onAdd: (input: { url: string; caption: string; source: string }) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [caption, setCaption] = useState('');
  const [source, setSource] = useState('');

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setUrl(String(reader.result || ''));
      setFileName(file.name);
      setCaption((prev) => prev.trim() || file.name.replace(/\.[^.]+$/, ''));
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const canSubmit = Boolean(url && caption.trim() && source.trim());

  return (
    <div className="outline-manual-image-form">
      <strong>手动添加引用图片／截图</strong>
      <label className="ppt-page-field">
        <span>引用图片或截图</span>
        <div className="outline-manual-image-upload">
          <button data-action="secondary" type="button" className="btn" onClick={() => fileRef.current?.click()}>
            {url ? '重新选择图片' : '上传图片／截图'}
          </button>
          <em>{fileName || '请上传图片或截图'}</em>
        </div>
        {url ? <img className="outline-manual-image-preview" src={url} alt={caption || '待添加引用图'} /> : null}
        <input ref={fileRef} type="file" hidden accept="image/*" onChange={handleFile} />
      </label>
      <label className="ppt-page-field">
        <span>图片说明</span>
        <input
          className="input"
          value={caption}
          placeholder="请填写图片说明"
          onChange={(event) => setCaption(event.target.value)}
        />
      </label>
      <label className="ppt-page-field">
        <span>参考文献来源</span>
        <input
          className="input"
          value={source}
          placeholder="例如：Lancet Diabetes Endocrinol, 2024, 12(6): 412-418."
          onChange={(event) => setSource(event.target.value)}
        />
      </label>
      <div className="outline-ai-prompt-actions">
        <button data-action="quiet" type="button" className="btn" onClick={onCancel}>
          取消
        </button>
        <button
          data-action="secondary"
          type="button"
          className="btn"
          disabled={!canSubmit}
          onClick={() => onAdd({ url, caption: caption.trim(), source: source.trim() })}
        >
          添加到本页
        </button>
      </div>
    </div>
  );
}

interface OutlinePageEditModalProps {
  open: boolean;
  title?: string;
  placeholder?: string;
  onCancel: () => void;
  onConfirm: (instruction: string) => void;
}

export function citeEntries(cites?: number[], quotes?: string[]): { num: number; quote: string }[] {
  const seen = new Set<number>();
  const entries: { num: number; quote: string }[] = [];
  (cites || []).forEach((num, index) => {
    if (!Number.isFinite(num) || num <= 0 || seen.has(num)) return;
    seen.add(num);
    entries.push({ num, quote: (quotes?.[index] || '').trim() });
  });
  return entries;
}

function OutlineCiteSourceCard({
  entries,
  references,
  viewpoint,
  anchor,
  onClose,
}: {
  entries: { num: number; quote: string }[];
  references: string[];
  viewpoint?: string;
  anchor: HTMLButtonElement;
  onClose: () => void;
}) {
  const { library, openMaterial } = useContext(TaskCitationContext);
  const items = taskLiteratureItems(library);
  const cardRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ top: 8, left: 8 });
  const host = anchor.closest('.ppt-page-card');
  const fixed = !host;

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || !anchor.isConnected) return;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const cardHeight = card.offsetHeight;
      const cardWidth = card.offsetWidth;
      if (host instanceof HTMLElement) {
        const hostRect = host.getBoundingClientRect();
        const below = rect.bottom - hostRect.top + 8;
        const above = rect.top - hostRect.top - cardHeight - 8;
        const fitsBelow = rect.bottom + 8 + cardHeight < window.innerHeight - 24 && below + cardHeight < hostRect.height - 8;
        const top = fitsBelow ? Math.max(8, below) : Math.max(8, above);
        const left = Math.max(8, Math.min(rect.left - hostRect.left, hostRect.width - cardWidth - 8));
        setStyle({ top, left });
        return;
      }
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - cardWidth - 8));
      const below = rect.bottom + 8;
      const top = below + cardHeight < window.innerHeight - 8 ? below : Math.max(8, rect.top - cardHeight - 8);
      setStyle({ top, left });
    };
    place();
    card.querySelector('button')?.focus({ preventScroll: true });
    const observed = host instanceof HTMLElement ? host : document.documentElement;
    const observer = new ResizeObserver(place);
    observer.observe(observed);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [anchor, host, entries, viewpoint]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      const target = event.target;
      if (cardRef.current?.contains(target as Node)) return;
      if (target instanceof Node && anchor.contains(target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [anchor, onClose]);

  const card = (
    <div
      ref={cardRef}
      className={`storyline-compliance-card outline-cite-card${fixed ? ' is-fixed' : ''}`}
      role="dialog"
      aria-label="引用来源"
      style={style}
    >
      <header>
        <BookOpen size={18} strokeWidth={1.8} aria-hidden="true" />
        <strong>引用来源</strong>
        <button type="button" data-action="quiet" data-icon-only aria-label="关闭" onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </header>
      <dl>
        {viewpoint ? (
          <div>
            <dt>对应内容</dt>
            <dd>{viewpoint}</dd>
          </div>
        ) : null}
        {entries.map(({ num, quote }) => {
          const source = references[num - 1]?.trim();
          const matches = source ? items.filter((item) => citationMatchesItem(source, item)) : [];
          const item = matches.length === 1 ? matches[0] : undefined;
          return (
            <div key={num}>
              <dt>[{num}]</dt>
              <dd>
                <span className="outline-cite-source-name">{source || '未找到对应参考文献'}</span>
                {item && openMaterial ? (
                  <button data-action="secondary" type="button" className="btn" onClick={() => {
                    onClose();
                    openMaterial(item);
                  }}>查看任务素材</button>
                ) : source?.includes('（待补充）') ? (
                  <span className="outline-cite-pending">尚未关联参考文献 · 待核实</span>
                ) : null}
                {quote ? <span className="storyline-compliance-quote">“{quote}”</span> : null}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );

  return createPortal(card, host instanceof HTMLElement ? host : document.body);
}

export function OutlineCiteMarks({
  cites,
  quotes,
  references,
  viewpoint,
}: {
  cites?: number[];
  quotes?: string[];
  references?: string[];
  viewpoint?: string;
}) {
  const entries = citeEntries(cites, quotes);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  if (!entries.length) return null;
  const label = `查看引用来源 ${entries.map((entry) => entry.num).join('、')}`;
  return (
    <>
      {references ? (
        <button
          ref={anchorRef}
          type="button"
          className="outline-cite"
          aria-label={label}
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((current) => !current);
          }}
        >
          {entries.map((entry) => entry.num).join(',')}
        </button>
      ) : (
        <sup className="outline-cite" aria-label={`参考文献 ${entries.map((entry) => entry.num).join('、')}`}>
          {entries.map((entry) => entry.num).join(',')}
        </sup>
      )}
      {open && references && anchorRef.current ? (
        <OutlineCiteSourceCard
          entries={entries}
          references={references}
          viewpoint={viewpoint}
          anchor={anchorRef.current}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

export function OutlineStaticField({
  label,
  value,
  empty = '暂无',
  cites,
  showAi,
  aiActive,
  onAi,
  aiPrompt,
}: {
  label: string;
  value?: string;
  empty?: string;
  cites?: number[];
  showAi?: boolean;
  aiActive?: boolean;
  onAi?: () => void;
  aiPrompt?: ReactNode;
}) {
  const text = (value || '').trim();
  return (
    <div className={`ppt-page-field ${aiActive ? 'is-ai-active' : ''}`}>
      <OutlineFieldHeader label={label} showAi={showAi} aiActive={aiActive} onAi={onAi} />
      <div className={`ppt-page-static ${text ? '' : 'is-empty'}`}>
        {text ? (
          <>
            {text}
            <OutlineCiteMarks cites={cites} />
          </>
        ) : (
          empty
        )}
      </div>
      {aiPrompt}
    </div>
  );
}

function EvidenceMark({ evidence }: { evidence: OutlineBulletEvidence }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<{ top: number; left: number; below: boolean } | null>(null);
  const status = evidenceStatusLabel(evidence);

  const show = () => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const below = rect.top < 96;
    setTip({
      top: below ? rect.bottom : rect.top,
      left: rect.left + rect.width / 2,
      below,
    });
  };

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [tip]);

  return (
    <>
      <span
        ref={ref}
        className={`evidence-dot-hit ${evidence.edited ? 'is-edited' : `is-${evidence.level}`}`}
        tabIndex={0}
        role="img"
        aria-label={`${status}。${evidence.summary}`}
        onMouseEnter={show}
        onMouseLeave={() => setTip(null)}
        onFocus={show}
        onBlur={() => setTip(null)}
      >
        <span className="evidence-dot" />
      </span>
      {tip
        ? createPortal(
            <div
              className={`evidence-tip ${tip.below ? 'is-below' : ''}`}
              style={{ top: tip.top, left: tip.left }}
              role="tooltip"
            >
              <strong>{status}</strong>
              <p>{evidence.summary}</p>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

export function OutlineStaticList({
  label,
  icon,
  items,
  empty = '暂无',
  itemCites,
  itemQuotes,
  references,
  itemEvidence,
  numbered = true,
  showAi,
  aiActive,
  onAi,
  aiPrompt,
  markCompliance = false,
  activeComplianceId = null,
  onOpenCompliance,
}: {
  label: string;
  icon?: ReactNode;
  items?: string[];
  empty?: string;
  itemCites?: number[][];
  /** 与 itemCites 对齐，每条引用对应的文献原文 */
  itemQuotes?: string[][];
  /** 传入后，核心内容角标可点击并查看对应引用来源 */
  references?: string[];
  /** 与 items 对齐。有值时在正文前显示循证可信度圆点 */
  itemEvidence?: Array<OutlineBulletEvidence | undefined>;
  numbered?: boolean;
  showAi?: boolean;
  aiActive?: boolean;
  onAi?: () => void;
  aiPrompt?: ReactNode;
  markCompliance?: boolean;
  activeComplianceId?: string | null;
  onOpenCompliance?: (issue: StorylineComplianceIssue, anchor: HTMLButtonElement) => void;
}) {
  const entries = (items || [])
    .map((item, index) => ({ text: item.trim(), index }))
    .filter((entry) => entry.text);
  const showEvidence = entries.some((entry) => itemEvidence?.[entry.index]);
  const ListTag = numbered ? 'ol' : 'ul';
  return (
    <div className={`ppt-page-field ${aiActive ? 'is-ai-active' : ''}`}>
      <OutlineFieldHeader label={label} icon={icon} showAi={showAi} aiActive={aiActive} onAi={onAi} />
      {entries.length ? (
        <ListTag className={`ppt-page-static-list ${numbered ? 'is-numbered' : 'is-plain'} ${showEvidence ? 'has-evidence' : ''}`}>
          {entries.map((entry) => (
            <li key={`${entry.index}-${entry.text}`}>
              {numbered ? <span className="outline-ref-num">{entry.index + 1}</span> : null}
              {itemEvidence?.[entry.index] ? <EvidenceMark evidence={itemEvidence[entry.index]!} /> : null}
              <span className="outline-ref-text" {...(markCompliance ? { 'data-i18n-skip': '' } : {})}>
                {markCompliance && onOpenCompliance ? (
                  <ComplianceHighlightedText
                    text={entry.text}
                    activeIssueId={activeComplianceId}
                    onOpen={onOpenCompliance}
                  />
                ) : (
                  entry.text
                )}
                <OutlineCiteMarks
                  cites={itemCites?.[entry.index]}
                  quotes={itemQuotes?.[entry.index]}
                  references={references}
                  viewpoint={entry.text}
                />
              </span>
            </li>
          ))}
        </ListTag>
      ) : (
        <div className="ppt-page-static is-empty">{empty}</div>
      )}
      {aiPrompt}
    </div>
  );
}

export function OutlineReferencedImages({
  label = '引用图片',
  icon,
  images,
  empty = '暂无引用图片',
  references,
  action,
  onRemove,
}: {
  label?: string;
  icon?: ReactNode;
  images?: OutlineRefImage[];
  references?: string[];
  empty?: string;
  action?: ReactNode;
  onRemove?: (index: number) => void;
}) {
  const list = (images || []).filter((item) => item.url);
  const [preview, setPreview] = useState<OutlineRefImage | null>(null);
  useEffect(() => {
    if (!preview) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview]);
  return (
    <div className="ppt-page-field">
      <div className="ppt-page-field-head">
        <span>{icon}{label}</span>
      </div>
      {list.length ? (
        <div className="outline-ref-images">
          {list.map((item, index) => (
            <figure key={`${item.url}-${index}`} className="outline-ref-image">
              <button
                type="button"
                className="outline-ref-image-open"
                aria-label={`查看大图${item.caption ? `：${item.caption}` : ''}`}
                onClick={() => setPreview(item)}
              >
                <img src={item.url} alt="" />
              </button>
              {onRemove ? (
                <button
                  data-action="danger"
                  data-icon-only
                  type="button"
                  className="outline-ref-image-remove"
                  aria-label={`删除引用图片${item.caption ? `：${item.caption}` : ''}`}
                  title="删除引用图片"
                  onClick={() => onRemove(index)}
                >
                  ×
                </button>
              ) : null}
              {item.caption || item.cites?.length ? (
                <figcaption>
                  {item.caption}
                  <OutlineCiteMarks cites={item.cites} references={references} viewpoint={item.caption} />
                </figcaption>
              ) : null}
            </figure>
          ))}
        </div>
      ) : (
        <div className="ppt-page-static is-empty">{empty}</div>
      )}
      {action}
      {preview ? createPortal(
        <div className="modal-bg show outline-ref-preview-bg" onClick={() => setPreview(null)}>
          <div
            className="outline-ref-preview"
            role="dialog"
            aria-modal="true"
            aria-label={preview.caption || '图片预览'}
            onClick={(event) => event.stopPropagation()}
          >
            <img src={preview.url} alt={preview.alt || preview.caption || '引用图片'} />
            <button type="button" className="outline-ref-preview-close" aria-label="关闭预览" onClick={() => setPreview(null)}>
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export function OutlinePageEditModal({
  open,
  title = '请告知AI您想如何修改本页大纲',
  placeholder = '例如：把核心结论提前，并补充一条随访建议',
  onCancel,
  onConfirm,
}: OutlinePageEditModalProps) {
  const [instruction, setInstruction] = useState('');

  useEffect(() => {
    if (open) setInstruction('');
  }, [open]);

  if (!open) return null;

  const trimmed = instruction.trim();

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if ((event.target as HTMLElement).classList.contains('modal-bg')) onCancel();
      }}
    >
      <div
        className="modal confirm-modal outline-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="outline-edit-title"
      >
        <h3 id="outline-edit-title">{title}</h3>
        <textarea
          className="outline-edit-input"
          value={instruction}
          placeholder={placeholder}
          autoFocus
          onChange={(event) => setInstruction(event.target.value)}
        />
        <div className="quick-row confirm-modal-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button
            data-action="primary"
            type="button"
            className="btn primary"
            disabled={!trimmed}
            onClick={() => onConfirm(trimmed)}
          >
            确定
          </button>
        </div>
      </div>
    </div>
  );
}
