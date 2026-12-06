import type { HomeEntryIntent } from '@/app/components/homeGuide';
import type { TabKey } from '@/types/session';

export type ContentFlowEntry =
  | 'insight'
  | 'brief'
  | 'literature'
  | 'storyline'
  | 'outline'
  | 'articleOutline'
  | 'longImageOutline'
  | 'ppt'
  | 'copy'
  | 'visual'
  | 'conferencePoster'
  | 'posterPlanB'
  | 'posterPlanCKv'
  | 'posterPlanCDirect'
  | 'script'
  | 'video'
  | 'team'
  | 'case'
  | 'evidence'
  | 'promo'
  | 'general';

export type ContentFlowStepId =
  | 'create'
  | 'insight'
  | 'brief'
  | 'literature'
  | 'storyline'
  | 'outline'
  | 'articleOutline'
  | 'longImageOutline'
  | 'ppt'
  | 'copy'
  | 'visual'
  | 'kv'
  | 'poster'
  | 'mobile'
  | 'meetingTemplateBrief'
  | 'meetingTemplates'
  | 'meetingInfo'
  | 'sessionMaterials'
  | 'posterBrief'
  | 'videoBrief'
  | 'videoHero'
  | 'videoStoryboard'
  | 'videoFrames'
  | 'video'
  | 'team'
  | 'submit'
  | 'pending';

export type ContentFlowStatus = 'done' | 'current' | 'todo' | 'skipped';

export interface ContentFlowStep {
  id: ContentFlowStepId;
  label: string;
  tab: TabKey | null;
  required: boolean;
  placeholder?: boolean;
}

export interface ContentFlowProgress {
  create: boolean;
  insight: boolean;
  brief: boolean;
  literature: boolean;
  storyline: boolean;
  outline: boolean;
  articleOutline: boolean;
  longImageOutline: boolean;
  ppt: boolean;
  copy: boolean;
  visual: boolean;
  kv: boolean;
  poster: boolean;
  mobile: boolean;
  meetingTemplateBrief: boolean;
  meetingTemplates: boolean;
  meetingInfo: boolean;
  sessionMaterials: boolean;
  posterBrief: boolean;
  videoBrief: boolean;
  videoHero: boolean;
  videoStoryboard: boolean;
  videoFrames: boolean;
  video: boolean;
  team: boolean;
  submit: boolean;
}

const CORE: Record<Exclude<ContentFlowStepId, 'pending'>, Omit<ContentFlowStep, 'required'>> = {
  create: { id: 'create', label: '创建任务', tab: null },
  insight: { id: 'insight', label: '话题洞察', tab: 'insight' },
  brief: { id: 'brief', label: '任务提案', tab: 'brief' },
  literature: { id: 'literature', label: '相关文献推荐', tab: 'literature' },
  storyline: { id: 'storyline', label: '故事线', tab: 'storyline' },
  outline: { id: 'outline', label: '页面脚本', tab: 'ppt-outline' },
  articleOutline: { id: 'articleOutline', label: '推文大纲', tab: 'article-outline' },
  longImageOutline: { id: 'longImageOutline', label: '长图大纲', tab: 'long-image-outline' },
  ppt: { id: 'ppt', label: '生成PPT', tab: 'ppt-design' },
  copy: { id: 'copy', label: '文案', tab: 'copy' },
  visual: { id: 'visual', label: '图片', tab: 'visual' },
  kv: { id: 'kv', label: '生成主KV', tab: 'visual' },
  poster: { id: 'poster', label: '生成会议海报', tab: 'visual' },
  mobile: { id: 'mobile', label: '一键手机', tab: 'visual' },
  meetingTemplateBrief: {
    id: 'meetingTemplateBrief',
    label: '输入会议物料模板需求',
    tab: 'meeting-template-brief',
  },
  meetingTemplates: { id: 'meetingTemplates', label: '生成会议模板', tab: 'meeting-templates' },
  meetingInfo: { id: 'meetingInfo', label: '上传会议信息', tab: 'meeting-sessions' },
  sessionMaterials: { id: 'sessionMaterials', label: '生成会议物料', tab: 'meeting-sessions' },
  posterBrief: { id: 'posterBrief', label: '海报/图片列表', tab: 'poster-plan-b' },
  videoBrief: { id: 'videoBrief', label: '视频需求', tab: 'video-brief' },
  videoHero: { id: 'videoHero', label: '主视觉参考', tab: 'video-hero' },
  videoStoryboard: { id: 'videoStoryboard', label: '分镜脚本', tab: 'video-storyboard' },
  videoFrames: { id: 'videoFrames', label: '分镜参考图', tab: 'video-frames' },
  video: { id: 'video', label: '视频生成', tab: 'video-render' },
  team: { id: 'team', label: '意见收集', tab: 'team' },
  submit: { id: 'submit', label: '提交Veeva审批', tab: 'submit' },
};

