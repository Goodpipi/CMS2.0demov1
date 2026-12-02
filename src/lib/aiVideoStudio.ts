import type { LibraryItem } from '@/types/library';

export type AiVideoAssetKind =
  | 'script'
  | 'character'
  | 'scene'
  | 'clip'
  | 'voice'
  | 'music'
  | 'subtitle';

export interface AiVideoFocus {
  id: string;
  kind: AiVideoAssetKind;
  label: string;
}

export interface AiVideoClip {
  id: string;
  name: string;
  duration: number;
  start: number;
  end: number;
  thumb: string;
  summary: string;
  line: string;
}

export interface AiVideoCharacter {
  id: string;
  name: string;
  role: string;
  thumb: string;
  note: string;
}

export interface AiVideoScene {
  id: string;
  name: string;
  thumb: string;
  note: string;
}

export interface AiVideoSubtitle {
  id: string;
  clipId: string;
  offset: number;
  duration: number;
  text: string;
}

export const AI_VIDEO_SRC = '/demo-assets/1488265506.mp4';

const STILLS = [
  '/demo-assets/video-studio/clip-1.jpg',
  '/demo-assets/video-studio/clip-2.jpg',
  '/demo-assets/video-studio/clip-3.jpg',
  '/demo-assets/video-studio/clip-4.jpg',
];

export const AI_VIDEO_SCRIPT = {
  id: 'script-main',
  title: '认识尿白蛋白',
  pages: [
    { time: '00:00–00:08', shot: '社区诊室，医生面对患者', line: '定期看尿白蛋白，能更早发现肾脏变化。' },
    { time: '00:08–00:15', shot: '检验窗口，特写检测单', line: '它反映的是尿液里微量白蛋白的情况。' },
    { time: '00:15–00:23', shot: '居家餐桌，患者记录饮食', line: '回家后继续记录血压、饮食和复查时间。' },
    { time: '00:23–00:30', shot: '诊室，医生给出复查建议', line: '有变化就按时复查，别等到不舒服才处理。' },
  ],
};

export const AI_VIDEO_CHARACTERS: AiVideoCharacter[] = [
  { id: 'role-doctor', name: '林医生', role: '社区全科医生', thumb: STILLS[0], note: '白大褂，语气平稳，面向患者解释指标。' },
  { id: 'role-patient', name: '张阿姨', role: '社区居民', thumb: STILLS[2], note: '日常着装，在诊室和家中出现。' },
];

export const AI_VIDEO_SCENES: AiVideoScene[] = [
  { id: 'scene-clinic', name: '社区诊室', thumb: STILLS[0], note: '明亮诊室，桌面上有病历和检测单。' },
  { id: 'scene-lab', name: '检验窗口', thumb: STILLS[1], note: '窗口与检测单特写，避免出现真实患者信息。' },
  { id: 'scene-home', name: '居家餐桌', thumb: STILLS[2], note: '家中自然光，碗筷和记录本。' },
];

export const AI_VIDEO_CLIPS: AiVideoClip[] = [
  { id: 'clip-1', name: '诊室提问', duration: 8, start: 0, end: 8, thumb: STILLS[0], summary: '医生询问近期检查，引出尿白蛋白。', line: '定期看尿白蛋白，能更早发现肾脏变化。' },
  { id: 'clip-2', name: '指标说明', duration: 7, start: 8, end: 15, thumb: STILLS[1], summary: '用检测单解释这项指标在看什么。', line: '它反映的是尿液里微量白蛋白的情况。' },
  { id: 'clip-3', name: '居家记录', duration: 8, start: 15, end: 23, thumb: STILLS[2], summary: '患者在家记录血压、饮食和复查安排。', line: '回家后继续记录血压、饮食和复查时间。' },
  { id: 'clip-4', name: '复查提醒', duration: 7, start: 23, end: 30, thumb: STILLS[3], summary: '回到诊室，强调按时复查。', line: '有变化就按时复查，别等到不舒服才处理。' },
];

