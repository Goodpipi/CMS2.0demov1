import type { HomeEntrySource } from '@/app/components/homeGuide';
import type { ContentBrief } from '@/types/content';
import {
  buildContentFlowSteps,
  type ContentFlowEntry,
  type ContentFlowStep,
} from '@/lib/contentFlow';

export const UNCLASSIFIED_CATEGORY = '暂无分类';

/** 医学与推广内容 PPT 左侧素材栏中，尚未归入有效分类的文件 */
export const UNCATEGORIZED_CATEGORY = '未分类';

/** 这些指令会解析并引用已分类素材；未分类文件不参与 */
export function isUncategorizedGuardedCommand(raw: string): boolean {
  const text = raw.trim();
  const command = text.toLowerCase().replace(/\s+/g, '');
  if (
    text === '生成故事线' ||
    text === '生成故事线/大纲' ||
    text === '下一步：生成故事线' ||
    text === '下一步：生成故事线/大纲'
  ) {
    return true;
  }
  if (
    text === '生成PPT大纲' ||
    text === '先大纲后PPT' ||
    text === '下一步：生成页面脚本' ||
    /(生成|创建|制作).*ppt.*大纲/.test(command)
  ) {
    return true;
  }
  if (
    text === '生成PPT' ||
    text.toLowerCase() === '生成ppt' ||
    text === '直接生成PPT' ||
    text.includes('开始生成PPT') ||
    (/(生成|创建|制作).*ppt/.test(command) && !command.includes('大纲'))
  ) {
    return true;
  }
  return false;
}

/** 在工作台对话框发送这一句，就会确认场景和产物格式。场景、格式可以替换。 */
export const COMPOSER_CONFIRM_EXAMPLE = '确认场景：医学与推广，产物格式：PPT';

export const COMPOSER_INTAKE_PENDING = '暂未确认任务场景';

export const COMPOSER_INTAKE_HINT =
  '已从首页进入工作台。左侧素材和中间预览先收起，展开后会显示「暂未确认任务场景」。请先在对话里确认业务场景和产物格式，例如：<br><strong>确认场景：医学与推广，产物格式：PPT</strong><br>场景可选：医学与推广、病例内容、学术证据解读、会议物料、海报、视频生成。<br>格式可选：PPT、推文、长图、一图读懂、海报、主KV、视频。<br>确认后，素材和预览会自动展开，并加载对应分类和流程导航。';

export const COMPOSER_INTAKE_REMINDER =
  '还没有确认任务场景。请发送：<strong>确认场景：医学与推广，产物格式：PPT</strong><br>把场景和格式换成你要的即可。';

export type ComposerConfirmation = {
  source: HomeEntrySource;
  sceneLabel: string;
  format: string;
  formatLabel: string;
};

const SCENE_KEYS: { key: string; source: HomeEntrySource; label: string }[] = [
  { key: '医学与推广内容', source: 'promo', label: '医学与推广' },
  { key: '医学与推广', source: 'promo', label: '医学与推广' },
  { key: '医学推广', source: 'promo', label: '医学与推广' },
  { key: '学术证据解读', source: 'evidence', label: '学术证据解读' },
  { key: '证据解读', source: 'evidence', label: '学术证据解读' },
  // Keep this alias to distinguish the unified poster launch from topic insight in the intake parser.
  { key: '海报与图片', source: 'poster-plan-c', label: '海报' },
  { key: '系列海报', source: 'poster-plan-c', label: '海报' },
  { key: '单张海报', source: 'poster-plan-c', label: '海报' },
  { key: '海报', source: 'poster-plan-c', label: '海报' },
  { key: '病例内容', source: 'case', label: '病例内容' },
  { key: '病例', source: 'case', label: '病例内容' },
  { key: '会议物料', source: 'poster', label: '会议物料' },
  { key: '视频生成', source: 'more', label: '视频生成' },
  { key: '话题洞察', source: 'insight', label: '话题洞察' },
];

const FORMAT_KEYS: { key: string; format: string; label: string }[] = [
  { key: '一图读懂', format: '长图', label: '一图读懂' },
  { key: '长图', format: '长图', label: '长图' },
  { key: '主视觉', format: '主KV', label: '主KV' },
  { key: '主KV', format: '主KV', label: '主KV' },
  { key: '主kv', format: '主KV', label: '主KV' },
  { key: '演示文稿', format: 'PPT', label: '演示文稿' },
  { key: '串场PPT', format: 'PPT', label: '串场PPT' },
  { key: '幻灯片', format: 'PPT', label: 'PPT' },
  { key: 'ppt', format: 'PPT', label: 'PPT' },
  { key: 'PPT', format: 'PPT', label: 'PPT' },
  { key: '图文', format: '推文', label: '图文' },
  { key: '推文', format: '推文', label: '推文' },
  { key: '会议海报', format: '海报', label: '会议海报' },
  { key: '图片', format: '海报', label: '图片' },
  { key: '海报', format: '海报', label: '海报' },
  { key: '视频', format: '视频', label: '视频' },
];

function matchListed<T extends { key: string }>(text: string, items: T[]): T | null {
  const ordered = [...items].sort((a, b) => b.key.length - a.key.length);
  const haystack = text.toLowerCase();
  return ordered.find((item) => haystack.includes(item.key.toLowerCase())) ?? null;
}

export function parseComposerConfirmation(raw: string): ComposerConfirmation | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  const match = text.match(/场景\s*[:：为是]?\s*(.+?)\s*[，,；;]\s*(?:产物)?格式\s*[:：为是]?\s*(.+)$/i);
  if (!match) return null;
  const scene = matchListed(match[1], SCENE_KEYS);
  const format = matchListed(match[2], FORMAT_KEYS);
  if (!scene || !format) return null;
  return {
    source: scene.source,
    sceneLabel: scene.label,
    format: format.format,
    formatLabel: format.label,
  };
}

