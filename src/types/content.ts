export interface LibraryItem {
  id: number;
  cat: string;
  title: string;
  meta: string;
  cms: boolean;
  def: boolean;
}

export interface TopicItem {
  title: string;
  reason: string;
  source: string;
}

export interface CopyItem {
  title: string;
  body: string;
  compliance: string;
  /** 所属话题标题，用于按话题分组展示 */
  topicTitle?: string;
}

export type TeamContentType = 'copy' | 'rich-text' | 'visual' | 'video' | 'ppt';

export interface TeamResult {
  contentType: TeamContentType;
  contentTitle: string;
  before: string;
  after: string;
  changes: string[];
  summary: string;
}

export interface VideoSegment {
  time: string;
  scene: string;
  narration: string;
  compliance?: string;
}

export interface VideoResult {
  title: string;
  segments: VideoSegment[];
  coverSuggestion?: string;
}

/** 根据脚本合成的视频方案（演示可为占位 MP4） */
export interface VideoRenderVersion {
  id: string;
  name: string;
  styleTag: string;
  description: string;
  duration: string;
  posterDataUrl: string;
  videoUrl: string;
  script?: VideoResult;
  isDemo?: boolean;
}

export interface PptSlide {
  page: number;
  title: string;
  bullets: string[];
  speakerNotes?: string;
  svg?: string;
  /** 演示模式预置幻灯片图片（public 静态资源路径） */
  imageUrl?: string;
  /** 对应页面脚本中的页 id，用于局部重新生成时按页对齐 */
  outlinePageId?: string;
}

/** 最近一次生成 PPT 时的页面脚本快照，用于识别后续改动的页 */
export interface PptOutlineGenSnapshot {
  templateId: string | null;
  pages: Array<{ id: string; fingerprint: string }>;
}

export interface PptResult {
  slides: PptSlide[];
  title?: string;
}

export type PptOutlineSectionKind = 'cover' | 'toc' | 'section' | 'back';
export type PptOutlinePageKind = 'cover' | 'toc' | 'section-title' | 'content' | 'back';

/** 循证后可信度：冲突 / 部分支持 / 完全支持 / 未找到论据 */
export type OutlineEvidenceLevel = 'conflict' | 'partial' | 'supported' | 'none';

export interface OutlineBulletEvidence {
  level: OutlineEvidenceLevel;
  /** 该条观点经过人工编辑后，列表前显示空心绿色圆点 */
  edited?: boolean;
  summary: string;
}

export interface OutlineRefImage {
  url: string;
  /** 从当前任务素材自动选取时记录，用于保留之后人工修改的图注。 */
  materialId?: number;
  alt?: string;
  caption?: string;
  /** 对应本页参考文献的 1-based 序号 */
  cites?: number[];
}

export interface PptOutlinePage {
  id: string;
  /** 该页对照的故事线/大纲观点，展示在页标题上方。 */
  storylinePoint?: string;
  title: string;
  bullets: string[];
  /** 与 bullets 对齐，每条核心内容引用的文献序号 */
  bulletCites?: number[][];
  /** 与 bullets 对齐。正文页核心内容的循证可信度；人工编辑后 edited 为真 */
  bulletEvidence?: OutlineBulletEvidence[];
  /** 与 bulletCites 对齐，每条引用对应的文献原文 */
  bulletQuotes?: string[][];
  speakerNotes?: string;
  /** 页面可视化建议，仅在生成 PPT 时使用，不在大纲中展示 */
  visualSuggestion?: string;
  /** 用户填写的页面视觉要求，例如页面样式、图表类型 */
  visualRequirement?: string;
  /** 人工修改后判定与原故事线观点不一致，不再展示对应故事线 */
  storylineDetached?: boolean;
  /** 标题、核心内容最近一次 AI 修改前的内容，由同一个撤回按钮一起恢复 */
  aiUndo?: {
    title?: string;
    core?: { bullets: string[]; bulletCites?: number[][] };
  };
  /** 当前页面参考文献 */
  references?: string[];
  /** 当前页面引用图片 */
  referencedImages?: OutlineRefImage[];
  /** 上一次按提案推荐的来源，用来区分新素材与用户主动移除的引用。 */
  suggestedSources?: { references: string[]; imageIds: number[] };
  /** 封面 / 目录 / 章节标题页 / 正文 / 封底 */
  kind?: PptOutlinePageKind;
}

export interface ContentBrief {
  audience: string;
  scenario: string;
  format: string;
  /** 学术证据解读类型：指南解读 / 文献解读 / 研究解读 / 共识解读 */
  interpretation?: string;
  goal: string;
  keyMessage: string;
  length: string;
  notes: string;
  narrative: string;
}

export interface PptOutlineChapter {
  id: string;
  title: string;
  pages: PptOutlinePage[];
  /** 封面 / 目录 / 内容节 / 封底，对应 PowerPoint 节 */
  kind?: PptOutlineSectionKind;
}

export interface PptOutline {
  title: string;
  audience: string;
  scenario: string;
  chapters: PptOutlineChapter[];
}

export interface PptDesignVersion {
  id: string;
  name: string;
  styleTag: string;
  description: string;
  slides: PptSlide[];
  coverDataUrl?: string;
  fileUrl?: string;
  fileName?: string;
}

export interface PosterResult {
  title: string;
  svg: string;
  dataUrl: string;
}

/** 与 generatedImages 下标对齐，标记配图所属文案 */
export interface GeneratedImageMeta {
  copyTitle: string;
  copyIndex: number;
  imageIndex: number;
}

export interface ArticleOutlineChapter {
  id: string;
  title: string;
  core: string;
  /** 核心信息引用的本章文献序号 */
  coreCites?: number[];
  imageUrl: string;
  imageAlt?: string;
  tmsh: string;
  /** 本章参考文献，展示在对应卡片内 */
  references?: string[];
  /** 本章引用图片 */
  referencedImages?: OutlineRefImage[];
}

export interface ArticleOutline {
  title: string;
  chapters: ArticleOutlineChapter[];
  references: string[];
}