function articleCopyStep(required: boolean): ContentFlowStep {
  return { id: 'copy', label: '生成推文', tab: 'rich-text', required };
}

function longImageVisualStep(required: boolean): ContentFlowStep {
  return { id: 'visual', label: '长图', tab: 'visual', required };
}

function scriptCopyStep(required: boolean): ContentFlowStep {
  return { id: 'copy', label: '生成话术', tab: 'copy', required };
}

export function flowEntryFromTab(tab: TabKey | null | undefined): ContentFlowEntry | null {
  if (tab === 'insight' || tab === 'topic-recommendation') return 'insight';
  if (tab === 'brief') return 'brief';
  if (tab === 'literature') return 'literature';
  if (tab === 'storyline') return 'storyline';
  if (tab === 'article-outline') return 'articleOutline';
  if (tab === 'long-image-outline') return 'longImageOutline';
  if (tab === 'ppt-outline') return 'outline';
  if (tab === 'ppt-design') return 'ppt';
  if (tab === 'copy') return 'copy';
  if (tab === 'rich-text') return 'articleOutline';
  if (tab === 'visual') return 'visual';
  if (
    tab === 'meeting-template-brief' ||
    tab === 'meeting-templates' ||
    tab === 'meeting-sessions'
  ) {
    return 'conferencePoster';
  }
  if (tab === 'poster-plan-b') return 'posterPlanB';
  if (tab === 'poster-plan-c') return null;
  if (
    tab === 'video-render' ||
    tab === 'video-script' ||
    tab === 'video-brief' ||
    tab === 'video-hero' ||
    tab === 'video-storyboard' ||
    tab === 'video-frames'
  ) {
    return 'video';
  }
  if (tab === 'team') return 'team';
  return null;
}

export function flowEntryFromSource(source?: string | null): ContentFlowEntry | null {
  if (source === 'poster') return 'conferencePoster';
  if (source === 'poster-plan-b') return 'posterPlanB';
  if (source === 'promo') return 'promo';
  if (source === 'case') return 'case';
  if (source === 'evidence') return 'evidence';
  if (source === 'insight') return 'insight';
  if (source === 'more') return 'video';
  return null;
}

/** Card entry shows its full workflow immediately. Topic insight stays its own entry. */
export function initialWorkspaceFlowEntry(entry?: {
  intent?: string | null;
  source?: string | null;
} | null): ContentFlowEntry {
  if (entry?.intent === 'insight') return 'insight';
  const fromSource = flowEntryFromSource(entry?.source);
  if (fromSource && !isPendingFlowEntry(fromSource)) return fromSource;
  return 'brief';
}

export function isEvidenceFlow(entry?: ContentFlowEntry | null, source?: string | null): boolean {
  return entry === 'evidence' || source === 'evidence';
}

export function omitsBriefLiterature(
  _entry?: ContentFlowEntry | null,
  _source?: string | null
): boolean {
  return false;
}

export function omitsTopicInsight(
  entry?: ContentFlowEntry | null,
  source?: string | null
): boolean {
  return entry === 'case' || entry === 'evidence' || source === 'case' || source === 'evidence';
}

function isCaseFlow(entry?: ContentFlowEntry | null, source?: string | null): boolean {
  return entry === 'case' || source === 'case';
}

export function omitsStoryline(entry?: ContentFlowEntry | null, source?: string | null): boolean {
  return isEvidenceFlow(entry, source) || isCaseFlow(entry, source);
}

