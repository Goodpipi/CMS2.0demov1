import { Send } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { HomeBayTopNav } from '@/app/components/HomeBayTopNav';
import { HomeFormatGallery } from '@/app/components/HomeFormatGallery';
import type { HomeEntryIntent, HomeEntrySource, ProductFormat } from '@/app/components/homeGuide';
import { PromptTemplateEditor, SelectMenu } from '@/app/components/PromptTemplateEditor';
import {
  BRIEF_SCENE_OTHER,
  HOME_PROMPT_TEMPLATES,
  composeTemplateText,
  defaultTemplateValues,
  findPromptTemplate,
  type HomeTemplateSubmit,
} from '@/lib/homePromptTemplates';

export type HomePromoAction = {
  homeId: string;
  title: string;
  description: string;
  capability?: string;
  intent: HomeEntryIntent;
  prompt: string;
  art: 'case' | 'promo' | 'evidence' | 'poster' | 'insight' | 'more';
  mainStartsTask?: boolean;
  subentries?: {
    label: string;
    intent: HomeEntryIntent;
    source: HomeEntrySource;
    productFormat?: ProductFormat;
    entryLabel?: string;
  }[];
};

export type HomeSceneFilter = 'all' | HomePromoAction['homeId'];
export type HomeFormatFilter = 'all' | 'ppt' | 'post' | 'long' | 'poster' | 'kv' | 'video';

export const HOME_SCENE_FILTERS: { id: HomeSceneFilter; label: string }[] = [
  { id: 'all', label: '应用场景' },
  { id: 'case', label: '病例内容' },
  { id: 'promo', label: '医学与推广' },
  { id: 'evidence', label: '学术证据解读' },
  { id: 'poster', label: '会议物料' },
  { id: 'insight', label: '话题洞察' },
  { id: 'poster-plan', label: '海报与图片' },
  { id: 'video', label: '视频生成' },
];

export const HOME_FORMAT_FILTERS: { id: HomeFormatFilter; label: string }[] = [
  { id: 'all', label: '产物格式' },
  { id: 'ppt', label: 'PPT' },
  { id: 'post', label: '推文' },
  { id: 'long', label: '一图读懂' },
  { id: 'poster', label: '海报' },
  { id: 'kv', label: '主KV' },
  { id: 'video', label: '视频' },
];

export type HomeFormatEntry = {
  label: string;
  intent: HomeEntryIntent;
  source: HomeEntrySource;
  productFormat?: ProductFormat;
  entryLabel?: string;
};

export type HomeFormatCard = {
  id: string;
  title: string;
  description: string;
  art: HomePromoAction['art'] | 'mail' | 'deck' | 'article' | 'email' | 'image' | 'video' | 'meeting';
  comingSoon?: boolean;
  entries: HomeFormatEntry[];
};

/** 与文本框模态场景一致：医学与推广 / 病例 / 学术证据解读 */
function contentSceneEntries(
  intent: HomeEntryIntent,
  format: ProductFormat,
  formatName: string
): HomeFormatEntry[] {
  return [
    {
      label: '医学与推广',
      intent,
      source: 'promo',
      productFormat: format,
      entryLabel: `医学与推广${formatName}`,
    },
    {
      label: '病例',
      intent,
      source: 'case',
      productFormat: format,
      entryLabel: `病例${formatName}`,
    },
    {
      label: '学术证据解读',
      intent,
      source: 'evidence',
      productFormat: format,
      entryLabel: `学术证据解读${formatName}`,
    },
  ];
}

/** 一级卡片与文本框模态一一对应：演示文稿 / 推文 / 邮件 / 图片 / 视频 / 话题洞察 */
export const HOME_FORMAT_CARDS: HomeFormatCard[] = [
  {
    id: 'deck',
    title: '演示文稿',
    description: '按场景生成医学演示文稿',
    art: 'deck',
    entries: [
      ...contentSceneEntries('ppt', 'PPT', '演示文稿'),
      {
        label: '会议物料',
        intent: 'visual',
        source: 'poster',
        productFormat: 'PPT',
        entryLabel: '会议物料',
      },
    ],
  },
  {
    id: 'article',
    title: '推文',
    description: '按场景生成医学推文',
    art: 'article',
    entries: contentSceneEntries('copy', '推文', '推文'),
  },
  {
    id: 'email',
    title: '邮件',
    description: '医生沟通与随访邮件',
    art: 'email',
    comingSoon: true,
    entries: contentSceneEntries('copy', '推文', '邮件'),
  },
  {
    id: 'image',
    title: '图片',
    description: '一图读懂、海报与会议物料',
    art: 'image',
    entries: [
      {
        label: '一图读懂',
        intent: 'visual',
        source: 'promo',
        productFormat: '长图',
        entryLabel: '一图读懂',
      },
      { label: '系列海报', intent: 'visual', source: 'poster-plan-b', entryLabel: '系列海报' },
      { label: '单张海报', intent: 'visual', source: 'insight', entryLabel: '单张海报' },
      { label: '会议物料', intent: 'visual', source: 'poster', entryLabel: '会议物料' },
    ],
  },
  {
    id: 'video',
    title: '视频',
    description: '患者教育与分镜视频',
    art: 'video',
    entries: [{ label: '视频生成', intent: 'video', source: 'more', entryLabel: '视频生成' }],
  },
  {
    id: 'insight',
    title: '话题洞察',
    description: '发现趋势，探索选题方向',
    art: 'insight',
    entries: [
      { label: '医学与推广', intent: 'insight', source: 'promo', entryLabel: '话题洞察' },
      { label: '病例', intent: 'insight', source: 'case', entryLabel: '话题洞察' },
      { label: '学术证据解读', intent: 'insight', source: 'evidence', entryLabel: '话题洞察' },
    ],
  },
];

