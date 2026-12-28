import type {
  TopicItem,
  CopyItem,
  TeamResult,
  VideoResult,
  VideoRenderVersion,
  PptResult,
  PptOutline,
  ArticleOutline,
  PptDesignVersion,
  GeneratedImageMeta,
  ContentBrief,
} from '@/types/content';
import type {
  HotInsightReport,
  TopicRecommendationItem,
} from '@/lib/topicInsightAgent';
import type { HomeEntryContext } from '@/app/components/homeGuide';
import type { TaskProduct } from '@/lib/products';
import type { CopyRevision, ImageReviewStatus } from '@/types/review';
import type { ModificationTask } from '@/lib/modificationTasks';
import type { MeetingMaterialsState } from '@/lib/meetingMaterialsMocks';
import type { PosterPlanBState } from '@/lib/posterPlanBMocks';
import type { PosterPlanCState } from '@/lib/posterPlanCMocks';
import type { ImageStudioState } from '@/lib/imageStudioMocks';
import type { VideoStudioState } from '@/lib/videoStudioMocks';

export type TabKey =
  | 'insight'
  | 'topic-recommendation'
  | 'literature'
  | 'copy'
  | 'rich-text'
  | 'team'
  | 'visual'
  | 'video-script'
  | 'video-render'
  | 'video-brief'
  | 'video-hero'
  | 'video-storyboard'
  | 'video-frames'
  | 'ppt-outline'
  | 'article-outline'
  | 'long-image-outline'
  | 'ppt-design'
  | 'brief'
  | 'storyline'
  | 'meeting-template-brief'
  | 'meeting-templates'
  | 'meeting-sessions'
  | 'poster-plan-b'
  | 'poster-plan-c'
  | 'submit';

export type PosterActivityStep = {
  id: string;
  label: string;
  detail?: string;
  status: 'running' | 'done' | 'failed' | 'interrupted';
};

export interface ChatMessage {
  role: 'user' | 'ai';
  html: string;
  model: string;
  quick?: string[];
  posterActivity?: { id: string; steps: PosterActivityStep[] };
  posterAttachments?: Array<{ id: string; name: string; previewUrl?: string }>;
  /** 本地 Mock 图片消息，随会话持久化 */
  imageUrl?: string;
  imageTitle?: string;
  imageActionLabel?: string;
  imageAssetKey?: string;
  imageProductId?: string;
  /** 生成中的占位消息，完成后移除 */
  loading?: boolean;
}

export interface SessionAppState {
  tabs: TabKey[];
  active: TabKey | null;
  insight: boolean;
  topicRecommendation: boolean;
  literature: boolean;
  copy: boolean;
  richText: boolean;
  team: boolean;
  visual: boolean;
  videoScript: boolean;
  videoRender: boolean;
  videoBrief: boolean;
  videoHero: boolean;
  videoStoryboard: boolean;
  videoFrames: boolean;
  pptOutline: boolean;
  articleOutline: boolean;
  longImageOutline: boolean;
  pptDesign: boolean;
  brief: boolean;
  storyline: boolean;
  meetingTemplates: boolean;
  meetingSessions: boolean;
  posterPlanB: boolean;
  posterPlanC: boolean;
  submit: boolean;
  veevaConfirmed?: boolean;
  complianceRequests?: Partial<Record<TabKey, string>>;
}

export interface SessionWorkspace {
  state: SessionAppState;
  topics: TopicItem[];
  copies: CopyItem[];
  teamResult: TeamResult | null;
  videoResult: VideoResult | null;
  videoVersions: VideoRenderVersion[];
  selectedVideoVersionId: string | null;
  pptResult: PptResult | null;
  pptOutline: PptOutline | null;
  /** 最近一次生成 PPT 时的页面脚本快照（用于局部重新生成） */
  pptOutlineGenSnapshot?: import('@/types/content').PptOutlineGenSnapshot | null;
  articleOutline?: ArticleOutline | null;
  longImageOutline?: PptOutline | null;
  selectedLongImageTemplateId?: string | null;
  pptVersions: PptDesignVersion[];
  selectedPptVersionId: string | null;
  selectedPptTemplateId: string | null;
  contentBrief?: ContentBrief | null;
  storylineContent?: string;
  /** 各环节的生成语言；缺省时按平台语言与上一环节继承 */
  generationLangs?: {
    storyline: 'zh' | 'en';
    outline: 'zh' | 'en';
    ppt: 'zh' | 'en';
    explicit: { storyline: boolean; outline: boolean; ppt: boolean };
    /** 当前已生成 PPT 的语言 */
    pptDeck: 'zh' | 'en' | null;
    /** 通过对话单独指定的备注语言；null 表示跟随 PPT 语言 */
    notes: 'zh' | 'en' | null;
  };
  meetingMaterials?: MeetingMaterialsState;
  posterPlanB?: PosterPlanBState;
  posterPlanC?: PosterPlanCState;
  imageStudio?: ImageStudioState;
  videoStudio?: VideoStudioState;
  richTextContent?: string;
  generatedImages: string[];
  generatedImageMeta?: GeneratedImageMeta[];
  /** 团队审阅前或上次采纳时的原图（与 generatedImages 下标对齐） */
  imageReviewOrigins?: string[];
  /** 每张配图的采纳状态（审阅者保存后为 pending） */
  imageReviewStatuses?: ImageReviewStatus[];
  selectedImages: boolean[];
  insightSummary: string;
  topicInsightReportText?: string;
  hotInsightReport: HotInsightReport | null;
  recommendedTopics: TopicRecommendationItem[];
  selectedTopics: boolean[];
  selectedCopies: boolean[];
  copyRevisions: CopyRevision[];
  copyRevisionBase: string;
  scriptContent?: string;
  selectedProduct?: TaskProduct | null;
  /** 用户首次内容操作锁定的流程第二步 */
  flowEntry?: import('@/lib/contentFlow').ContentFlowEntry | null;
  entryContext: HomeEntryContext | null;
  pptWizard: {
    active: boolean;
    step: 'audience' | 'scenario' | 'path' | null;
    audience: string;
    scenario: string;
    pendingNote: string;
  } | null;
  videoWizard: {
    active: boolean;
    pendingNote: string;
  } | null;
  modificationTasks?: ModificationTask[];
  visualWizard: {
    active: boolean;
    step: 'count' | 'ask' | 'template';
    pendingNote: string;
    templateHint: string;
    imagesPerCopy?: number;
  } | null;
}

export type SessionStatus = 'draft' | 'in_progress' | 'team' | 'submitted';

export interface ChatSession {
  id: string;
  title: string;
  titleLocked: boolean;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  workspace: SessionWorkspace;
  /** 所属项目；未设置则在侧栏「未分组对话」中展示 */
  projectId?: string;
}