export function isLongImageFormat(format?: string | null): boolean {
  return format === '长图' || format === '图';
}

export function omitsLiteratureRecommend(
  entry?: ContentFlowEntry | null,
  source?: string | null
): boolean {
  return omitsBriefLiterature(entry, source) || isEvidenceFlow(entry, source) || isCaseFlow(entry, source);
}

export function skippedFlowMessage(
  entry: ContentFlowEntry | null | undefined,
  source: string | null | undefined,
  kind: 'literature' | 'storyline'
): string {
  const caseFlow = isCaseFlow(entry, source);
  if (kind === 'literature') {
    return caseFlow ? '病例内容不包含相关文献推荐步骤' : '学术证据解读不包含相关文献推荐步骤';
  }
    return caseFlow ? '病例内容不包含故事线步骤' : '学术证据解读不包含故事线步骤';
}

const PENDING_FLOW_ENTRIES = new Set<ContentFlowEntry>(['case', 'evidence', 'promo', 'general']);

export function isPendingFlowEntry(entry?: ContentFlowEntry | null): boolean {
  return !entry || PENDING_FLOW_ENTRIES.has(entry);
}

const FLOW_FAMILIES: Record<ContentFlowEntry, ContentFlowEntry[]> = {
  insight: ['insight', 'brief', 'storyline', 'outline', 'ppt', 'team'],
  brief: ['brief', 'storyline', 'outline', 'ppt', 'articleOutline', 'longImageOutline', 'copy', 'visual', 'team'],
  literature: ['brief', 'storyline', 'outline', 'ppt', 'articleOutline', 'longImageOutline', 'copy', 'visual', 'team'],
  storyline: ['storyline', 'outline', 'ppt', 'team'],
  outline: ['outline', 'ppt', 'team'],
  ppt: ['outline', 'ppt', 'team'],
  articleOutline: ['articleOutline', 'copy', 'team'],
  longImageOutline: ['longImageOutline', 'visual', 'team'],
  visual: ['longImageOutline', 'visual', 'team'],
  script: ['script', 'copy', 'team'],
  copy: ['copy', 'team'],
  conferencePoster: ['conferencePoster', 'visual', 'team'],
  posterPlanB: ['posterPlanB', 'visual', 'team'],
  posterPlanCKv: ['posterPlanCKv', 'visual', 'team'],
  posterPlanCDirect: ['posterPlanCDirect', 'visual', 'team'],
  video: ['video', 'team'],
  team: ['team'],
  case: [],
  evidence: [],
  promo: [],
  general: [],
};

function normalizeFirstAction(next: ContentFlowEntry): ContentFlowEntry {
  if (next === 'ppt') return 'outline';
  if (next === 'visual') return 'longImageOutline';
  return next;
}

export function nextLockedFlowEntry(
  prev: ContentFlowEntry | null,
  next: ContentFlowEntry | null
): ContentFlowEntry | null {
  if (!next) return prev;
  if (next === 'team' || next === 'submit') return prev ?? next;
  if (omitsTopicInsight(prev) && next === 'insight') return prev;
  if (omitsBriefLiterature(prev) && (next === 'brief' || next === 'literature')) return prev;
  if (omitsLiteratureRecommend(prev) && next === 'literature') return prev;
  if (omitsStoryline(prev) && next === 'storyline') return prev;
  if (isPendingFlowEntry(prev)) {
    if (
      next === 'video' ||
      next === 'conferencePoster' ||
      next === 'posterPlanB' ||
      next === 'posterPlanCKv' ||
      next === 'posterPlanCDirect'
    ) {
      return normalizeFirstAction(next);
    }
    return 'brief';
  }
  const family = FLOW_FAMILIES[prev] ?? [prev];
  if (family.includes(next) || next === prev) return prev;
  return prev;
}

export function inferFlowEntryFromTabs(tabs: TabKey[]): ContentFlowEntry | null {
  for (const tab of tabs) {
    const entry = flowEntryFromTab(tab);
    if (entry) return entry;
  }
  return null;
}

function step(id: Exclude<ContentFlowStepId, 'pending'>, required: boolean): ContentFlowStep {
  return { ...CORE[id], required };
}

