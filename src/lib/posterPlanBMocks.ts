export type PosterPlanBPhase = 'brief' | 'poster' | 'team' | 'veeva';

export interface PosterPlanBRequest {
  id: string;
  title: string;
  information: string;
  uploadFileName?: string;
  posterUrl: string;
  sourceKvUrl?: string;
  useCanva?: boolean;
  teamReviewStatus?: 'idle' | 'pending' | 'completed';
  veevaStatus?: 'idle' | 'prepared' | 'submitted';
  createdAt: number;
  /** 这张海报当前走到的步骤。旧数据没有该字段时按产物状态推断。 */
  phase?: PosterPlanBPhase;
  posterTitle?: string;
  posterCoreContent?: string;
  posterAudience?: string;
  posterTitleFont?: string;
  posterCoreFont?: string;
  posterRatio?: string;
  draftText?: string;
}

export interface PosterPlanBReference {
  id: string;
  name: string;
  url: string;
}

export interface PosterPlanBKvCandidate {
  id: string;
  title: string;
  url: string;
}

export interface PosterPlanBKvBrief {
  visualReferences: PosterPlanBReference[];
  requirement: string;
  colorPalette: string;
  count: number;
  ratio: string;
  styleId: string;
}

export const POSTER_PLAN_B_RATIOS = ['智能', '9:16', '2:3', '3:4', '1:1', '4:3', '3:2', '16:9'];

/** 系列海报四张主 KV。第一张是现有蓝黑赛车图，其余三张为同风格不同机位。 */
export const POSTER_PLAN_B_KV_MOCKS = [
  '/demo-assets/poster-studio/kv.png',
  '/demo-assets/poster-studio/kv-2.png',
  '/demo-assets/poster-studio/kv-3.png',
  '/demo-assets/poster-studio/kv-4.png',
];

export const POSTER_PLAN_B_STYLES = [
  { id: 'tech', name: '蓝黑科技', imageUrl: '/demo-assets/poster-studio/kv.png' },
  { id: 'academic', name: '医学学术', imageUrl: '/demo-assets/poster-studio/countdown-3.png' },
  { id: 'minimal', name: '清晰极简', imageUrl: '/image-templates/radimetrics.png' },
  { id: 'editorial', name: '数据编辑', imageUrl: '/image-templates/confidence-talk.png' },
  { id: 'energetic', name: '动感视觉', imageUrl: '/demo-assets/poster-studio/countdown-2.png' },
  { id: 'premium', name: '深色质感', imageUrl: '/demo-assets/poster-studio/countdown-1.png' },
];

export interface PosterPlanBState {
  draftText: string;
  uploadFileName?: string;
  kvBrief: PosterPlanBKvBrief;
  kvCandidates: PosterPlanBKvCandidate[];
  activeKvCandidateId: string | null;
  selectedKvId: string | null;
  uploadedKvFileName?: string;
  posterTitle: string;
  posterCoreContent: string;
  posterAudience: string;
  posterTitleFont: string;
  posterCoreFont: string;
  posterRatio: string;
  useCanva: boolean;
  requests: PosterPlanBRequest[];
  currentRequestId: string | null;
  mainKvUrl?: string;
  view?: 'list' | 'new';
}

export function emptyPosterPlanB(): PosterPlanBState {
  return {
    draftText: '',
    kvBrief: {
      visualReferences: [],
      requirement: '',
      colorPalette: '',
      count: 4,
      ratio: '4:3',
      styleId: 'tech',
    },
    kvCandidates: [],
    activeKvCandidateId: null,
    selectedKvId: null,
    posterTitle: '',
    posterCoreContent: '',
    posterAudience: '',
    posterTitleFont: 'Microsoft YaHei, PingFang SC, sans-serif',
    posterCoreFont: 'Microsoft YaHei, PingFang SC, sans-serif',
    posterRatio: '3:4',
    useCanva: false,
    requests: [],
    currentRequestId: null,
    view: 'new',
  };
}

function compactLine(text: string, fallback: string, max = 22): string {
  const line = text
    .split(/\r?\n/)
    .map((item) => item.trim())
    .find(Boolean);
  if (!line) return fallback;
  return line.length > max ? `${line.slice(0, max)}…` : line;
}

const POSTER_PLAN_B_FONT = 'Microsoft YaHei, PingFang SC, sans-serif';

export function posterPlanBPhase(item: PosterPlanBRequest): PosterPlanBPhase {
  if (item.phase) return item.phase;
  if (!item.posterUrl) return 'brief';
  if (item.veevaStatus === 'prepared' || item.veevaStatus === 'submitted') return 'veeva';
  if (item.teamReviewStatus === 'pending' || item.teamReviewStatus === 'completed') return 'team';
  return 'poster';
}

export function posterPlanBIsDraft(item: PosterPlanBRequest): boolean {
  return posterPlanBPhase(item) === 'brief' || !item.posterUrl;
}

export function posterPlanBStatusLabel(item: PosterPlanBRequest): string {
  if (posterPlanBIsDraft(item)) return '草稿';
  if (item.veevaStatus === 'submitted') return '已提交 Veeva';
  if (item.veevaStatus === 'prepared' || posterPlanBPhase(item) === 'veeva') return 'Veeva 审批中';
  if (item.teamReviewStatus === 'pending' || posterPlanBPhase(item) === 'team') return '意见收集中';
  if (item.teamReviewStatus === 'completed') return '意见已收集';
  return '已生成';
}

export function newPosterPlanBDraft(createdAt = Date.now()): PosterPlanBRequest {
  return {
    id: `poster_b_draft_${createdAt}`,
    title: '新海报',
    information: '',
    posterUrl: '',
    phase: 'brief',
    posterTitle: '',
    posterCoreContent: '',
    posterAudience: '',
    posterTitleFont: POSTER_PLAN_B_FONT,
    posterCoreFont: POSTER_PLAN_B_FONT,
    posterRatio: '3:4',
    useCanva: false,
    teamReviewStatus: 'idle',
    veevaStatus: 'idle',
    createdAt,
  };
}

export function syncPosterPlanBForm(next: PosterPlanBState): PosterPlanBState {
  const id = next.currentRequestId;
  if (!id) return next;
  return {
    ...next,
    requests: next.requests.map((item) => {
      if (item.id !== id) return item;
      const typedTitle = next.posterTitle.trim();
      return {
        ...item,
        title: typedTitle || (posterPlanBIsDraft(item) ? '新海报' : item.title),
        posterTitle: next.posterTitle,
        posterCoreContent: next.posterCoreContent,
        posterAudience: next.posterAudience,
        posterTitleFont: next.posterTitleFont,
        posterCoreFont: next.posterCoreFont,
        posterRatio: next.posterRatio,
        useCanva: next.useCanva,
        uploadFileName: next.uploadFileName,
        draftText: next.draftText,
      };
    }),
  };
}

export function posterPlanBTitle(text: string, fileName?: string): string {
  const fromText = compactLine(text, '', 18);
  if (fromText) return fromText;
  return fileName?.replace(/\.[^.]+$/, '') || '主KV延展海报';
}

export function buildPosterPlanBDataUrl(
  _productName: string,
  _information: string,
  _fileName?: string,
  sequence = 1,
  _sourceMode: 'kv' | 'direct' = 'kv'
): string {
  const posters = [
    '/demo-assets/poster-studio/countdown-3.png',
    '/demo-assets/poster-studio/countdown-2.png',
    '/demo-assets/poster-studio/countdown-1.png',
  ];
  return posters[(Math.max(1, sequence) - 1) % posters.length];
}
