import { MEETING_SLIDE_BG } from '@/lib/meetingSlideBg';
import type { PptSlide } from '@/types/content';
import type {
  PosterPlanBKvBrief,
  PosterPlanBKvCandidate,
  PosterPlanBReference,
} from '@/lib/posterPlanBMocks';

export type MeetingTemplateTab = 'poster' | 'ppt';
export type MeetingSessionTab = 'info' | 'poster' | 'ppt';

export function sessionMaterialsTab(
  _session: Pick<MeetingSession, 'info'> | null | undefined,
  requested?: MeetingSessionTab | null
): MeetingSessionTab {
  if (requested === 'poster' || requested === 'ppt' || requested === 'info') return requested;
  return 'info';
}
export type MeetingUpdateReason = 'template' | 'info';

export interface MeetingSpeaker {
  name: string;
  org: string;
}

export interface MeetingSessionInfo {
  title: string;
  date: string;
  venue: string;
  speakers: MeetingSpeaker[];
  agenda: string[];
}

export interface MeetingSession {
  id: string;
  name: string;
  info?: MeetingSessionInfo;
  infoParsed?: boolean;
  posterRatio?: string;
  useCanva?: boolean;
  posterReady: boolean;
  pptReady: boolean;
  posterUrl?: string;
  pptSlides?: PptSlide[];
  posterUpdateReasons?: MeetingUpdateReason[];
  pptUpdateReasons?: MeetingUpdateReason[];
}

export interface MeetingTaskProposal {
  theme: string;
  colorPalette: string;
  style: string;
  mainVisualElements: string;
  other: string;
}

export interface MeetingTemplateBrief {
  visualReferences: PosterPlanBReference[];
  requirement: string;
  posterRatio: string;
  posterTemplateFileName?: string;
  pptTemplateFileName?: string;
}

export interface MeetingMaterialsState {
  taskProposal?: MeetingTaskProposal;
  kvBrief: PosterPlanBKvBrief;
  kvCandidates: PosterPlanBKvCandidate[];
  activeKvCandidateId: string | null;
  selectedKvId: string | null;
  mainKvUrl?: string;
  uploadedKvFileName?: string;
  templateBrief: MeetingTemplateBrief;
  templatesReady: boolean;
  sessions: MeetingSession[];
  currentSessionId: string | null;
  templateTab: MeetingTemplateTab;
  sessionTab: MeetingSessionTab;
  /** 上传会议信息页上一次选择的物料，用来切换「生成会议物料」环节名称。 */
  outputKind: 'poster' | 'ppt' | null;
  showAllSessions: boolean;
  infoFormOpen: boolean;
  templatePosterUrl?: string;
  templatePptSlides?: PptSlide[];
}

export function emptyMeetingTaskProposal(): MeetingTaskProposal {
  return {
    theme: '',
    colorPalette: '',
    style: '',
    mainVisualElements: '',
    other: '',
  };
}

export function emptyMeetingMaterials(): MeetingMaterialsState {
  return {
    kvBrief: {
      visualReferences: [],
      requirement: '',
      colorPalette: '',
      count: 2,
      ratio: '16:9',
      styleId: 'tech',
    },
    kvCandidates: [],
    activeKvCandidateId: null,
    selectedKvId: null,
    templateBrief: {
      visualReferences: [],
      requirement: '',
      posterRatio: '3:4',
    },
    templatesReady: false,
    sessions: [],
    currentSessionId: null,
    templateTab: 'poster',
    sessionTab: 'info',
    outputKind: null,
    showAllSessions: false,
    infoFormOpen: false,
  };
}

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const MEETING_SERIES_TITLE = 'CKD 患者肾脏保护新进展研讨会';

const SESSION_INFO_PRESETS: Record<string, MeetingSessionInfo> = {
  上海场: {
    title: MEETING_SERIES_TITLE,
    date: '2026年8月12日',
    venue: '上海国际会议中心',
    speakers: [
      { name: '王敏 教授', org: '上海**医院肾内科' },
      { name: '陈浩 主任医师', org: '复旦大学附属**医院' },
    ],
    agenda: ['开场致辞', '主题报告', '病例讨论', '圆桌问答', '总结闭幕'],
  },
  北京场: {
    title: MEETING_SERIES_TITLE,
    date: '2026年7月26日',
    venue: '北京国家会议中心',
    speakers: [
      { name: '张三 教授', org: '北京**医科大学' },
      { name: '李四 副主任医师', org: '北京**医院糖尿病专病门诊' },
    ],
    agenda: ['主题报告', '专家讲座', '病例分享', '专题讨论', '互动交流'],
  },
  广州场: {
    title: MEETING_SERIES_TITLE,
    date: '2026年9月18日',
    venue: '广州白云国际会议中心',
    speakers: [
      { name: '刘洋 教授', org: '中山大学附属**医院' },
      { name: '赵倩 副主任医师', org: '南方医科大学**医院' },
    ],
    agenda: ['区域开场', '指南解读', '实践分享', '分组讨论', '闭幕致辞'],
  },
};

