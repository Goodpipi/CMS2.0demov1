import type { Lang } from '@/lib/i18n';
import { translateUi } from '@/lib/i18n';
import type { PptOutline, PptSlide } from '@/types/content';
import {
  localizePptOutline,
  WORKSPACE_MOCK_PPT_OUTLINE,
  WORKSPACE_MOCK_PPT_OUTLINE_EN,
} from '@/lib/workspaceMocks';
import { localizePptSpeakerNotes } from '@/lib/xareltoPptMock';

export type GenerationStage = 'storyline' | 'outline' | 'ppt';

export type GenerationLangIntent = {
  lang: Lang;
  stage: GenerationStage | 'notes' | null;
  /** 语句同时要求生成，而不只是指定语言 */
  generate: boolean;
};

export function generationLangLabel(lang: Lang): string {
  return lang === 'en' ? 'English' : '中文';
}

const EN_RE = /英文|英语|\benglish\b/i;
const ZH_RE = /中文|汉语|\bchinese\b/i;
const NOTES_RE = /备注|演讲者|speaker\s*notes?/i;
const STORYLINE_RE = /故事线|storyline/i;
const OUTLINE_RE = /页面脚本|脚本|大纲|outline|script/i;
const PPT_RE = /ppt|幻灯|演示文稿|deck|slides?/i;
const GENERATE_RE = /生成|创建|制作|写|输出|generate|create|make|write/i;

/** 从对话中识别「用某种语言生成某环节」的明确指定；翻译指令交给既有 PPT 翻译处理 */
export function parseGenerationLangIntent(text: string): GenerationLangIntent | null {
  const value = text.trim();
  if (!value || /翻译|translate/i.test(value)) return null;
  const en = EN_RE.test(value);
  const zh = ZH_RE.test(value);
  if (en === zh) return null;
  const lang: Lang = en ? 'en' : 'zh';
  let stage: GenerationLangIntent['stage'] = null;
  if (NOTES_RE.test(value)) stage = 'notes';
  else if (STORYLINE_RE.test(value)) stage = 'storyline';
  else if (OUTLINE_RE.test(value) && !/ppt.*大纲|大纲.*ppt/i.test(value)) stage = 'outline';
  else if (/ppt\s*大纲|大纲.*ppt/i.test(value)) stage = 'outline';
  else if (PPT_RE.test(value)) stage = 'ppt';
  const generate = GENERATE_RE.test(value);
  if (!stage && !generate) return null;
  return { lang, stage, generate };
}

export function stageForActiveTab(active: string | null | undefined): GenerationStage {
  if (active === 'storyline') return 'outline';
  if (active === 'ppt-outline' || active === 'ppt-design') return 'ppt';
  return 'storyline';
}

export function generationCommandFor(stage: GenerationStage): string {
  if (stage === 'storyline') return '生成故事线';
  if (stage === 'outline') return '生成PPT大纲';
  return '生成PPT';
}

function toEnglish(value: string | undefined): string | undefined {
  return value ? translateUi(value) : value;
}

/** 生成用的大纲副本：样稿大纲可整体换成对应语言版本，其余文本按内置词表翻译为英文 */
export function outlineForGeneration(outline: PptOutline, lang: Lang): PptOutline {
  const swapped = localizePptOutline(outline, lang) ?? outline;
  if (lang !== 'en') return swapped;
  return {
    ...swapped,
    title: toEnglish(swapped.title) || swapped.title,
    audience: toEnglish(swapped.audience) || swapped.audience,
    scenario: toEnglish(swapped.scenario) || swapped.scenario,
    chapters: swapped.chapters.map((chapter) => ({
      ...chapter,
      title: toEnglish(chapter.title) || chapter.title,
      pages: chapter.pages.map((page) => ({
        ...page,
        storylinePoint: toEnglish(page.storylinePoint),
        title: toEnglish(page.title) || page.title,
        bullets: page.bullets.map((bullet) => toEnglish(bullet) || bullet),
        speakerNotes: toEnglish(page.speakerNotes),
        visualSuggestion: toEnglish(page.visualSuggestion),
      })),
    })),
  };
}

function outlineNotePairs(): Array<{ zh: string; en: string }> {
  const zhPages = WORKSPACE_MOCK_PPT_OUTLINE.chapters.flatMap((chapter) => chapter.pages);
  const enPages = WORKSPACE_MOCK_PPT_OUTLINE_EN.chapters.flatMap((chapter) => chapter.pages);
  const pairs: Array<{ zh: string; en: string }> = [];
  zhPages.forEach((page, index) => {
    const zh = (page.speakerNotes || '').trim();
    const en = (enPages[index]?.speakerNotes || '').trim();
    if (zh && en) pairs.push({ zh, en });
  });
  return pairs;
}

const OUTLINE_NOTE_PAIRS = outlineNotePairs();

/** 演讲者备注按指定语言转换：样稿备注可双向切换，其余仅能按词表译为英文 */
export function slidesWithNotesLang(slides: PptSlide[], lang: Lang): PptSlide[] {
  const localized = localizePptSpeakerNotes(slides, lang);
  let changed = localized !== slides;
  const next = localized.map((slide) => {
    const notes = (slide.speakerNotes || '').trim();
    if (!notes) return slide;
    const pair = OUTLINE_NOTE_PAIRS.find((item) => item.zh === notes || item.en === notes);
    if (pair) {
      const target = lang === 'en' ? pair.en : pair.zh;
      if (target === notes) return slide;
      changed = true;
      return { ...slide, speakerNotes: target };
    }
    if (lang !== 'en') return slide;
    const translated = translateUi(notes);
    if (translated === notes) return slide;
    changed = true;
    return { ...slide, speakerNotes: translated };
  });
  return changed ? next : slides;
}
