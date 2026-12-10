import type { HomeEntryIntent, HomeEntrySource, ProductFormat } from '@/app/components/homeGuide';
import {
  BRIEF_SCENE_OTHER,
  BRIEF_SCENARIO_OPTIONS,
} from '@/lib/briefScenarioPresets';
import { BAYER_WH_PRODUCTS, type TaskProduct } from '@/lib/products';
import type { ContentBrief } from '@/types/content';

export { BRIEF_SCENE_OTHER } from '@/lib/briefScenarioPresets';

export type TemplateOption = { value: string; label: string; hint?: string };

export type TemplateVariable = {
  key: string;
  /** 下拉菜单顶部的小标题 */
  title: string;
  options: TemplateOption[];
  defaultValue: string;
};

export type TemplatePart = string | { variable: string };

export type PromptTemplate = {
  id: string;
  label: string;
  parts: TemplatePart[];
  variables: TemplateVariable[];
};

/** 首页模板选好产品与场景后，直接进入工作台时携带的信息 */
export type TemplateLaunch = {
  source: HomeEntrySource;
  intent: HomeEntryIntent;
  productFormat?: ProductFormat;
  entryLabel: string;
  format: string;
  formatLabel: string;
  sceneLabel: string;
};

export type HomeTemplateSubmit = {
  productId: string;
  templateId: string;
  /** 业务方向（医学与推广 / 病例 / …）；演示文稿里对应「方向」 */
  scene: string;
  /** 任务提案场景（科室会 / … / 其他）；仅演示文稿 */
  briefScene?: string;
  extra?: string;
};

export const DECK_BRIEF_SCENE_OPTIONS = BRIEF_SCENARIO_OPTIONS;

const PRODUCT_VARIABLE: TemplateVariable = {
  key: 'product',
  title: '选择产品',
  defaultValue: BAYER_WH_PRODUCTS[0].id,
  options: BAYER_WH_PRODUCTS.map((product) => ({
    value: product.id,
    label: product.name,
    hint: `${product.en} · ${product.category}`,
  })),
};

/** 演示文稿 / 图文共用的业务大场景 */
const CONTENT_SCENES = ['医学与推广', '病例', '学术证据解读'] as const;

function variable(
  key: string,
  title: string,
  values: string[],
  defaultValue = values[0]
): TemplateVariable {
  return { key, title, defaultValue, options: values.map((value) => ({ value, label: value })) };
}

/**
 * 文本框旁的模态菜单。
 * 演示文稿：产品 + 方向（原业务大场景）+ 场景（任务提案场景）。
 * 其他模态：产品 + 场景（业务大场景）。
 */
