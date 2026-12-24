export type SkillModality = 'tweet' | 'longImage' | 'ppt';

export const SKILL_MODALITY_OPTIONS: { id: SkillModality; label: string }[] = [
  { id: 'tweet', label: '推文' },
  { id: 'longImage', label: '长图' },
  { id: 'ppt', label: 'PPT' },
];

export type SkillSource = 'upload' | 'template';

export interface PersonalSkill {
  id: string;
  name: string;
  version: string;
  description: string;
  modalities: SkillModality[];
  releaseNotes: string;
  fileName: string;
  addedAt: number;
  /** 上传 ZIP 或从模板手填 */
  source?: SkillSource;
  /** 模板创建时的 Skill 正文（对应 SKILL.md 主体） */
  body?: string;
}

export interface SkillTemplatePreset {
  id: string;
  label: string;
  hint: string;
  name: string;
  version: string;
  description: string;
  modalities: SkillModality[];
  releaseNotes: string;
  body: string;
}

/** 从模板新建时的可选预设；选中后可继续改字段再保存 */
export const SKILL_TEMPLATE_PRESETS: SkillTemplatePreset[] = [
  {
    id: 'blank',
    label: '空白模板',
    hint: '从零填写',
    name: '',
    version: '1.0.0',
    description: '',
    modalities: [],
    releaseNotes: '',
    body: `# Skill 名称

## 何时使用
- …

## 执行步骤
1. …
2. …

## 输出要求
- …
`,
  },
  {
    id: 'ppt-tone',
    label: 'PPT 语气',
    hint: '演示文稿合规语气',
    name: '医学演示文稿语气校准',
    version: '1.0.0',
    description: '按科室与受众校准 PPT 讲解语气，控制绝对化表述与合规风险。',
    modalities: ['ppt'],
    releaseNotes: '模板初版。',
    body: `# 医学演示文稿语气校准

## 何时使用
用户要求生成或改写医学与推广 PPT 文案、讲者备注时启用。

## 执行步骤
1. 识别受众（HCP / 内部培训）与场景。
2. 改写为专业、克制语气，去掉绝对化与未标注对比。
3. 不确定的疗效表述标注「需人工复核」。

## 输出要求
- 保留原意，不新增未提供的数据。
- 讲者备注口语化但不过度营销。
`,
  },
  {
    id: 'tweet',
    label: '科普推文',
    hint: '推文结构助手',
    name: '科普推文结构助手',
    version: '1.0.0',
    description: '生成适合公众号 / 小红书的科普推文结构，并标注需人工复核的表述。',
    modalities: ['tweet'],
    releaseNotes: '模板初版。',
    body: `# 科普推文结构助手

## 何时使用
用户需要疾病教育或品牌科普短文时启用。

## 执行步骤
1. 先给标题与 3 段结构（痛点 → 知识 → 行动建议）。
2. 避免绝对化疗效承诺。
3. 文末提示适用人群与就医建议。

## 输出要求
- 口语清晰，适合移动端扫读。
- 涉及产品信息时标明需合规复核。
`,
  },
  {
    id: 'long-image',
    label: '长图文案',
    hint: '一图读懂结构',
    name: '一图读懂文案骨架',
    version: '1.0.0',
    description: '为长图 / 一图读懂生成分区标题与要点骨架，便于后续配图。',
    modalities: ['longImage'],
    releaseNotes: '模板初版。',
    body: `# 一图读懂文案骨架

## 何时使用
用户制作长图或一图读懂时，需要分区文案骨架。

## 执行步骤
1. 给出封面标题与副标题。
2. 拆成 4–6 个信息块，每块 1 个标题 + 2–3 条要点。
3. 末块给出「记住这三点」总结。

## 输出要求
- 单块信息不过载，便于视觉排版。
- 数据或指南引用处留【待填】占位。
`,
  },
];

export function skillSourceLabel(skill: PersonalSkill): string {
  return skill.source === 'template' ? '模板创建' : 'ZIP 上传';
}

export function buildSkillMarkdown(skill: Pick<PersonalSkill, 'name' | 'version' | 'description' | 'body'>): string {
  const front = [
    '---',
    `name: ${skill.name || '未命名 Skill'}`,
    `version: ${skill.version || '1.0.0'}`,
    `description: ${skill.description || ''}`,
    '---',
    '',
  ].join('\n');
  return `${front}${skill.body?.trim() || '# Skill\n'}\n`;
}

const STORAGE_KEY = 'cms_personal_skills_v1';

const SEED_SKILLS: PersonalSkill[] = [
  {
    id: 'skill-seed-ppt-tone',
    name: '医学演示文稿语气校准',
    version: '1.2.0',
    description: '按科室与受众校准 PPT 讲解语气，控制绝对化表述与合规风险。',
    modalities: ['ppt'],
    releaseNotes: '补充心肾代谢场景示例。',
    fileName: 'medical-ppt-tone.zip',
    source: 'upload',
    addedAt: Date.now() - 3 * 86400000,
  },
  {
    id: 'skill-seed-social',
    name: '科普推文结构助手',
    version: '1.0.1',
    description: '生成适合公众号 / 小红书的科普推文结构，并标注需人工复核的表述。',
    modalities: ['tweet', 'longImage'],
    releaseNotes: '初始版本。',
    fileName: 'edu-post-structure.zip',
    source: 'upload',
    addedAt: Date.now() - 10 * 86400000,
  },
];

function safeParse(raw: string | null): PersonalSkill[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is PersonalSkill => {
      if (!item || typeof item !== 'object') return false;
      const row = item as Partial<PersonalSkill>;
      return Boolean(row.id && row.name && row.version && row.fileName && typeof row.addedAt === 'number');
    });
  } catch {
    return null;
  }
}

export function loadPersonalSkills(): PersonalSkill[] {
  try {
    const stored = safeParse(localStorage.getItem(STORAGE_KEY));
    if (stored) return stored.sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    /* ignore */
  }
  savePersonalSkills(SEED_SKILLS);
  return [...SEED_SKILLS].sort((a, b) => b.addedAt - a.addedAt);
}

export function savePersonalSkills(skills: PersonalSkill[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(skills));
  } catch {
    /* ignore */
  }
}

/** Demo: derive SKILL.md fields from the ZIP file name when a real package is unavailable. */
export function mockParseSkillZip(file: File): {
  name: string;
  version: string;
  description: string;
} {
  const base = file.name.replace(/\.zip$/i, '').trim() || 'untitled-skill';
  const pretty = base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
  return {
    name: pretty || base,
    version: '1.0.0',
    description: `由 ${file.name} 包内 SKILL.md 自动识别的 Skill 说明。`,
  };
}

export function formatSkillAddedTime(ts: number): string {
  const d = new Date(ts);
  const now = Date.now();
  const diff = now - ts;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  const sameDay =
    d.getFullYear() === new Date().getFullYear() &&
    d.getMonth() === new Date().getMonth() &&
    d.getDate() === new Date().getDate();
  if (sameDay) {
    return `今天 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d
    .getDate()
    .toString()
    .padStart(2, '0')}`;
}