export const AI_VIDEO_SUBTITLES: AiVideoSubtitle[] = [
  { id: 'sub-1', clipId: 'clip-1', offset: 1, duration: 5, text: '尿白蛋白可以更早反映肾脏变化' },
  { id: 'sub-2', clipId: 'clip-2', offset: 0.5, duration: 5, text: '它看的是尿液里的微量白蛋白' },
  { id: 'sub-3', clipId: 'clip-3', offset: 1, duration: 5, text: '回家也要记下血压和饮食' },
  { id: 'sub-4', clipId: 'clip-4', offset: 0.6, duration: 5, text: '有变化就按时复查' },
];

export const AI_VIDEO_VOICE = { id: 'voice-main', name: '全片旁白', duration: 30 };
export const AI_VIDEO_MUSIC = { id: 'music-main', name: '轻柔铺底', duration: 30 };

export const AI_VIDEO_REFERENCE_ITEMS: LibraryItem[] = [
  {
    id: 9101,
    cat: '参考文献',
    title: '慢性肾脏病筛查要点摘录',
    meta: 'PDF · 参考文献',
    cms: false,
    def: false,
    referenced: true,
    addedAt: Date.now(),
  },
  {
    id: 9102,
    cat: '品牌元素',
    title: '品牌标识与标准色',
    meta: 'PNG · 品牌元素',
    cms: false,
    def: false,
    referenced: true,
    addedAt: Date.now(),
  },
  {
    id: 9103,
    cat: '参考素材',
    title: '诊室参考画面',
    meta: 'JPG · 用户上传',
    cms: false,
    def: false,
    referenced: true,
    addedAt: Date.now(),
  },
  {
    id: 9104,
    cat: '参考素材',
    title: '旁白语气参考',
    meta: '音频 · 用户上传',
    cms: false,
    def: false,
    referenced: true,
    addedAt: Date.now(),
  },
];

export function placeClips(clips: AiVideoClip[]): AiVideoClip[] {
  let cursor = 0;
  return clips.map((clip) => {
    const next = { ...clip, start: cursor, end: cursor + clip.duration };
    cursor += clip.duration;
    return next;
  });
}

export function timelineDuration(clips: AiVideoClip[]): number {
  return clips.reduce((sum, clip) => sum + clip.duration, 0);
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function formatRange(start: number, end: number): string {
  return `${formatClock(start)}–${formatClock(end)}`;
}

export function focusForClip(clips: AiVideoClip[], id: string): AiVideoFocus | null {
  const index = clips.findIndex((clip) => clip.id === id);
  const clip = clips[index];
  if (!clip) return null;
  return {
    id: clip.id,
    kind: 'clip',
    label: `[视频片段 ${String(index + 1).padStart(2, '0')} · ${formatRange(clip.start, clip.end)}]`,
  };
}

export function focusForAsset(kind: AiVideoAssetKind, id: string, name: string, extra = ''): AiVideoFocus {
  const prefix =
    kind === 'script'
      ? '分镜脚本'
      : kind === 'character'
        ? '人物'
        : kind === 'scene'
          ? '场景'
          : kind === 'voice'
            ? '旁白'
            : kind === 'music'
              ? '背景音乐'
              : '字幕';
  return { id, kind, label: extra ? `[${prefix} · ${name} · ${extra}]` : `[${prefix} · ${name}]` };
}

export function replyForVideoStudio(text: string, focus: AiVideoFocus | null): string {
  const request = text.trim().slice(0, 80);
  const scope = focus ? `已按 ${focus.label} 理解这条修改。` : '已按整条视频理解这条修改。';
  return `${scope}${request ? `需求是「${request}」。` : ''}演示环境不会重新生成成片，你可以继续调整时间轴，或换一个对象再说。`;
}

export function subtitleSpan(clips: AiVideoClip[], subtitle: AiVideoSubtitle): { start: number; end: number } | null {
  const clip = clips.find((item) => item.id === subtitle.clipId);
  if (!clip) return null;
  const start = clip.start + subtitle.offset;
  return { start, end: Math.min(clip.end, start + subtitle.duration) };
}
