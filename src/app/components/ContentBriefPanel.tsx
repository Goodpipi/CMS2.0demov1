import { LiteratureRecommendButton } from './literatureUi';
import { NextStepButton } from '@/app/components/NextStepButton';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, FileUp, Info, RotateCcw, Upload } from 'lucide-react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/app/components/ui/tooltip';
import { briefFieldsFor, type ContentBriefFieldDef, type ContentBriefVariant } from '@/lib/contentBrief';
import {
  briefWithScenarioTemplate,
  findBriefScenarioPreset,
  isBriefTemplatePristine,
} from '@/lib/briefScenarioPresets';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import { GenerateLangSelect } from '@/app/components/GenerateLangSelect';
import '@/styles/brief-flow.css';
import { getLang, subscribeLang, type Lang } from '@/lib/i18n';
import type { ContentBrief } from '@/types/content';
const BRIEF_FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.svg,.txt,.md';
const PPT_FILE_ACCEPT =
  '.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation';

export type DeckCreateMode = 'new' | 'edit';

export function BriefUploadButton({ onFiles, hint }: { onFiles: (files: File[]) => void; hint?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <span className="brief-upload-wrap">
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
      {hint ? (
        <span className="brief-upload-info" tabIndex={0} aria-label={hint}>
          <Info size={10} strokeWidth={2.4} aria-hidden />
          <span className="brief-upload-info-tip" role="tooltip">{hint}</span>
        </span>
      ) : null}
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
    </span>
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
  onRecommendLiterature?: () => void;
  onNext: () => void;
  variant?: ContentBriefVariant;
  hiddenFields?: readonly (keyof ContentBrief)[];
  /** 仅英文界面隐藏，中文界面仍展示 */
  englishHiddenFields?: readonly (keyof ContentBrief)[];
  nextLabel?: string;
  targetMaterials?: BriefTargetMaterial[];
  onUploadTargetMaterials?: (files: File[]) => void;
  onRemoveTargetMaterial?: (id: number) => void;
  /** 演示文稿：标题改为滑动开关「新建幻灯 / 编辑已有幻灯」 */
  createTaskSwitch?: boolean;
  deckCreateMode?: DeckCreateMode;
  onDeckCreateModeChange?: (mode: DeckCreateMode) => void;
  onOpenExistingPpt?: (file: File) => void;
  onNotify?: (message: string) => void;
  /** 传入后，在「生成故事线」按钮旁展示生成语言选择器 */
  storylineLang?: Lang;
  onStorylineLangChange?: (lang: Lang) => void;
}

export function ContentBriefPanel({
  brief,
  onChange,
  onUploadFiles,
  onRecommendLiterature,
  onNext,
  variant = 'default',
  hiddenFields = [],
  englishHiddenFields = [],
  nextLabel,
  targetMaterials = [],
  onUploadTargetMaterials,
  onRemoveTargetMaterial,
  createTaskSwitch = false,
  deckCreateMode = 'new',
  onDeckCreateModeChange,
  onOpenExistingPpt,
  onNotify,
  storylineLang,
  onStorylineLangChange,
}: ContentBriefPanelProps) {
  const evidence = variant === 'evidence';
  const [lang, setLang] = useState(getLang);
  useEffect(() => subscribeLang(setLang), []);
  const fields = briefFieldsFor(variant, [
    ...hiddenFields,
    ...(lang === 'en' ? englishHiddenFields : []),
  ]);
  const targetFileRef = useRef<HTMLInputElement>(null);
  const pptFileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const groupId = useId();
  const [attempted, setAttempted] = useState(false);
  const required = fields.filter((field) => field.required);
  const optional = fields.filter((field) => !field.required);
  const populated = optional.filter(({ key }) => brief[key]?.trim()).length;
  const editExisting = createTaskSwitch && deckCreateMode === 'edit';
  const [reapplyTarget, setReapplyTarget] = useState<string | null>(null);
  const applyFieldChange = (key: keyof ContentBrief, value: string) => {
    if (key === 'scenario' && variant === 'default') {
      if (isBriefTemplatePristine(brief)) {
        onChange(briefWithScenarioTemplate(value, brief));
        return;
      }
      onChange({ ...brief, scenario: value });
      if (value !== brief.scenario) onNotify?.('已切换场景，原有内容已保留。如需更新，请点击『重新应用模板』');
      return;
    }
    onChange({ ...brief, [key]: value });
  };

  const fieldInput = ({ key, label, required: mandatory, multiline, options }: ContentBriefFieldDef) => {
    const invalid = attempted && mandatory && !brief[key]?.trim();
    const id = groupId + key;
    const props = {
      id, name: key, required: mandatory, value: brief[key] || '',
      'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? id + '-error' : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        applyFieldChange(key, e.target.value),
    };
    const scenarioMenu = key === 'scenario' && variant === 'default';
    return <div key={key} className={`content-brief-field${key === 'scenario' ? ' is-scenario-lead' : ''}`}>
      <label htmlFor={id}>{label}{mandatory && <em className="content-brief-required" aria-hidden>*</em>}</label>
      {options && scenarioMenu ? <ScenarioSelect
        id={id}
        name={key}
        value={brief[key] || ''}
        options={options}
        invalid={invalid}
        describedBy={invalid ? id + '-error' : undefined}
        onSelect={(value) => applyFieldChange(key, value)}
        onReapply={setReapplyTarget}
      /> : options ? <select {...props} className="input content-brief-select">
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
        if (editExisting) return;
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
            {createTaskSwitch ? (
              <div
                className="deck-create-switch"
                data-mode={deckCreateMode}
                role="tablist"
                aria-label="创建任务"
              >
                <span className="deck-create-switch-thumb" aria-hidden />
                <button
                  type="button"
                  role="tab"
                  aria-selected={deckCreateMode === 'new'}
                  className={deckCreateMode === 'new' ? 'is-on' : undefined}
                  onClick={() => onDeckCreateModeChange?.('new')}
                >
                  新建幻灯
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={deckCreateMode === 'edit'}
                  className={deckCreateMode === 'edit' ? 'is-on' : undefined}
                  onClick={() => onDeckCreateModeChange?.('edit')}
                >
                  编辑已有幻灯
                </button>
              </div>
            ) : (
              <h1>任务提案</h1>
            )}
          </div>
          {((!evidence && !editExisting) || onRecommendLiterature) && (
            <div className="content-brief-title-tools">
              {!evidence && !editExisting && (
                <BriefUploadButton
                  onFiles={onUploadFiles}
                  hint="上传任务提案文件，智能解析后自动填入下方字段"
                />
              )}
              {onRecommendLiterature && <LiteratureRecommendButton onClick={onRecommendLiterature} />}
            </div>
          )}
        </div>
        {editExisting ? (
          <div className="brief-fields-scroll">
            <button
              type="button"
              className="deck-ppt-upload-card"
              onClick={() => pptFileRef.current?.click()}
            >
              <span className="deck-ppt-upload-icon" aria-hidden>
                <FileUp size={22} strokeWidth={1.75} />
              </span>
              <strong>选择已有 PPT</strong>
              <span>点击打开本地幻灯文件，进入编辑环节</span>
            </button>
            <input
              ref={pptFileRef}
              type="file"
              hidden
              accept={PPT_FILE_ACCEPT}
              aria-label="选择已有 PPT"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onOpenExistingPpt?.(file);
                event.target.value = '';
              }}
            />
          </div>
        ) : (
          <div className="brief-fields-scroll">
            <div className="brief-input-grid">
              <div className="brief-short-row brief-lead-row">
                {required
                  .filter((field) =>
                    variant === 'default'
                      ? field.key === 'scenario' || field.key === 'audience'
                      : !field.multiline
                  )
                  .map(fieldInput)}
              </div>
              {variant === 'default' ? (
                <div className="brief-short-row">
                  {required
                    .filter((field) => !field.multiline && field.key !== 'scenario' && field.key !== 'audience')
                    .map(fieldInput)}
                </div>
              ) : null}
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
        )}
      </form>
      {!editExisting ? (
        <div className="stage-dock">
          {storylineLang && onStorylineLangChange && !evidence && !nextLabel ? (
            <GenerateLangSelect value={storylineLang} onChange={onStorylineLangChange} label="故事线生成语言" />
          ) : null}
          <NextStepButton type="submit" form={groupId}>
            {nextLabel ?? (evidence ? '生成详细大纲' : '生成故事线')}
          </NextStepButton>
        </div>
      ) : null}
      {reapplyTarget ? createPortal(<ConfirmModal
        open
        title="重新应用模板"
        message={`重新应用『${reapplyTarget}』模板将覆盖当前任务提案中已填写的内容，是否继续？`}
        confirmLabel="确认覆盖"
        cancelLabel="取消"
        danger
        preferredAction="cancel"
        onConfirm={() => {
          setReapplyTarget(null);
          onChange(briefWithScenarioTemplate(reapplyTarget, brief));
        }}
        onCancel={() => setReapplyTarget(null)}
      />, document.body) : null}
    </div>
  );
}

