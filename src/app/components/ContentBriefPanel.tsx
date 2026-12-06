import { NextStepButton } from '@/app/components/NextStepButton';
import { useEffect, useId, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { briefFieldsFor, type ContentBriefFieldDef, type ContentBriefVariant } from '@/lib/contentBrief';
import '@/styles/brief-flow.css';
import { getLang, subscribeLang } from '@/lib/i18n';
import type { ContentBrief } from '@/types/content';

const BRIEF_FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.svg,.txt,.md';

export function BriefUploadButton({ onFiles }: { onFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        data-action="secondary"
        data-icon-only
        type="button"
        aria-label="上传任务提案"
        title="上传任务提案"
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} strokeWidth={1.85} aria-hidden />
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        accept={BRIEF_FILE_ACCEPT}
        aria-label="上传任务提案"
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          if (files.length) onFiles(files);
          event.target.value = '';
        }}
      />
    </>
  );
}

export interface BriefTargetMaterial {
  id: number;
  name: string;
  pending: boolean;
}

interface ContentBriefPanelProps {
  brief: ContentBrief;
  onChange: (brief: ContentBrief) => void;
  onUploadFiles: (files: File[]) => void;
  onRecommendLiterature: () => void;
  onNext: () => void;
  variant?: ContentBriefVariant;
  hiddenFields?: readonly (keyof ContentBrief)[];
  /** 仅英文界面隐藏，中文界面仍展示 */
  englishHiddenFields?: readonly (keyof ContentBrief)[];
  nextLabel?: string;
  targetMaterials?: BriefTargetMaterial[];
  onUploadTargetMaterials?: (files: File[]) => void;
  onRemoveTargetMaterial?: (id: number) => void;
}

export function ContentBriefPanel({
  brief,
  onChange,
  onUploadFiles,
  onNext,
  variant = 'default',
  hiddenFields = [],
  englishHiddenFields = [],
  nextLabel,
  targetMaterials = [],
  onUploadTargetMaterials,
  onRemoveTargetMaterial,
}: ContentBriefPanelProps) {
  const evidence = variant === 'evidence';
  const [lang, setLang] = useState(getLang);
  useEffect(() => subscribeLang(setLang), []);
  const fields = briefFieldsFor(variant, [
    ...hiddenFields,
    ...(lang === 'en' ? englishHiddenFields : []),
  ]);
  const targetFileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const groupId = useId();
  const [attempted, setAttempted] = useState(false);
  const required = fields.filter((field) => field.required);
  const optional = fields.filter((field) => !field.required);
  const populated = optional.filter(({ key }) => brief[key]?.trim()).length;
  const fieldInput = ({ key, label, required: mandatory, multiline, options }: ContentBriefFieldDef) => {
    const invalid = attempted && mandatory && !brief[key]?.trim();
    const id = groupId + key;
    const props = {
      id, name: key, required: mandatory, value: brief[key] || '',
      'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? id + '-error' : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        onChange({ ...brief, [key]: e.target.value }),
    };
    return <div key={key} className="content-brief-field">
      <label htmlFor={id}>{label}{mandatory && <em className="content-brief-required" aria-hidden>*</em>}</label>
      {options ? <select {...props} className="input content-brief-select">
        <option value="">请选择</option>
        {brief[key] && !options.includes(brief[key]) && <option>{brief[key]}</option>}
        {options.map((option) => <option key={option}>{option}</option>)}
      </select> : multiline ? <textarea {...props} className="input content-brief-textarea" rows={3}
        placeholder={key === 'goal' ? '希望受众看完后能了解或做到什么？' : key === 'keyMessage' ? '写下需要传达的关键结论' : undefined} /> :
        <input {...props} className="input" />}
      {invalid && <small className="brief-error" id={id + '-error'}>{`请填写${label}`}</small>}
    </div>;
  };

  return (
    <div className="flow-stage">
      <form id={groupId} ref={formRef} className="workspace-surface-panel content-brief-panel" noValidate onSubmit={(event) => {
        event.preventDefault();
        const missing = required.find(({ key }) => !brief[key]?.trim());
        if (missing) {
          setAttempted(true);
          formRef.current?.querySelector<HTMLElement>(`[name="${missing.key}"]`)?.focus();
          return;
        }
        onNext();
      }}>
        <div className="topic-insight-title-row">
          <div className="content-brief-title-heading">
            <h1>任务提案</h1>
          </div>
          {!evidence && (
            <div className="content-brief-title-tools">
              <BriefUploadButton onFiles={onUploadFiles} />
            </div>
          )}
        </div>
        <div className="brief-fields-scroll">
          <div className="brief-input-grid">
            <div className="brief-short-row">{required.filter((field) => !field.multiline).map(fieldInput)}</div>
            <div className="brief-long-row">{required.filter((field) => field.multiline).map(fieldInput)}</div>
            {optional.length > 0 && <details className="brief-optional" key={groupId}>
              <summary>补充信息{populated > 0 && <span>{`已填写 ${populated} 项`}</span>}</summary>
              <div className="brief-long-row">{optional.map(fieldInput)}</div>
            </details>}
          </div>
          <div className="content-brief-fields">
            {onUploadTargetMaterials ? (
              <div className="content-brief-field is-wide content-brief-target-upload">
                <span>目标解读材料</span>
                <p className="content-brief-target-hint">上传指南、文献或研究原文。解析完成后自动归入左侧「目标解读材料」。</p>
                <button
                  data-action="secondary"
                  type="button"
                  className="btn blue"
                  onClick={() => targetFileRef.current?.click()}
                >
                  上传目标解读材料
                </button>
                <input
                  ref={targetFileRef}
                  type="file"
                  className="hidden"
                  multiple
                  aria-label="上传目标解读材料"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
                  onChange={(event) => {
                    const files = Array.from(event.target.files || []);
                    if (files.length) onUploadTargetMaterials(files);
                    event.target.value = '';
                  }}
                />
                {targetMaterials.length ? (
                  <ul className="content-brief-target-list">
                    {targetMaterials.map((item) => (
                      <li key={item.id}>
                        <span>{item.name}</span>
                        <em>{item.pending ? '正在解析' : '已解析'}</em>
                        <button
                          data-action="danger"
                          type="button"
                          aria-label={`移除${item.name}`}
                          onClick={() => onRemoveTargetMaterial?.(item.id)}
                        >
                          移除
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </form>
      <div className="stage-dock">
        <NextStepButton type="submit" form={groupId}>
          {nextLabel ?? (evidence ? '生成详细大纲' : '生成故事线')}
        </NextStepButton>
      </div>
    </div>
  );
}