function emptySlot(): ContentFlowStep {
  return { id: 'pending', label: '', tab: null, required: false, placeholder: true };
}

function appendMissing(
  steps: ContentFlowStep[],
  id: Exclude<ContentFlowStepId, 'pending'>,
  required = false
) {
  if (!steps.some((item) => item.id === id)) {
    const submitAt = steps.findIndex((item) => item.id === 'submit');
    const next = step(id, required);
    if (submitAt >= 0) steps.splice(submitAt, 0, next);
    else steps.push(next);
  }
}

function finishFlow(steps: ContentFlowStep[], includeSubmit = true): ContentFlowStep[] {
  appendMissing(steps, 'team', true);
  if (includeSubmit && !steps.some((item) => item.id === 'submit')) {
    steps.push(step('submit', true));
  }
  return steps;
}

function pendingStart(): ContentFlowStep[] {
  return [step('create', true), emptySlot(), emptySlot(), step('team', true), step('submit', true)];
}

function stepsForProductFormat(format?: string | null): ContentFlowStep[] | null {
  if (format === '推文') return [step('articleOutline', true), articleCopyStep(true)];
  if (isLongImageFormat(format)) return [step('longImageOutline', true), longImageVisualStep(true)];
  if (format === 'PPT') return [step('outline', true), step('ppt', true)];
  return null;
}

export function buildContentFlowSteps(
  entry: ContentFlowEntry | null,
  extras: Partial<
    Pick<
      ContentFlowProgress,
      | 'copy'
      | 'visual'
      | 'video'
      | 'team'
      | 'insight'
      | 'brief'
      | 'literature'
      | 'storyline'
      | 'outline'
      | 'articleOutline'
      | 'longImageOutline'
      | 'ppt'
      | 'videoBrief'
      | 'videoHero'
      | 'videoStoryboard'
      | 'videoFrames'
    >
  > = {},
  source?: string | null,
  productFormat?: string | null
): ContentFlowStep[] {
  const skipBriefLiterature = omitsBriefLiterature(entry, source);
  const skipInsight = omitsTopicInsight(entry, source);
  const skipStoryline = omitsStoryline(entry, source) || isLongImageFormat(productFormat);
  const presetProductSteps = stepsForProductFormat(productFormat);
  if (source === 'poster-plan-c' && !entry) {
    return [
      step('create', true),
      step('brief', true),
      emptySlot(),
      step('team', true),
      step('submit', true),
    ];
  }
  const locked: ContentFlowEntry = !entry || isPendingFlowEntry(entry) ? 'brief' : entry;

  const steps: ContentFlowStep[] = [step('create', true)];

  const evidenceProductSteps = (): ContentFlowStep[] => {
    if (extras.articleOutline) return [step('articleOutline', true), articleCopyStep(true)];
    if (extras.longImageOutline || extras.visual) {
      return [step('longImageOutline', true), longImageVisualStep(true)];
    }
    return [step('outline', true), step('ppt', true)];
  };

  if (locked === 'insight' && !skipInsight) {
    steps.push(step('insight', true));
    if (!skipBriefLiterature) steps.push(step('brief', true));
    if (!skipStoryline) steps.push(step('storyline', true));
    steps.push(...(presetProductSteps ?? [step('outline', true), step('ppt', true)]));
  } else if ((locked === 'brief' || locked === 'literature') && !skipBriefLiterature) {
    steps.push(step('brief', true));
    if (skipStoryline) {
      steps.push(...(presetProductSteps ?? evidenceProductSteps()));
    } else {
      steps.push(
        step('storyline', true),
        ...(presetProductSteps ?? [step('outline', true), step('ppt', true)])
      );
    }
  } else if (locked === 'storyline') {
    if (isLongImageFormat(productFormat)) {
      steps.push(...(presetProductSteps ?? [step('longImageOutline', true), longImageVisualStep(true)]));
    } else {
      steps.push(
        step('storyline', true),
        ...(presetProductSteps ?? [step('outline', true), step('ppt', true)])
      );
    }
  } else if (locked === 'outline' || locked === 'ppt') {
    if (skipStoryline && extras.brief && !skipBriefLiterature) steps.push(step('brief', true));
    steps.push(step('outline', true), step('ppt', true));
  } else if (locked === 'articleOutline') {
    if (skipStoryline && extras.brief && !skipBriefLiterature) steps.push(step('brief', true));
    steps.push(step('articleOutline', true), articleCopyStep(true));
  } else if (locked === 'longImageOutline' || locked === 'visual') {
    if (skipStoryline && extras.brief && !skipBriefLiterature) steps.push(step('brief', true));
    steps.push(step('longImageOutline', true), longImageVisualStep(true));
  } else if (locked === 'script') {
    steps.push(scriptCopyStep(true));
  } else if (locked === 'copy') {
    steps.push(step('copy', true));
  } else if (locked === 'conferencePoster') {
    steps.push(
      { ...step('brief', true), label: '主KV需求' },
      { ...step('kv', true), label: '生成 / 确认主KV' },
      { ...step('meetingTemplates', true), label: '生成会议物料模板' },
      step('meetingInfo', true),
      step('sessionMaterials', true),
      { ...step('submit', true), label: '提交Veeva审批' }
    );
  } else if (locked === 'posterPlanB') {
    steps.push(
      { ...step('brief', true), label: '主KV需求' },
      { ...step('kv', true), label: '生成 / 确认主KV' },
      { ...step('posterBrief', true), label: '填写海报信息' },
      { ...step('poster', true), label: '生成海报' },
      { ...step('submit', true), label: 'Veeva审批' }
    );
  } else if (locked === 'posterPlanCKv') {
    steps.push(step('brief', true), step('kv', true), step('posterBrief', true));
  } else if (locked === 'posterPlanCDirect') {
    steps.push(step('brief', true), { ...step('poster', true), label: '海报/图片' });
  } else if (locked === 'video') {
    if (source === 'more') {
      steps.push(
        step('videoBrief', true),
        step('videoHero', true),
        step('videoStoryboard', true),
        step('videoFrames', true),
        step('video', true)
      );
    } else {
      steps.push(step('video', true));
    }
  } else if (locked === 'team') {
    steps.push(step('team', true));
  } else {
    return pendingStart();
  }

  const promoSlides = source === 'promo' && (productFormat || 'PPT') === 'PPT';
  return finishFlow(steps, !promoSlides);
}