SESSION_INFO_PRESETS['广州区域会'] = SESSION_INFO_PRESETS['广州场'];

export function emptyMeetingSessionInfo(): MeetingSessionInfo {
  return { title: '', date: '', venue: '', speakers: [], agenda: [] };
}

export function meetingInfoForSession(name: string): MeetingSessionInfo {
  const preset = SESSION_INFO_PRESETS[name.trim()];
  if (preset) return { ...preset, speakers: [...preset.speakers], agenda: [...preset.agenda] };
  return {
    title: MEETING_SERIES_TITLE,
    date: '2026年10月16日',
    venue: `${name}会议中心`,
    speakers: [
      { name: '特邀专家 A', org: `${name}区域医学中心` },
      { name: '特邀专家 B', org: `${name}临床基地` },
    ],
    agenda: ['会议开场', '主题报告', '讨论交流', '茶歇', '会议结束'],
  };
}

export function buildSessionPosterDataUrl(sessionName: string, info: MeetingSessionInfo): string {
  const blueBlackPosters = [
    '/demo-assets/poster-studio/countdown-3.png',
    '/demo-assets/poster-studio/countdown-2.png',
    '/demo-assets/poster-studio/countdown-1.png',
  ];
  const posterIndex =
    [...sessionName].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
    blueBlackPosters.length;
  if (info) return blueBlackPosters[posterIndex];
  const speakers = info.speakers
    .slice(0, 2)
    .map(
      (speaker, index) => `
  <rect x="72" y="${786 + index * 106}" width="430" height="92" rx="16" fill="rgba(255,255,255,.08)" stroke="rgba(255,196,196,.28)"/>
  <circle cx="118" cy="${832 + index * 106}" r="26" fill="#f3c4c4"/>
  <text x="158" y="${826 + index * 106}" font-family="Microsoft YaHei,Arial,sans-serif" font-size="22" font-weight="800" fill="#fff">${escapeXml(speaker.name)}</text>
  <text x="158" y="${854 + index * 106}" font-family="Microsoft YaHei,Arial,sans-serif" font-size="16" fill="#f3c8c8">${escapeXml(speaker.org)}</text>`
    )
    .join('');
  const agenda = info.agenda
    .slice(0, 5)
    .map(
      (item, index) =>
        `<circle cx="576" cy="${806 + index * 46}" r="5" fill="#ffb4b4"/><text x="596" y="${814 + index * 46}">${escapeXml(item)}</text>`
    )
    .join('');
  const id = sessionName.replace(/\s+/g, '');
  return svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1520">
  <defs>
    <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#24030c"/>
      <stop offset=".48" stop-color="#7b0b19"/>
      <stop offset="1" stop-color="#130209"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1520" fill="url(#${id}bg)"/>
  <rect x="72" y="72" width="132" height="44" rx="22" fill="#fff"/>
  <text x="96" y="102" font-family="Arial,sans-serif" font-size="22" font-weight="800" fill="#103C8F">Bayer</text>
  <text x="72" y="168" font-family="Arial,sans-serif" font-size="20" font-weight="700" letter-spacing="3" fill="#ffd8d8">${escapeXml(sessionName)}</text>
  <text x="72" y="238" font-family="Microsoft YaHei,Arial,sans-serif" font-size="48" font-weight="900" fill="#fff">CKD 患者肾脏保护</text>
  <text x="72" y="304" font-family="Microsoft YaHei,Arial,sans-serif" font-size="48" font-weight="900" fill="#fff">新进展研讨会</text>
  <rect x="72" y="450" width="936" height="250" rx="28" fill="rgba(255,255,255,.08)" stroke="rgba(255,196,196,.25)"/>
  <text x="104" y="518" font-family="Microsoft YaHei,Arial,sans-serif" font-size="20" font-weight="800" fill="#ffd4d4">会议时间</text>
  <text x="104" y="566" font-family="Microsoft YaHei,Arial,sans-serif" font-size="32" font-weight="800" fill="#fff">${escapeXml(info.date)}</text>
  <text x="104" y="624" font-family="Microsoft YaHei,Arial,sans-serif" font-size="20" font-weight="800" fill="#ffd4d4">会议地点</text>
  <text x="104" y="672" font-family="Microsoft YaHei,Arial,sans-serif" font-size="32" font-weight="800" fill="#fff">${escapeXml(info.venue)}</text>
  <text x="72" y="760" font-family="Microsoft YaHei,Arial,sans-serif" font-size="22" font-weight="800" fill="#ffd4d4">会议嘉宾</text>
  ${speakers}
  <text x="560" y="760" font-family="Microsoft YaHei,Arial,sans-serif" font-size="22" font-weight="800" fill="#ffd4d4">会议议程</text>
  <g font-family="Microsoft YaHei,Arial,sans-serif" font-size="20" fill="#fff">${agenda}</g>
  <text x="72" y="1438" font-family="Microsoft YaHei,Arial,sans-serif" font-size="18" fill="#ffc9c9">仅供医学专业人士学术交流  ·  不用于对公众宣传</text>
</svg>`);
}

function fitSlideText(text: string, max: number): string {
  const value = text.trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}

function meetingSlideSvg(
  kicker: string,
  title: string,
  lines: string[],
  index: number
): string {
  const variant = ((Math.max(1, index) - 1) % 5) + 1;
  const gid = `kvSlide${index}${variant}`;
  const safeLines = lines.map((line) => line.trim()).filter(Boolean).slice(0, 5);
  const titleSize = title.trim().length > 16 ? 36 : title.trim().length > 11 ? 44 : 52;
  const font = 'Microsoft YaHei, PingFang SC, sans-serif';
  const bg = `<image data-edit-id="el-bg" href="${MEETING_SLIDE_BG}" xlink:href="${MEETING_SLIDE_BG}" x="0" y="0" width="1280" height="720" preserveAspectRatio="xMidYMid slice"/>`;
  const page = `<text data-edit-id="el-page" x="1216" y="684" text-anchor="end" font-family="${font}" font-size="16" font-weight="700" fill="#d7ecff">0${index}</text>`;
  const kickerText = `<text data-edit-id="el-kicker" x="72" y="108" font-family="${font}" font-size="16" font-weight="700" letter-spacing="2" fill="#8fd4ff">${escapeXml(fitSlideText(kicker, 28))}</text>`;
  const tick = `<rect x="72" y="58" width="28" height="8" rx="4" fill="#3eadfc"/>`;

  let body = '';
  if (variant === 2) {
    body = safeLines
      .map((line, lineIndex) => {
        const y = 236 + lineIndex * 92;
        return `<rect x="72" y="${y}" width="680" height="78" rx="16" fill="rgba(4,16,36,.72)" stroke="rgba(143,212,255,.42)"/>
        <text data-edit-id="el-line-${lineIndex}" x="100" y="${y + 48}" font-family="${font}" font-size="24" font-weight="700" fill="#fff">${escapeXml(fitSlideText(line, 24))}</text>`;
      })
      .join('');
  } else if (variant === 3) {
    body = safeLines
      .map((line, lineIndex) => {
        const y = 248 + lineIndex * 78;
        return `<circle cx="96" cy="${y + 22}" r="16" fill="#123a62" stroke="#3eadfc"/>
        <text x="96" y="${y + 28}" text-anchor="middle" font-family="${font}" font-size="14" font-weight="800" fill="#d7ecff">${lineIndex + 1}</text>
        <text data-edit-id="el-line-${lineIndex}" x="132" y="${y + 30}" font-family="${font}" font-size="24" font-weight="700" fill="#fff">${escapeXml(fitSlideText(line, 22))}</text>`;
      })
      .join('');
  } else if (variant === 4) {
    body = safeLines
      .map(
        (line, lineIndex) =>
          `<text data-edit-id="el-line-${lineIndex}" x="640" y="${360 + lineIndex * 48}" text-anchor="middle" font-family="${font}" font-size="26" font-weight="700" fill="#fff">${escapeXml(fitSlideText(line, 18))}</text>`
      )
      .join('');
  } else {
    const lineStart = variant === 5 ? 530 : 340;
    body = safeLines
      .map(
        (line, lineIndex) =>
          `<text data-edit-id="el-line-${lineIndex}" x="72" y="${lineStart + lineIndex * 42}" font-family="${font}" font-size="24" fill="#e7f4ff">${escapeXml(fitSlideText(line, 28))}</text>`
      )
      .join('');
  }

  const titleX = variant === 4 ? 640 : 72;
  const titleY = variant === 4 ? 278 : variant === 3 ? 196 : variant === 5 ? 470 : 196;
  const titleAnchor = variant === 4 ? ' text-anchor="middle"' : '';
  const scrim =
    variant === 3
      ? `<rect x="0" y="0" width="760" height="720" fill="#07111f"/>
         <rect x="760" y="0" width="4" height="720" fill="#3eadfc"/>`
        : variant === 4
          ? `<rect width="1280" height="720" fill="rgba(2,8,20,.28)"/>
             <rect x="250" y="188" width="780" height="320" rx="24" fill="rgba(3,12,28,.62)" stroke="rgba(143,212,255,.4)"/>`
        : variant === 5
          ? `<defs><linearGradient id="${gid}scrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020814" stop-opacity="0.05"/><stop offset=".55" stop-color="#020814" stop-opacity="0.2"/><stop offset="1" stop-color="#020814" stop-opacity="0.88"/></linearGradient></defs><rect width="1280" height="720" fill="url(#${gid}scrim)"/>`
          : `<defs><linearGradient id="${gid}scrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#020814" stop-opacity="0.92"/><stop offset=".46" stop-color="#020814" stop-opacity="0.78"/><stop offset=".74" stop-color="#020814" stop-opacity="0.16"/><stop offset="1" stop-color="#020814" stop-opacity="0.02"/></linearGradient></defs><rect width="1280" height="720" fill="url(#${gid}scrim)"/>`;
  const kickerNode = variant === 4 ? '' : kickerText;
  const tickNode = variant === 4 ? '' : tick;
  const titleFill = '#ffffff';

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1280 720">
  ${bg}
  ${scrim}
  ${tickNode}
  ${kickerNode}
  <text data-edit-id="el-title" x="${titleX}" y="${titleY}"${titleAnchor} font-family="${font}" font-size="${titleSize}" font-weight="800" fill="${titleFill}">${escapeXml(fitSlideText(title, variant === 4 ? 16 : 22))}</text>
  ${body}
  ${page}
</svg>`;
}

export const MEETING_PPT_TEMPLATE_SLIDES: PptSlide[] = [
  {
    page: 1,
    title: '会议开场页',
    bullets: ['系列会议主视觉', '会议主题与主KV'],
    svg: meetingSlideSvg('BAYER · 会议模板', '会议开场', ['沿用系列主KV', '确认会议主题与合规声明'], 1),
  },
  {
    page: 2,
    title: '主席与主持人介绍页',
    bullets: ['主席介绍', '主持人介绍'],
    svg: meetingSlideSvg('BAYER · 会议模板', '主席与主持人介绍', ['主席席位与单位', '主持人串场职责'], 2),
  },
  {
    page: 3,
    title: '会议议程页',
    bullets: ['时间', '议题', '讲者'],
    svg: meetingSlideSvg('BAYER · 会议模板', '会议议程', ['时间 / 议题 / 讲者', '可按场次替换具体信息'], 3),
  },
  {
    page: 4,
    title: '讨论或茶歇页',
    bullets: ['互动讨论', '茶歇安排'],
    svg: meetingSlideSvg('BAYER · 会议模板', '讨论或茶歇', ['互动问答', '茶歇与合影安排'], 4),
  },
  {
    page: 5,
    title: '会议结束页',
    bullets: ['致谢', '合规声明'],
    svg: meetingSlideSvg('BAYER · 会议模板', '会议结束', ['感谢参会', '仅供医学专业人士学术交流'], 5),
  },
];

export function buildSessionPptSlides(sessionName: string, info: MeetingSessionInfo): PptSlide[] {
  return [
    {
      page: 1,
      title: `${sessionName} · 会议开场`,
      bullets: [info.title, info.date, info.venue],
      svg: meetingSlideSvg(`${sessionName} · 开场`, info.title, [info.date, info.venue], 1),
    },
    {
      page: 2,
      title: `${sessionName} · 主席与主持人`,
      bullets: info.speakers.map((item) => `${item.name}  ${item.org}`),
      svg: meetingSlideSvg(
        `${sessionName} · 嘉宾`,
        '主席与主持人介绍',
        info.speakers.slice(0, 3).map((item) => `${item.name}  ${item.org}`),
        2
      ),
    },
    {
      page: 3,
      title: `${sessionName} · 会议议程`,
      bullets: info.agenda,
      svg: meetingSlideSvg(`${sessionName} · 议程`, '会议议程', info.agenda.slice(0, 5), 3),
    },
    {
      page: 4,
      title: `${sessionName} · 讨论或茶歇`,
      bullets: ['互动讨论', '茶歇交流'],
      svg: meetingSlideSvg(`${sessionName} · 讨论`, '讨论或茶歇', ['互动问答', '茶歇与会间交流'], 4),
    },
    {
      page: 5,
      title: `${sessionName} · 会议结束`,
      bullets: ['感谢参会', '合规声明'],
      svg: meetingSlideSvg(`${sessionName} · 结束`, '会议结束', ['感谢莅临', '仅供医学专业人士学术交流'], 5),
    },
  ];
}

export const MEETING_POSTER_TEMPLATE_URL = '/demo-assets/poster-studio/meeting-poster-template.png';
export const MEETING_POSTER_TEMPLATE_REGIONS = ['会议名称', '时间', '地点', '专家信息'];

export const MEETING_KV_CAPTION =
  '主KV确定本次系列会议的蓝黑竞速视觉。后续海报模板、串场PPT模板和各场次物料将沿用同一套风格。';

function compact(text: string): string {
  return text.replace(/\s+/g, '');
}

export function isGenerateMeetingTemplatesIntent(text: string): boolean {
  const t = compact(text);
  return /生成会议模板|生成海报模板|生成串场PPT模板/.test(t);
}

export function isAddMeetingSessionIntent(text: string): boolean {
  const t = compact(text);
  return /新增场次|创建场次|添加场次/.test(t);
}

export function downloadConferenceInfoTemplate() {
  const csv = [
    '会议名称,会议时间,会议地点,主办方,会议主题,嘉宾,议程要点,备注',
    'CKD患者肾脏保护新进展研讨会,2026-10-18 09:00,上海国际会议中心,拜耳医药保健,肾脏保护新进展,张三教授；李四主任,开场致辞 | 主题报告 | 圆桌讨论,请按实际会议信息替换本行后上传',
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '会议信息模板.csv';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function isUploadMeetingInfoIntent(text: string): boolean {
  return /上传会议信息/.test(compact(text));
}

export function isFillMeetingInfoIntent(text: string): boolean {
  return /填写会议信息/.test(compact(text));
}

export function isGenerateSessionPosterIntent(text: string): boolean {
  const t = compact(text);
  return /生成会议海报|帮我生成会议海报|做一张会议海报/.test(t) || t === '生成海报' || t === '做一张海报';
}

export function isGenerateSessionPptIntent(text: string): boolean {
  const t = compact(text);
  return /生成会议串场PPT|生成串场PPT|生成串场ppt|生成串场幻灯|做串场PPT/.test(t);
}

export function isViewAllSessionsIntent(text: string): boolean {
  return /查看全部场次/.test(compact(text));
}

export function isViewMeetingTemplatesIntent(text: string): boolean {
  return /查看会议模板/.test(compact(text));
}

export function parseViewSessionIntent(text: string): string | null {
  const t = compact(text);
  const matched = t.match(/^查看(.+场)$/) || t.match(/^查看(广州区域会)$/);
  return matched?.[1] || null;
}

export function currentMeetingSession(
  materials: MeetingMaterialsState | null | undefined
): MeetingSession | null {
  if (!materials?.currentSessionId) return materials?.sessions[0] || null;
  return materials.sessions.find((item) => item.id === materials.currentSessionId) || null;
}

export function meetingSessionChips(materials: MeetingMaterialsState): string[] {
  if (!materials.templatesReady) return ['生成主KV', '添加会议参考资料'];
  if (!materials.sessions.length) return ['新增场次', '查看会议模板'];
  const session = currentMeetingSession(materials);
  if (!session?.infoParsed) return ['上传会议信息', '查看会议模板'];
  const chips: string[] = [];
  if (!session.posterReady) chips.push('生成会议海报');
  if (!session.pptReady) chips.push('生成会议串场PPT');
  chips.push('新增场次');
  if (chips.length < 3) chips.push('查看会议模板');
  return chips;
}