export const HOME_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'deck',
    label: '演示文稿',
    parts: [
      '制作一份演示文稿，产品：', { variable: 'product' },
      '，方向：', { variable: 'direction' },
      '，场景：', { variable: 'briefScene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('direction', '选择方向', [...CONTENT_SCENES, '会议物料']),
      variable('briefScene', '选择场景', [...DECK_BRIEF_SCENE_OPTIONS]),
    ],
  },
  {
    id: 'article',
    label: '推文',
    parts: [
      '撰写一篇推文，产品：', { variable: 'product' },
      '，场景：', { variable: 'scene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('scene', '选择场景', [...CONTENT_SCENES]),
    ],
  },
  {
    id: 'email',
    label: '邮件',
    parts: [
      '撰写一封邮件，产品：', { variable: 'product' },
      '，场景：', { variable: 'scene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('scene', '选择场景', [...CONTENT_SCENES]),
    ],
  },
  {
    id: 'image',
    label: '图片',
    parts: [
      '制作一张图片，产品：', { variable: 'product' },
      '，场景：', { variable: 'scene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('scene', '选择场景', [
        '一图读懂',
        '系列海报',
        '单张海报',
        '会议物料',
      ]),
    ],
  },
  {
    id: 'video',
    label: '视频',
    parts: [
      '制作一支视频，产品：', { variable: 'product' },
      '，场景：', { variable: 'scene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('scene', '选择场景', ['视频生成']),
    ],
  },
  {
    id: 'insight',
    label: '话题洞察',
    parts: [
      '做一次话题洞察，产品：', { variable: 'product' },
      '，场景：', { variable: 'scene' },
      '。',
    ],
    variables: [
      PRODUCT_VARIABLE,
      variable('scene', '选择场景', [...CONTENT_SCENES]),
    ],
  },
];

export function findPromptTemplate(id: string | null | undefined): PromptTemplate | null {
  return HOME_PROMPT_TEMPLATES.find((template) => template.id === id) ?? null;
}

export function defaultTemplateValues(template: PromptTemplate): Record<string, string> {
  return Object.fromEntries(template.variables.map((item) => [item.key, item.defaultValue]));
}

export function templateOptionLabel(
  template: PromptTemplate,
  key: string,
  values: Record<string, string>
): string {
  const item = template.variables.find((entry) => entry.key === key);
  const value = values[key] ?? item?.defaultValue ?? '';
  return item?.options.find((option) => option.value === value)?.label ?? value;
}

/** 把模板、当前变量和补充要求拼成真正发给对话的文本。 */
export function composeTemplateText(
  template: PromptTemplate,
  values: Record<string, string>,
  extra = ''
): string {
  const sentence = template.parts
    .map((part) => (typeof part === 'string' ? part : templateOptionLabel(template, part.variable, values)))
    .join('');
  const note = extra.trim();
  return note ? `${sentence}${note}` : sentence;
}

function contentSource(scene: string): HomeEntrySource | null {
  if (scene === '医学与推广' || scene === '医学与推广内容') return 'promo';
  if (scene === '病例' || scene === '病例内容') return 'case';
  if (scene === '学术证据解读') return 'evidence';
  return null;
}

/** 模态 + 场景 → 工作台入口。产品和场景齐全时直接进入对应流程。 */
export function resolveTemplateLaunch(templateId: string, scene: string): TemplateLaunch | null {
  const template = findPromptTemplate(templateId);
  if (!template) return null;
  const sceneLabel = scene.trim();
  if (!sceneLabel) return null;

  if (templateId === 'deck') {
    if (sceneLabel === '会议物料') {
      return {
        source: 'poster',
        intent: 'visual',
        productFormat: 'PPT',
        entryLabel: '会议物料',
        format: 'PPT',
        formatLabel: '演示文稿',
        sceneLabel: '会议物料',
      };
    }
    const source = contentSource(sceneLabel);
    if (!source) return null;
    return {
      source,
      intent: 'ppt',
      productFormat: 'PPT',
      entryLabel: `${sceneLabel === '病例' ? '病例' : sceneLabel}演示文稿`,
      format: 'PPT',
      formatLabel: '演示文稿',
      sceneLabel: source === 'case' ? '病例内容' : sceneLabel,
    };
  }

  if (templateId === 'article') {
    const source = contentSource(sceneLabel);
    if (!source) return null;
    return {
      source,
      intent: 'copy',
      productFormat: '推文',
      entryLabel: `${sceneLabel === '病例' ? '病例' : sceneLabel}推文`,
      format: '推文',
      formatLabel: '推文',
      sceneLabel: source === 'case' ? '病例内容' : sceneLabel,
    };
  }

  if (templateId === 'email') {
    const source = contentSource(sceneLabel);
    if (!source) return null;
    return {
      source,
      intent: 'copy',
      productFormat: '推文',
      entryLabel: `${sceneLabel === '病例' ? '病例' : sceneLabel}邮件`,
      format: '推文',
      formatLabel: '邮件',
      sceneLabel: source === 'case' ? '病例内容' : sceneLabel,
    };
  }

  if (templateId === 'insight') {
    const source = contentSource(sceneLabel);
    if (!source) return null;
    return {
      source: 'insight',
      intent: 'insight',
      entryLabel: '话题洞察',
      format: '推文',
      formatLabel: '话题洞察',
      sceneLabel: source === 'case' ? '病例内容' : sceneLabel,
    };
  }

  if (templateId === 'image') {
    if (sceneLabel === '系列海报') {
      return {
        source: 'poster-plan-b',
        intent: 'visual',
        entryLabel: '系列海报',
        format: '海报',
        formatLabel: '图片',
        sceneLabel: '系列海报',
      };
    }
    if (sceneLabel === '单张海报') {
      return {
        source: 'insight',
        intent: 'visual',
        entryLabel: '单张海报',
        format: '海报',
        formatLabel: '图片',
        sceneLabel: '单张海报',
      };
    }
    if (sceneLabel === '会议物料') {
      return {
        source: 'poster',
        intent: 'visual',
        entryLabel: '会议物料',
        format: '海报',
        formatLabel: '图片',
        sceneLabel: '会议物料',
      };
    }
    if (sceneLabel === '一图读懂' || contentSource(sceneLabel)) {
      return {
        source: 'promo',
        intent: 'visual',
        productFormat: '长图',
        entryLabel: '一图读懂',
        format: '长图',
        formatLabel: '图片',
        sceneLabel: '一图读懂',
      };
    }
    return null;
  }

  if (templateId === 'video') {
    return {
      source: 'more',
      intent: 'video',
      entryLabel: '视频生成',
      format: '视频',
      formatLabel: '视频',
      sceneLabel: '视频生成',
    };
  }

  return null;
}

/** 把补充要求拆进任务提案各字段；没有补充时用产品和场景兜底。 */
export function briefFromTemplate(
  launch: TemplateLaunch,
  product: TaskProduct,
  extra = ''
): ContentBrief {
  const parts = extra
    .split(/[。！？；;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const fallbackGoal = `制作${launch.formatLabel}，产品${product.name}，场景${launch.sceneLabel}`;
  const format = launch.format === '海报' ? '长图' : launch.format;
  // 病例 / 学术证据解读的提案字段更少，补充要求集中写进「其他补充」。
  if (launch.source === 'case' || launch.source === 'evidence') {
    return {
      audience: 'HCP',
      scenario: launch.sceneLabel,
      format,
      interpretation: launch.source === 'evidence' ? '文献解读' : '',
      goal: '',
      keyMessage: '',
      length: '',
      notes: parts.join('。') || `${product.name} · ${launch.formatLabel}`,
      narrative: '',
    };
  }
  return {
    audience: 'HCP',
    scenario: launch.sceneLabel,
    format,
    interpretation: '',
    goal: parts[0] || fallbackGoal,
    keyMessage: parts[1] || `${product.name} · ${launch.sceneLabel}`,
    length:
      format === 'PPT'
        ? '10页左右'
        : format === '推文'
          ? '800字左右'
          : format === '长图'
            ? '一屏长图'
            : '按产物格式',
    notes: parts.slice(2).join('。'),
    narrative: '',
  };
}