export function homeEntryMatchesFormat(
  entry: { label: string; productFormat?: ProductFormat },
  format: HomeFormatFilter
): boolean {
  if (format === 'all') return true;
  if (format === 'ppt') return entry.productFormat === 'PPT' || /PPT|演示文稿/.test(entry.label);
  if (format === 'post') return entry.productFormat === '推文' || /推文|图文/.test(entry.label);
  if (format === 'long') return entry.productFormat === '长图' || /一图|长图|病例卡/.test(entry.label);
  if (format === 'poster') return /海报/.test(entry.label) && !/PPT/.test(entry.label);
  if (format === 'kv') return /主KV|主视觉/.test(entry.label);
  return /视频|分镜/.test(entry.label);
}

type HistorySession = { id: string; title: string; updatedAt: number; stageLabel?: string | null };
type HistoryCollect = { id: string; title: string; updatedAt: number; sessionId: string; stageLabel?: string | null };

type Props = {
  homeInput: string;
  onHomeInputChange: (value: string) => void;
  onStartFromInput: (payload?: HomeTemplateSubmit | string) => void;
  onAddAttachment: () => void;
  attachments: { id: number; title: string }[];
  onRemoveAttachment: (id: number) => void;
  onOpenBrandKb: () => void;
  onOpenAssets: () => void;
  onOpenLibrary: () => void;
  onOpenAdmin: () => void;
  canOpenAdmin: boolean;
  newTask: (
    prompt: string,
    intent: HomeEntryIntent,
    source?: HomeEntrySource,
    extras?: { productFormat?: ProductFormat; entryLabel?: string }
  ) => void;
  historyTab: 'generate' | 'collect';
  onHistoryTab: (tab: 'generate' | 'collect') => void;
  historySearch: string;
  onHistorySearch: (value: string) => void;
  sessions: HistorySession[];
  collects: HistoryCollect[];
  currentSessionId: string | null;
  onOpenSession: (id: string) => void;
  onOpenCollect: (id: string, sessionId: string) => void;
  accountSlot?: ReactNode;
  userName?: string;
};

