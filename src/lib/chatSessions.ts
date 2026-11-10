import {
  buildStorylineDemoSession,
  storylineDemoLooksCurrent,
  STORYLINE_DEMO_SESSION_ID,
} from '@/lib/storylineDemoSession';
import type { ChatMessage, ChatSession, SessionStatus, TabKey } from '@/types/session';
import {
  HOME_ENTRY_SOURCE_LABELS,
  inferHomeEntrySource,
  type HomeEntrySource,
} from '@/app/components/homeGuide';

const STORAGE_KEY = 'acp_chat_sessions_v1';
export const DEMO_SESSION_ID = 'sess_demo_team';
/** 新建对话的默认标题；非此标题视为已命名，不再自动改名 */
export const DEFAULT_SESSION_TITLE = '新内容任务';

export function loadAllSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

export function saveSession(session: ChatSession): void {
  const all = loadAllSessions().filter((s) => s.id !== session.id);
  all.push({ ...session, updatedAt: Date.now() });
  all.sort((a, b) => b.updatedAt - a.updatedAt);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function deleteSession(id: string): void {
  if (id === STORYLINE_DEMO_SESSION_ID) return;
  const all = loadAllSessions().filter((s) => s.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function moveSessionToProject(sessionId: string, projectId: string | null): void {
  const session = getSession(sessionId);
  if (!session) return;
  saveSession({ ...session, projectId: projectId ?? undefined });
}

export function getSession(id: string): ChatSession | undefined {
  return loadAllSessions().find((s) => s.id === id);
}

export function formatSessionTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return `今天 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return `昨天 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function deriveSessionStatus(session: ChatSession): SessionStatus {
  const { state } = session.workspace;
  if (state.submit) return 'submitted';
  if (state.team) return 'team';
  if (state.tabs.length > 0) return 'in_progress';
  return 'draft';
}

export function sessionStatusLabel(status: SessionStatus): string {
  switch (status) {
    case 'submitted':
      return '已提交Veeva';
    case 'team':
      return '团队修改中';
    case 'in_progress':
      return '进行中';
    default:
      return '草稿';
  }
}

export function sessionStatusBadgeClass(status: SessionStatus): string {
  switch (status) {
    case 'submitted':
      return 'badge green';
    case 'team':
      return 'badge warn';
    case 'in_progress':
      return 'badge';
    default:
      return 'badge';
  }
}

const DEMO_ENTRY_SOURCES: Record<string, HomeEntrySource> = {
  [DEMO_SESSION_ID]: 'promo',
  sess_demo_hcp: 'evidence',
  sess_demo_patient: 'poster',
};

export function sessionEntrySource(session: ChatSession): HomeEntrySource {
  const stored = session.workspace.entryContext?.source;
  if (stored) return stored;
  return DEMO_ENTRY_SOURCES[session.id] ?? inferHomeEntrySource(session.workspace.entryContext);
}

export function sessionEntryLabel(session: ChatSession): string {
  return HOME_ENTRY_SOURCE_LABELS[sessionEntrySource(session)];
}

/** 业务节点按推进顺序排列，任务标签取已到达的最靠后节点 */
const SESSION_STAGE_ORDER: { tabs: TabKey[]; label: string }[] = [
  { tabs: ['brief', 'video-brief', 'meeting-template-brief'], label: '任务提案' },
  { tabs: ['insight'], label: '话题洞察' },
  { tabs: ['topic-recommendation'], label: '话题推荐' },
  { tabs: ['literature'], label: '推荐文献' },
  { tabs: ['storyline'], label: '故事线' },
  { tabs: ['ppt-outline'], label: '页面脚本' },
  { tabs: ['article-outline'], label: '推文大纲' },
  { tabs: ['long-image-outline'], label: '长图大纲' },
  { tabs: ['video-script', 'video-hero', 'video-storyboard', 'video-frames'], label: '视频脚本' },
  { tabs: ['copy'], label: '文案' },
  { tabs: ['meeting-templates', 'meeting-sessions'], label: '会议物料' },
  { tabs: ['poster-plan-b', 'poster-plan-c'], label: '海报' },
  { tabs: ['visual'], label: '图片' },
  { tabs: ['rich-text'], label: '推文' },
  { tabs: ['ppt-design'], label: 'PPT' },
  { tabs: ['video-render'], label: '视频' },
  { tabs: ['team'], label: '意见收集' },
  { tabs: ['submit'], label: 'Veeva提交' },
];

export function sessionStageLabel(session: ChatSession): string | null {
  const tabs = new Set(session.workspace?.state?.tabs || []);
  for (let i = SESSION_STAGE_ORDER.length - 1; i >= 0; i -= 1) {
    if (SESSION_STAGE_ORDER[i].tabs.some((tab) => tabs.has(tab))) return SESSION_STAGE_ORDER[i].label;
  }
  return null;
}

export function deriveSessionSubtitle(session: ChatSession): string {
  const ctx = session.workspace.entryContext;
  const intent = ctx?.intent;
  const parts: string[] = [`KS-${session.id.slice(-6).toUpperCase()}`];
  if (intent === 'insight') parts.push('话题洞察');
  else if (intent === 'copy') parts.push('文案');
  else if (intent === 'visual' || intent === 'visual-template') parts.push('配图');
  else if (intent === 'video') parts.push('视频');
  else if (intent === 'ppt' || intent === 'ppt-template') parts.push('PPT');
  const firstUser = session.messages.find((m) => m.role === 'user');
  if (firstUser) {
    const t = firstUser.html.replace(/<[^>]+>/g, '').trim().slice(0, 28);
    if (t) parts.push(t);
  }
  return parts.join(' · ');
}

export function fallbackSessionTitle(messages: ChatMessage[]): string {
  const userTexts = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.html.replace(/<[^>]+>/g, '').trim())
    .filter(Boolean);
  const text = userTexts[userTexts.length - 1] || userTexts[0] || '';
  if (!text) return DEFAULT_SESSION_TITLE;
  const core = text.length > 20 ? `${text.slice(0, 20)}…` : text;
  return core;
}

/** 历史列表里始终保留故事线演示任务；内容已完整时不覆盖后续修改。 */
export function ensureStorylineDemoSession(sessions?: ChatSession[]): ChatSession[] {
  const list = sessions ?? loadAllSessions();
  const current = list.find((session) => session.id === STORYLINE_DEMO_SESSION_ID);
  if (current && storylineDemoLooksCurrent(current)) return list;
  const demo = buildStorylineDemoSession(current?.createdAt);
  const next = [demo, ...list.filter((session) => session.id !== demo.id)].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function seedSessionsIfEmpty(): ChatSession[] {
  const existing = loadAllSessions();
  if (existing.length > 0) return ensureStorylineDemoSession(existing);

  const now = Date.now();
  const seeds: ChatSession[] = [
    {
      id: DEMO_SESSION_ID,
      title: '小红书疾病教育图文',
      titleLocked: true,
      createdAt: now - 3600000,
      updatedAt: now - 600000,
      messages: [
        {
          role: 'ai',
          html: '已加载进行中任务：团队修改意见已收集，可以继续选择文案生成图片、PPT 或视频。',
          model: 'DeepSeek-V3.1',
          quick: ['生成图片', '生成PPT', '提交当前版本到Veeva Vault'],
        },
      ],
      workspace: {
        state: {
          tabs: ['team'],
          active: 'team',
          insight: false,
          topicRecommendation: false,
          literature: false,
          copy: false,
          richText: false,
          team: true,
          visual: false,
          videoScript: false,
          videoRender: false,
          pptOutline: false,
          articleOutline: false,
          longImageOutline: false,
          pptDesign: false,
          brief: false,
          storyline: false,
          meetingTemplates: false,
          meetingSessions: false,
          posterPlanB: false,
          posterPlanC: false,
          submit: false,
        },
        topics: [],
        copies: [],
        teamResult: {
          contentType: 'copy',
          contentTitle: '小红书疾病教育图文',
          before: '改善肾脏健康，从现在开始。',
          after: '肾脏健康常常被忽略。了解相关风险因素，出现疑问时请咨询专业医生。',
          changes: ['降低营销感', '疾病教育'],
          summary: '团队修改意见已整合，可继续生成配图或 PPT。',
        },
        videoResult: null,
        videoVersions: [],
        selectedVideoVersionId: null,
        pptResult: null,
        pptOutline: null,
        pptVersions: [],
        selectedPptVersionId: null,
        selectedPptTemplateId: null,
        contentBrief: null,
        generatedImages: [],
        selectedImages: [],
        insightSummary: '',
        hotInsightReport: null,
        recommendedTopics: [],
        selectedTopics: [],
        selectedCopies: [],
        copyRevisions: [],
        copyRevisionBase: '',
        entryContext: { intent: 'copy', source: 'promo' },
        pptWizard: null,
        videoWizard: null,
        visualWizard: null,
      },
    },
    {
      id: 'sess_demo_hcp',
      title: 'HCP拜访材料改写',
      titleLocked: true,
      createdAt: now - 86400000,
      updatedAt: now - 43200000,
      messages: [
        {
          role: 'ai',
          html: '文案已生成，可在右侧查看并继续生成配图或 PPT。',
          model: 'DeepSeek-V3.1',
          quick: ['生成图片', '生成PPT'],
        },
      ],
      workspace: {
        state: {
          tabs: ['copy'],
          active: 'copy',
          insight: false,
          topicRecommendation: false,
          literature: false,
          copy: true,
          richText: false,
          team: false,
          visual: false,
          videoScript: false,
          videoRender: false,
          pptOutline: false,
          articleOutline: false,
          longImageOutline: false,
          pptDesign: false,
          brief: false,
          storyline: false,
          meetingTemplates: false,
          meetingSessions: false,
          posterPlanB: false,
          posterPlanC: false,
          submit: false,
        },
        topics: [],
        copies: [{ title: 'HCP沟通稿', body: '示例文案内容…', compliance: '' }],
        teamResult: null,
        videoResult: null,
        videoVersions: [],
        selectedVideoVersionId: null,
        pptResult: null,
        pptOutline: null,
        pptVersions: [],
        selectedPptVersionId: null,
        selectedPptTemplateId: null,
        contentBrief: null,
        generatedImages: [],
        selectedImages: [],
        insightSummary: '',
        hotInsightReport: null,
        recommendedTopics: [],
        selectedTopics: [],
        selectedCopies: [true],
        copyRevisions: [],
        copyRevisionBase: '',
        entryContext: { intent: 'copy', source: 'evidence' },
        pptWizard: null,
        videoWizard: null,
        visualWizard: null,
      },
    },
    {
      id: 'sess_demo_patient',
      title: '患者教育长图',
      titleLocked: true,
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000 * 4,
      messages: [],
      workspace: {
        state: {
          tabs: ['submit'],
          active: 'submit',
          insight: true,
          topicRecommendation: false,
          literature: false,
          copy: true,
          richText: false,
          team: false,
          visual: true,
          videoScript: false,
          videoRender: false,
          pptOutline: false,
          articleOutline: false,
          longImageOutline: false,
          pptDesign: false,
          brief: false,
          storyline: false,
          meetingTemplates: false,
          meetingSessions: false,
          posterPlanB: false,
          posterPlanC: false,
          submit: true,
        },
        topics: [],
        copies: [],
        teamResult: null,
        videoResult: null,
        videoVersions: [],
        selectedVideoVersionId: null,
        pptResult: null,
        pptOutline: null,
        pptVersions: [],
        selectedPptVersionId: null,
        selectedPptTemplateId: null,
        contentBrief: null,
        generatedImages: [],
        selectedImages: [],
        insightSummary: '',
        hotInsightReport: null,
        recommendedTopics: [],
        selectedTopics: [],
        selectedCopies: [],
        copyRevisions: [],
        copyRevisionBase: '',
        entryContext: { intent: 'visual', source: 'poster' },
        pptWizard: null,
        videoWizard: null,
        visualWizard: null,
      },
    },
  ];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
  return ensureStorylineDemoSession(seeds);
}