function ScenarioSelect({
  id,
  name,
  value,
  options,
  invalid,
  describedBy,
  onSelect,
  onReapply,
}: {
  id: string;
  name: string;
  value: string;
  options: readonly string[];
  invalid: boolean;
  describedBy?: string;
  onSelect: (value: string) => void;
  onReapply: (scenario: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const items = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          name={name}
          type="button"
          className="input content-brief-select scenario-select-trigger"
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          data-placeholder={value ? undefined : ''}
        >
          <span>{value || '请选择'}</span>
          <ChevronDown size={16} strokeWidth={1.9} aria-hidden />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          className="scenario-select-menu"
          align="start"
          sideOffset={4}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <ul role="listbox" aria-label="场景">
            {items.map((option) => {
              const selected = option === value;
              const hasTemplate = Boolean(findBriefScenarioPreset(option));
              return (
                <li key={option} className={selected ? 'is-selected' : undefined}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className="scenario-select-option"
                    onClick={() => {
                      setOpen(false);
                      if (!selected) onSelect(option);
                    }}
                  >
                    <span>{option}</span>
                    {selected ? <Check size={14} strokeWidth={2.2} aria-hidden /> : null}
                  </button>
                  {hasTemplate ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className="scenario-select-reapply"
                          aria-label={`重新应用『${option}』模板`}
                          onClick={() => {
                            setOpen(false);
                            onReapply(option);
                          }}
                        >
                          <RotateCcw size={14} strokeWidth={2} aria-hidden />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right" style={{ zIndex: 1001 }}>重新应用模板</TooltipContent>
                    </Tooltip>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