export function HomePromoLayout({
  homeInput,
  onHomeInputChange,
  onStartFromInput,
  onAddAttachment,
  attachments,
  onRemoveAttachment,
  onOpenBrandKb,
  onOpenAssets,
  onOpenLibrary,
  onOpenAdmin,
  canOpenAdmin,
  newTask,
  historyTab,
  onHistoryTab,
  historySearch,
  onHistorySearch,
  sessions,
  collects,
  currentSessionId,
  onOpenSession,
  onOpenCollect,
  accountSlot,
  userName = '小张',
}: Props) {
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});
  const [templateExtra, setTemplateExtra] = useState('');
  const template = findPromptTemplate(templateId);

  useEffect(() => {
    if (!homeInput && templateId) {
      setTemplateId(null);
      setTemplateExtra('');
    }
  }, [homeInput, templateId]);

  const chooseTemplate = (id: string) => {
    const next = findPromptTemplate(id);
    if (!next) return;
    const values = defaultTemplateValues(next);
    setTemplateId(next.id);
    setTemplateValues(values);
    setTemplateExtra('');
    onHomeInputChange(composeTemplateText(next, values));
  };

  const changeTemplateValue = (key: string, value: string) => {
    if (!template) return;
    const values = { ...templateValues, [key]: value };
    setTemplateValues(values);
    onHomeInputChange(composeTemplateText(template, values, templateExtra));

    // 演示文稿：选中预设场景后直接进入提案页；「其他」只写入文本框，等用户点发送
    if (
      template.id === 'deck' &&
      key === 'briefScene' &&
      value &&
      value !== BRIEF_SCENE_OTHER &&
      values.product &&
      values.direction
    ) {
      onStartFromInput({
        productId: values.product,
        templateId: template.id,
        scene: values.direction,
        briefScene: value,
        extra: templateExtra,
      });
    }
  };

  const changeTemplateExtra = (value: string) => {
    if (!template) return;
    setTemplateExtra(value);
    onHomeInputChange(composeTemplateText(template, templateValues, value));
  };

  const submitInput = () => {
    if (!template) return;
    if (template.id === 'deck') {
      if (!templateValues.direction || !templateValues.briefScene) return;
      onStartFromInput({
        productId: templateValues.product,
        templateId: template.id,
        scene: templateValues.direction,
        briefScene: templateValues.briefScene,
        extra: templateExtra,
      });
      return;
    }
    onStartFromInput({
      productId: templateValues.product,
      templateId: template.id,
      scene: templateValues.scene,
      extra: templateExtra,
    });
  };

  const startEntry = (entry: HomeFormatEntry) => {
    newTask(entry.label, entry.intent, entry.source, {
      productFormat: entry.productFormat,
      entryLabel: entry.entryLabel ?? entry.label,
    });
  };

  return (
    <div className="home-bay home-bay-shell is-topnav">
      <div className="home-bay-stage">
        <div className="home-bay-chrome">
          <HomeBayTopNav
            onOpenBrandKb={onOpenBrandKb}
            onOpenAssets={onOpenAssets}
            onOpenLibrary={onOpenLibrary}
            onOpenAdmin={onOpenAdmin}
            canOpenAdmin={canOpenAdmin}
            historyTab={historyTab}
            onHistoryTab={onHistoryTab}
            historySearch={historySearch}
            onHistorySearch={onHistorySearch}
            sessions={sessions}
            collects={collects}
            currentSessionId={currentSessionId}
            onOpenSession={onOpenSession}
            onOpenCollect={onOpenCollect}
          />
          {accountSlot ? <div className="home-bay-chrome-account">{accountSlot}</div> : null}
        </div>

        <div className="home-bay-top">
          <div className="home-bay-top-main">
            <header className="home-bay-hero">
              <div className="home-bay-hero-copy">
                <p className="home-bay-hello">你好，{userName}</p>
                <h1>今天你有什么灵感？</h1>
                <p className="home-bay-lead">
                  用一句话开始任务，或通过卡片直接进入内容创作工作台
                </p>
              </div>
            </header>

            <section className="home-bay-compose" aria-label="开始创作">
              <div className="home-bay-prompt">
                <div className={`home-bay-prompt-box${template ? ' has-template' : ''}`}>
                  {template ? (
                    <PromptTemplateEditor
                      template={template}
                      values={templateValues}
                      extra={templateExtra}
                      onValueChange={changeTemplateValue}
                      onExtraChange={changeTemplateExtra}
                      onSubmit={submitInput}
                    />
                  ) : (
                    <textarea
                      value={homeInput}
                      rows={5}
                      onChange={(event) => onHomeInputChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                        }
                      }}
                      placeholder="请选择要生成的内容格式，并描述你的创作需求……"
                    />
                  )}
                  <div className="home-bay-prompt-tools">
                    <button
                      type="button"
                      data-action="quiet"
                      data-icon-only
                      className="home-bay-plus"
                      aria-label="添加附件"
                      title="添加附件"
                      onClick={onAddAttachment}
                    >
                      +
                    </button>
                    <div className="home-bay-prompt-tools-end">
                      <SelectMenu
                        options={HOME_PROMPT_TEMPLATES.map((item) => ({ value: item.id, label: item.label }))}
                        value={templateId ?? ''}
                        onChange={chooseTemplate}
                        ariaLabel="选择产物格式"
                        title="选择产物格式"
                        triggerClassName={`home-bay-modal${template ? ' is-active' : ''}`}
                      >
                        {template ? template.label : '产物格式'}
                      </SelectMenu>
                      <span className={`home-bay-send-wrap${template ? '' : ' is-blocked'}`}>
                        <button
                          type="button"
                          data-action="primary"
                          data-icon-only
                          className="home-bay-send"
                          aria-label={template ? '发送' : '请先选择内容格式'}
                          title={template ? '发送' : undefined}
                          disabled={!template}
                          onClick={submitInput}
                        >
                          <Send className="h-4 w-4" strokeWidth={2.4} />
                        </button>
                        {!template ? (
                          <span className="home-bay-send-tip" role="tooltip">
                            请先选择内容格式
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </div>
                {attachments.length > 0 && (
                  <div className="home-bay-files">
                    {attachments.map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        data-action="danger"
                        title={`移除附件：${file.title}`}
                        aria-label={`移除附件：${file.title}`}
                        onClick={() => onRemoveAttachment(file.id)}
                      >
                        {file.title} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          <img
            className="home-bay-hero-art"
            src="/home-creation-illustration.webp"
            alt=""
            width={768}
            height={512}
            decoding="async"
            draggable={false}
          />
        </div>

        <div className="home-bay-gallery-dock">
          <HomeFormatGallery onStartEntry={startEntry} />
        </div>
      </div>
    </div>
  );
}
