export type ComplianceRiskLevel = 'low' | 'medium' | 'high' | 'extreme';

export interface StorylineComplianceIssue {
  id: string;
  quote: string;
  quoteEn: string;
  type: string;
  reason: string;
  suggestion: string;
  /** 低 / 中 / 高 / 极高 */
  risk: ComplianceRiskLevel;
}

export const COMPLIANCE_RISK_LABELS: Record<ComplianceRiskLevel, string> = {
  low: '低风险',
  medium: '中风险',
  high: '高风险',
  extreme: '极高风险',
};

const RISK_RANK: Record<ComplianceRiskLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
  extreme: 4,
};

export function maxComplianceRisk(
  risks: Array<ComplianceRiskLevel | undefined | null>
): ComplianceRiskLevel | null {
  let best: ComplianceRiskLevel | null = null;
  for (const risk of risks) {
    if (!risk) continue;
    if (!best || RISK_RANK[risk] > RISK_RANK[best]) best = risk;
  }
  return best;
}

export const STORYLINE_COMPLIANCE_ISSUES: StorylineComplianceIssue[] = [
  {
    id: 'all-patients', quote: '适用于所有患者', quoteEn: 'suitable for every patient',
    type: '未限定适用人群',
    reason: '这句草稿把产品的适用范围扩大到了所有患者，缺少对应的来源和限定条件。',
    suggestion: '删去泛化结论，按本次任务所引用的获批资料准确注明适用人群和使用条件。',
    risk: 'medium',
  },
  {
    id: 'absolute-claim',
    quote: '现有治疗没有解决这个问题',
    quoteEn: 'current therapy has not solved this problem',
    type: '绝对化表述',
    reason: '“没有解决”对现有治疗作了绝对否定，没有限定研究人群、随访时间和证据来源，容易被理解成疗效承诺，或贬低正在使用的方案。',
    suggestion: '改为“在 LEADER 中，超过 80% 的患者已使用 RASi，仍有约 50% 的患者 UACR 继续升高”，并说明这是该研究中的观察，不是对所有治疗的结论。',
    risk: 'extreme',
  },
  {
    id: 'efficacy-absolute',
    quote: '越低越好',
    quoteEn: 'lower is better',
    type: '疗效绝对化',
    reason: '“越低越好”把 UACR 下降说成没有边界的获益，缺少安全范围和适用人群，不符合疾病教育材料对疗效表述的要求。',
    suggestion: '改为“在评估获益与安全性之后，指南支持把 UACR 降到更低的管理目标”，不要使用“越低越好”。',
    risk: 'high',
  },
  {
    id: 'undue-direction',
    quote: '指南说你应该管，工具已经齐了',
    quoteEn: 'guidance says you should, and the tools are ready',
    type: '不当行动引导',
    reason: '这句话把指南写成对医生的强制指令，并暗示现有工具已经足以作出治疗决定，可能引导超出说明书或个体化评估的处方行为。',
    suggestion: '改为“指南更新了内分泌科对 UACR 的管理建议。具体路径需要结合患者情况，并遵守相应药品的说明书”。',
    risk: 'low',
  },
];

export interface StorylineSegment {
  text: string;
  issue?: StorylineComplianceIssue;
  start: number;
  end: number;
}

const PROMO_PAGE_SAMPLES: Record<'zh' | 'en', string[]> = {
  zh: ['现有治疗没有解决这个问题', '把 UACR 降得越低越好', '指南说你应该管，工具已经齐了'],
  en: [
    'current therapy has not solved this problem',
    'aiming for lower is better',
    'guidance says you should, and the tools are ready',
  ],
};

export function textHasComplianceIssue(text: string): boolean {
  return splitStorylineCompliance(text).some((segment) => segment.issue);
}

export function pageBulletsHaveCompliance(bullets?: string[]): boolean {
  return (bullets || []).some((bullet) => textHasComplianceIssue(bullet));
}

export function highestRiskInText(text: string): ComplianceRiskLevel | null {
  return maxComplianceRisk(
    splitStorylineCompliance(text).map((segment) => segment.issue?.risk)
  );
}

export function highestRiskInBullets(bullets?: string[]): ComplianceRiskLevel | null {
  return maxComplianceRisk((bullets || []).map((bullet) => highestRiskInText(bullet)));
}

export interface ComplianceHit {
  issue: StorylineComplianceIssue;
  quote: string;
}

/** 内置样稿原图的页码，拖拽排序或插入其他页后仍沿用原图的问题。 */
const PROMO_PPT_SLIDE_ISSUE_IDS: Record<number, string[]> = {
  4: ['absolute-claim'],
  6: ['absolute-claim', 'efficacy-absolute', 'undue-direction'],
  12: ['efficacy-absolute'],
};