export function composerMaterialCategory(source: HomeEntrySource): string {
  if (source === 'case') return '病例素材';
  if (source === 'evidence') return '目标解读材料';
  if (source === 'poster' || source === 'poster-plan-b' || source === 'poster-plan-c') return '视觉参考';
  if (source === 'more') return '参考素材';
  return '参考知识';
}

/** 文本框进入时的第一步描述。确认场景那一句、以及附带的场景/格式行都不算任务内容。 */
function firstTaskPrompt(userTexts: string[]): string {
  for (const raw of userTexts) {
    const text = raw
      .replace(/<[^>]+>/g, '\n')
      .replace(/&nbsp;/g, ' ')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !/^(应用场景|产物格式)\s*[:：]/.test(line))
      .join('\n')
      .replace(/确认?场景\s*[:：][\s\S]*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || parseComposerConfirmation(text)) continue;
    return text;
  }
  return '';
}

export function briefFromConversation(
  userTexts: string[],
  confirmation: ComposerConfirmation
): ContentBrief {
  const body = firstTaskPrompt(userTexts);
  const topic = body.split(/[。！？!?\n]/).map((part) => part.trim()).find(Boolean) || '';
  const focus =
    body.match(/产品\s*[:：]\s*([^，。！？!?\n]{1,40})/)?.[1]?.trim() ||
    body.match(/(?:讲|关于|围绕|介绍|说明)([^，。！？!?\n]{2,60})/)?.[1]?.trim() ||
    '';
  const labeledAudience = body.match(/受众\s*[:：]\s*([^，。！？!?\n]{1,20})/)?.[1]?.trim();
  const audience = labeledAudience && ['HCP', '医生', '患者', '公众', '医学事务'].includes(labeledAudience)
    ? labeledAudience
    : /患者/.test(body)
    ? '患者'
    : /公众/.test(body)
      ? '公众'
      : /医学事务/.test(body)
        ? '医学事务'
        : /HCP|医生/.test(body)
          ? '医生'
          : 'HCP';
  const interpretation = /文献/.test(body)
    ? '文献解读'
    : /研究/.test(body)
      ? '研究解读'
      : /共识/.test(body)
        ? '共识解读'
        : '指南解读';
  const namedScene = [
    '医学与推广', '医学与推广内容', '学术证据解读', '病例内容', '病例',
    '会议物料', '系列海报', '单张海报', '海报与图片', '海报', '视频生成',
  ].find((scene) => body.includes(scene));
  const labeledScene = body.match(/场景\s*[:：]\s*([^，。！？!?\n]{1,20})/)?.[1]?.trim();
  const scenario = (
    confirmation.source === 'evidence'
      ? focus || topic
      : labeledScene || namedScene || focus || topic || confirmation.sceneLabel
  ).slice(0, 80);
  // 图文 → 推文；图片里海报/会议物料 → 海报，其余大场景按长图（一图读懂）
  const briefFormat =
    /图文/.test(body) || confirmation.format === '推文'
      ? '推文'
      : /制作(?:一张)?图片/.test(body)
        ? /系列海报|单张海报|会议物料|海报/.test(scenario)
          ? '海报'
          : '长图'
        : /一图读懂|长图/.test(body) || confirmation.format === '长图'
          ? '长图'
          : /演示文稿|串场PPT|PPT/i.test(body) || confirmation.format === 'PPT'
            ? 'PPT'
            : confirmation.format;
  const goal = body
    ? body.slice(0, 500)
    : `面向${audience}完成${confirmation.sceneLabel}的${confirmation.formatLabel}`;
  const keyMessage = (focus || topic || goal).slice(0, 160);
  const pages = body.match(/(\d+)\s*页/);
  const words = body.match(/(\d+)\s*字/);
  const length = pages
    ? `${pages[1]}页左右`
    : words
      ? `${words[1]}字左右`
      : confirmation.format === 'PPT'
        ? '10页左右'
        : confirmation.format === '推文'
          ? '800字左右'
          : confirmation.format === '长图'
            ? '一屏长图'
            : '按确认的产物格式';
  return {
    audience,
    scenario,
    format: briefFormat,
    interpretation: confirmation.source === 'evidence' ? interpretation : '',
    goal,
    keyMessage,
    length,
    notes: body ? '根据进入时的第一条描述自动填写，可继续修改。' : '',
    narrative: body
      ? `先交代背景，再把「${(focus || topic || confirmation.sceneLabel).slice(0, 40)}」讲清楚，最后给出可执行的结论。`
      : '',
  };
}

export function composerConfirmedSteps(source: HomeEntrySource, format: string): ContentFlowStep[] {
  const contentScene = source === 'promo' || source === 'case' || source === 'evidence';
  const productFormat = !contentScene
    ? null
    : format === '推文'
      ? '推文'
      : format === '长图' || format === '海报' || format === '主KV'
        ? '长图'
        : format === '视频'
          ? null
          : 'PPT';
  const entry: ContentFlowEntry =
    source === 'poster'
      ? 'conferencePoster'
      : source === 'poster-plan-b' || source === 'poster-plan-c'
        ? 'posterPlanB'
        : source === 'more' || format === '视频'
          ? 'video'
          : 'brief';
  const built = buildContentFlowSteps(entry, { brief: true }, source, productFormat);
  const steps = built
    .filter((step) => step.id !== 'create' && step.id !== 'insight' && !step.placeholder)
    .map((step) => (step.id === 'brief' ? { ...step, label: '任务提案' } : step));
  if (!steps.some((step) => step.id === 'brief')) {
    steps.unshift({ id: 'brief', label: '任务提案', tab: 'brief', required: true });
  }
  return steps;
}