export function activeFlowStepId(active: TabKey | null): ContentFlowStepId {
  if (!active) return 'create';
  if (active === 'insight' || active === 'topic-recommendation') return 'insight';
  if (active === 'brief' || active === 'literature') return 'brief';
  if (active === 'storyline') return 'storyline';
  if (active === 'article-outline') return 'articleOutline';
  if (active === 'long-image-outline') return 'longImageOutline';
  if (active === 'ppt-outline') return 'outline';
  if (active === 'ppt-design') return 'ppt';
  if (active === 'copy' || active === 'rich-text') return 'copy';
  if (active === 'visual') return 'visual';
  if (active === 'meeting-template-brief') return 'meetingTemplateBrief';
  if (active === 'meeting-templates') return 'meetingTemplates';
  if (active === 'meeting-sessions') return 'sessionMaterials';
  if (active === 'poster-plan-b') return 'posterBrief';
  if (active === 'poster-plan-c') return 'posterBrief';
  if (active === 'video-brief') return 'videoBrief';
  if (active === 'video-hero') return 'videoHero';
  if (active === 'video-storyboard') return 'videoStoryboard';
  if (active === 'video-frames') return 'videoFrames';
  if (active === 'video-render' || active === 'video-script') return 'video';
  if (active === 'team') return 'team';
  if (active === 'submit') return 'submit';
  return 'create';
}

export function flowStepStatus(
  step: ContentFlowStep,
  index: number,
  currentId: ContentFlowStepId,
  progress: ContentFlowProgress,
  steps: ContentFlowStep[]
): ContentFlowStatus {
  if (step.placeholder) return 'todo';
  const currentIndex = Math.max(0, steps.findIndex((item) => item.id === currentId));
  const done = step.id === 'pending' ? false : progress[step.id];
  if (step.id === currentId) return 'current';
  if (done) return 'done';
  if (!step.required && index < currentIndex) return 'skipped';
  return 'todo';
}
