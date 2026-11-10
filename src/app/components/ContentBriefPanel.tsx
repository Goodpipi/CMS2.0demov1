import { useEffect, useRef, useState } from 'react';
import { briefFieldsFor, type ContentBriefVariant } from '@/lib/contentBrief';
import { getLang, subscribeLang } from '@/lib/i18n';
import type { ContentBrief } from '@/types/content';

export interface BriefTargetMaterial {
  id: number;
  name: string;
  pending: boolean;
}

interface ContentBriefPanelProps {
  brief: ContentBrief;
  onChange: (brief: ContentBrief) => void;
  onUpload: () => void;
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
  onUpload,
  onRecommendLiterature,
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

  return (
    <div className="workspace-surface-panel content-brief-panel">
      <div className="topic-insight-title-row">
        <div className="content-brief-title-heading">
          <h1>任务提案</h1>
          {evidence ? null : (
            <div className="content-brief-title-tools">
              <button type="button" className="btn green" onClick={onRecommendLiterature}>
                相关文献推荐
              </button>
              <button type="button" className="btn blue" onClick={onUpload}>
                上传任务提案
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn primary topic-insight-copy-btn" onClick={onNext}>
          {nextLabel ?? (evidence ? '生成详细大纲' : '下一步：生成故事线/大纲')}
        </button>
      </div>
      <div className="content-brief-fields">
        {fields.map(({ key, label, required, multiline, rows, options, wide }) => (
          <label
            key={key}
            className={multiline || wide ? 'content-brief-field is-wide' : 'content-brief-field'}
          >
            <span>
              {label}
              {required ? <em className="content-brief-required">*</em> : null}
            </span>
            {options ? (
              <select
                className="input content-brief-select"
                value={brief[key] ?? ''}
                onChange={(event) => onChange({ ...brief, [key]: event.target.value })}
              >
                <option value="">请选择{label}</option>
                {brief[key] && !options.includes(brief[key]) ? (
                  <option value={brief[key]}>{brief[key]}</option>
                ) : null}
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : multiline ? (
              <textarea
                className="input content-brief-textarea"
                value={brief[key] ?? ''}
                rows={rows ?? 3}
                placeholder={`请输入${label}`}
                onChange={(event) => onChange({ ...brief, [key]: event.target.value })}
              />
            ) : (
              <input
                className="input"
                value={brief[key] ?? ''}
                placeholder={`请输入${label}`}
                onChange={(event) => onChange({ ...brief, [key]: event.target.value })}
              />
            )}
          </label>
        ))}
        {onUploadTargetMaterials ? (
          <div className="content-brief-field is-wide content-brief-target-upload">
            <span>目标解读材料</span>
            <p className="content-brief-target-hint">上传指南、文献或研究原文。解析完成后自动归入左侧「目标解读材料」。</p>
            <button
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
  );
}