export function complianceHitsInText(text: string): ComplianceHit[] {
  const hits: ComplianceHit[] = [];
  const seen = new Set<string>();
  for (const segment of splitStorylineCompliance(text)) {
    if (!segment.issue || seen.has(segment.issue.id)) continue;
    seen.add(segment.issue.id);
    hits.push({ issue: segment.issue, quote: segment.text });
  }
  return hits;
}

export function complianceHitsForSlide(
  slide: { page?: number; title?: string; bullets?: string[]; speakerNotes?: string; imageUrl?: string; svg?: string },
  promoDemo = false,
  lang: 'zh' | 'en' = 'zh'
): ComplianceHit[] {
  const fromText = complianceHitsInText(
    [slide.title || '', ...(slide.bullets || []), slide.speakerNotes || ''].join('\n')
  );
  if (!promoDemo) return fromText;
  let sourceImage = slide.imageUrl;
  if (!sourceImage && slide.svg?.includes('/xarelto-af-ppt/')) {
    // 保存手动编辑后只保留 SVG，样稿的原图仍在背景元素上。
    const background = slide.svg.match(/<image\b[^>]*\sdata-edit-id=["']el-bg["'][^>]*>/i)?.[0];
    sourceImage = background?.match(/\s(?:xlink:)?href=["']([^"']+)["']/i)?.[1];
  }
  const path = sourceImage?.split(/[?#]/, 1)[0];
  const sourcePage = path?.match(/(?:^|\/)xarelto-af-ppt\/slide-(\d+)(?:-[\w-]+)?\.jpg$/i);
  if (!sourcePage) return fromText;
  const ids = PROMO_PPT_SLIDE_ISSUE_IDS[Number(sourcePage[1])] || [];
  const extra = ids.flatMap((id) => {
    if (fromText.some((hit) => hit.issue.id === id)) return [];
    const issue = STORYLINE_COMPLIANCE_ISSUES.find((item) => item.id === id);
    if (!issue) return [];
    return [{ issue, quote: lang === 'en' ? issue.quoteEn : issue.quote }];
  });
  return [...extra, ...fromText];
}

function isComplianceSamplePage(page: { kind?: string; title?: string; bullets?: string[] }): boolean {
  if (!page.bullets?.length) return false;
  if (page.kind && page.kind !== 'content') return false;
  return !/封面|目录|封底|Cover|Contents|Thank/i.test(page.title || '');
}

/** 演示用：医学与推广内容 PPT 的页面脚本里放入几条可点开的不合规核心观点。 */
export function withPromoPageComplianceSamples<T extends { chapters: Array<{ pages: Array<{ kind?: string; title: string; bullets: string[] }> }> }>(
  outline: T,
  lang: 'zh' | 'en'
): T {
  const needles = STORYLINE_COMPLIANCE_ISSUES.flatMap((issue) => [issue.quote, issue.quoteEn]);
  const already = outline.chapters.some((chapter) =>
    chapter.pages.some((page) =>
      (page.bullets || []).some((bullet) => needles.some((needle) => bullet.includes(needle)))
    )
  );
  if (already) return outline;
  const samples = PROMO_PAGE_SAMPLES[lang];
  let index = 0;
  return {
    ...outline,
    chapters: outline.chapters.map((chapter) => ({
      ...chapter,
      pages: chapter.pages.map((page) => {
        if (index >= samples.length || !isComplianceSamplePage(page)) return page;
        const sample = samples[index];
        index += 1;
        return { ...page, bullets: [...page.bullets, sample] };
      }),
    })),
  };
}

function quotesOf(issue: StorylineComplianceIssue): string[] {
  return [issue.quote, issue.quoteEn].filter((quote) => quote.length > 0);
}

export function splitStorylineCompliance(text: string): StorylineSegment[] {
  const segments: StorylineSegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let best: { index: number; quote: string; issue: StorylineComplianceIssue } | null = null;
    for (const issue of STORYLINE_COMPLIANCE_ISSUES) {
      for (const quote of quotesOf(issue)) {
        const index = text.indexOf(quote, cursor);
        if (index < 0) continue;
        if (!best || index < best.index || (index === best.index && quote.length > best.quote.length)) {
          best = { index, quote, issue };
        }
      }
    }
    if (!best) {
      segments.push({ text: text.slice(cursor), start: cursor, end: text.length });
      break;
    }
    if (best.index > cursor) {
      segments.push({ text: text.slice(cursor, best.index), start: cursor, end: best.index });
    }
    const end = best.index + best.quote.length;
    segments.push({ text: text.slice(best.index, end), issue: best.issue, start: best.index, end });
    cursor = end;
  }
  return segments;
}
