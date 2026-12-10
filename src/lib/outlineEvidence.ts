import type { OutlineBulletEvidence, OutlineEvidenceLevel, PptOutline, PptOutlinePage } from '@/types/content';
import { getLang } from '@/lib/i18n';

const STATUS_LABEL: Record<OutlineEvidenceLevel, string> = {
  conflict: '与已有参考素材冲突',
  partial: '部分支持',
  supported: '完全支持',
  none: '未找到论据',
};

const STATUS_LABEL_EN: Record<OutlineEvidenceLevel, string> = {
  conflict: 'Conflicts with the referenced materials',
  partial: 'Partly supported',
  supported: 'Fully supported',
  none: 'No evidence found',
};

const TEXT_EVIDENCE: Record<string, OutlineBulletEvidence> = {
  患者数量持续增长: {
    level: 'supported',
    summary: '参考文献记载全球慢性肾脏病患病人数较2010年增加约38%，与“持续增长”一致。',
  },
  早期症状不明显: {
    level: 'supported',
    summary: '文献写明多数患者在滤过率明显下降前没有特异症状，尿白蛋白升高往往是最早信号。',
  },
  公众认知与筛查率仍需提升: {
    level: 'partial',
    summary: '文献支持社区居民对尿白蛋白检查的知晓不足，但没有给出“仍需提升”的具体幅度。',
  },
  高风险人群识别不足: {
    level: 'supported',
    summary: '门诊记录中，滤过率已低于60的患者仅41%被标注为高风险，与“识别不足”一致。',
  },
  长期随访依从性有限: {
    level: 'partial',
    summary: '文献只观察到开始随访后12个月内复查完成率降至54%，还不能直接说明更长时间的依从情况。',
  },
  多学科协作仍有提升空间: {
    level: 'none',
    summary: '本页参考文献没有讨论多学科协作，未找到可对应的论据。',
  },
  关注糖尿病和高血压人群: {
    level: 'supported',
    summary: '文献直接统计了糖尿病或高血压患者的尿白蛋白肌酐比检测比例。',
  },
  定期评估肾功能相关指标: {
    level: 'partial',
    summary: '文献支持把滤过率和尿白蛋白纳入年度随访，但没有比较其他评估频率。',
  },
  结合个体情况制定随访计划: {
    level: 'conflict',
    summary: '已有素材描述的是统一的年度复查安排，并没有支持按个体情况分别制定计划，这一写法与原文范围不一致。',
  },
  风险评估: {
    level: 'supported',
    summary: '文献写明把肾功能评估作为路径第一步后，高风险分层完成率从46%升至81%。',
  },
  生活方式教育: {
    level: 'partial',
    summary: '文献只说明结构化教育与次年复查到诊率有关，没有覆盖生活方式教育的具体内容。',
  },
  规范诊疗与持续随访: {
    level: 'supported',
    summary: '同一路径中的规范诊疗和固定随访节点，对应12个月持续管理率73%。',
  },
  使用易理解的表达: {
    level: 'supported',
    summary: '把指标改写成日常用语后，患者复述风险等级的正确率从31%提高到68%。',
  },
  强调定期检查的重要性: {
    level: 'supported',
    summary: '被告知定期检查原因的患者，6个月内复查比例为62%，高于对照组的39%。',
  },
  有疑问时咨询专业医生: {
    level: 'none',
    summary: '本页参考文献没有出现“咨询专业医生”的对应表述。',
  },
  提升风险认知: {
    level: 'supported',
    summary: '文献说明每条风险表述都能回溯到已批准文献原句，与证据化呈现风险一致。',
  },
  推动早筛早诊: {
    level: 'conflict',
    summary: '所引文献讨论的是医学审核通过率，并没有支持“推动早筛早诊”这一行动，把审核结果写成早筛成效与原文不符。',
  },
  建立持续管理意识: {
    level: 'partial',
    summary: '文献只说明把行动建议和文献句子成对呈现有助于减少绝对化表述，没有直接衡量持续管理意识。',
  },
  'The patient population continues to grow': {
    level: 'supported',
    summary: 'The reference reports about a 38% rise in people living with chronic kidney disease since 2010, which matches continued growth.',
  },
  'Early symptoms are often subtle': {
    level: 'supported',
    summary: 'The reference says most people have no specific symptoms before the filtration rate falls, and albuminuria is often the earliest signal.',
  },
  'Public awareness and screening rates still need to improve': {
    level: 'partial',
    summary: 'The reference supports low awareness of urine-albumin testing, but it does not state how much improvement is required.',
  },
  'High-risk groups are not identified consistently': {
    level: 'supported',
    summary: 'Only 41% of outpatients with a filtration rate already below 60 had a high-risk label, which matches incomplete recognition.',
  },
  'Long-term follow-up adherence is limited': {
    level: 'partial',
    summary: 'The reference only follows the first 12 months, when planned retesting fell to 54%. It does not cover a longer horizon.',
  },
  'There is still room for multidisciplinary collaboration': {
    level: 'none',
    summary: 'The references on this page do not discuss multidisciplinary collaboration, so no matching evidence was found.',
  },
  'Pay attention to people with diabetes or hypertension': {
    level: 'supported',
    summary: 'The reference directly reports urine albumin-to-creatinine testing among people with diabetes or hypertension.',
  },
  'Assess kidney-related indicators regularly': {
    level: 'partial',
    summary: 'The reference supports adding filtration rate and urine albumin to the annual visit, but it does not compare other cadences.',
  },
  'Build a follow-up plan around the individual': {
    level: 'conflict',
    summary: 'The referenced material describes one shared annual-review pathway. It does not support a separately individualized plan, so this wording goes beyond the source.',
  },
  'Risk assessment': {
    level: 'supported',
    summary: 'After kidney assessment became the first pathway step, completion of high-risk stratification rose from 46% to 81%.',
  },
  'Lifestyle education': {
    level: 'partial',
    summary: 'The reference links structured education to next-year return visits, but it does not describe the lifestyle-education content.',
  },
  'Standardized care and ongoing follow-up': {
    level: 'supported',
    summary: 'Writing standardized care and fixed follow-up points into the same pathway corresponded to 73% still in management at 12 months.',
  },
  'Use language that is easy to understand': {
    level: 'supported',
    summary: 'After results were rewritten in everyday language, correct restatement of risk level rose from 31% to 68%.',
  },
  'Emphasize why regular testing matters': {
    level: 'supported',
    summary: 'People told why urine should be checked regularly completed retesting within 6 months in 62% of cases, versus 39% in the control group.',
  },
  'Advise people to ask a clinician when they have questions': {
    level: 'none',
    summary: 'The references on this page do not contain a matching statement about asking a clinician.',
  },
  'Improve risk awareness': {
    level: 'supported',
    summary: 'The reference says each risk statement can be traced to an approved source sentence, which matches evidence-backed risk awareness.',
  },
  'Support earlier screening and diagnosis': {
    level: 'conflict',
    summary: 'The cited paper discusses medical-review pass rates, not the effect of promoting earlier screening. Treating the review result as a screening outcome conflicts with the source.',
  },
  'Build a habit of ongoing management': {
    level: 'partial',
    summary: 'The reference only says pairing actions with source sentences reduces absolute claims. It does not measure an ongoing-management habit.',
  },
};

export function evidenceStatusLabel(evidence: OutlineBulletEvidence): string {
  return evidence.edited ? '已人工编辑' : STATUS_LABEL[evidence.level];
}

function fallbackEvidence(page: PptOutlinePage, index: number): OutlineBulletEvidence {
  const cites = page.bulletCites?.[index] || [];
  const quotes = (page.bulletQuotes?.[index] || []).map((item) => item.trim()).filter(Boolean);
  const en = getLang() === 'en';
  if (!cites.length && !quotes.length) {
    return {
      level: 'none',
      summary: en
        ? 'No matching passage was found in the referenced materials for this point.'
        : '在已有参考素材中没有找到可对应的论据。',
    };
  }
  if (quotes.length) {
    return {
      level: 'supported',
      summary: en
        ? 'The point can be matched to a quoted passage in the referenced materials.'
        : '这条表述能在所引参考素材的原文中找到对应描述。',
    };
  }
  return {
    level: 'partial',
    summary: en
      ? 'A reference is attached, but no source sentence was extracted to check the wording directly.'
      : '已挂上参考文献，但没有摘出可直接对照的原文，只能部分支持。',
  };
}

export function resolveBulletEvidence(page: PptOutlinePage, index: number): OutlineBulletEvidence {
  const stored = page.bulletEvidence?.[index];
  if (stored?.level && stored.summary) return stored;
  const text = (page.bullets?.[index] || '').trim();
  const preset = TEXT_EVIDENCE[text];
  if (preset) return { ...preset };
  return fallbackEvidence(page, index);
}

/** 正文页仍有红点（冲突）或灰点（未找到论据）时，生成 PPT 前需要确认。人工编辑后的空心绿点不算。 */
export function outlineHasInsufficientEvidence(outline: PptOutline): boolean {
  return outline.chapters.some((chapter) =>
    chapter.pages.some((page) => {
      if (page.kind !== 'content') return false;
      return (page.bullets || []).some((bullet, index) => {
        if (!bullet.trim()) return false;
        const evidence = resolveBulletEvidence(page, index);
        if (evidence.edited) return false;
        return evidence.level === 'conflict' || evidence.level === 'none';
      });
    })
  );
}

function editedEvidence(base: OutlineBulletEvidence | null): OutlineBulletEvidence {
  if (base?.edited) return base;
  const en = getLang() === 'en';
  if (!base) {
    return {
      level: 'none',
      edited: true,
      summary: en
        ? 'This point was added by hand and has not been checked against the referenced materials.'
        : '该观点为人工新增，尚未对照已有参考素材完成循证。',
    };
  }
  const status = (en ? STATUS_LABEL_EN : STATUS_LABEL)[base.level];
  return {
    level: base.level,
    edited: true,
    summary: en
      ? `This point was rewritten by hand, so the earlier evidence reading no longer applies directly. Before the edit it was “${status}”: ${base.summary}`
      : `该观点已人工改写，编辑前的循证结论不再直接套用。编辑前为「${status}」：${base.summary}`,
  };
}

function citesEqual(a?: number[], b?: number[]): boolean {
  const left = a || [];
  const right = b || [];
  if (left.length !== right.length) return false;
  return left.every((num, index) => num === right[index]);
}

/** 人工保存后按原文对照：改写、改角标或新增的论点标成已人工编辑。 */
export function evidenceAfterManualEdit(
  page: PptOutlinePage,
  nextBullets: string[],
  nextCites: number[][] = []
): OutlineBulletEvidence[] {
  const previous = page.bullets || [];
  const used = new Set<number>();
  return nextBullets.map((text, index) => {
    const trimmed = text.trim();
    const sameSlot = (previous[index] || '').trim();
    const nextCite = nextCites[index];
    if (sameSlot && sameSlot === trimmed) {
      used.add(index);
      const evidence = resolveBulletEvidence(page, index);
      if (!citesEqual(page.bulletCites?.[index], nextCite)) {
        return editedEvidence(evidence);
      }
      return evidence;
    }
    if (sameSlot && sameSlot !== trimmed) {
      used.add(index);
      return editedEvidence(resolveBulletEvidence(page, index));
    }
    const found = previous.findIndex((item, itemIndex) => !used.has(itemIndex) && item.trim() === trimmed);
    if (found >= 0) {
      used.add(found);
      const evidence = resolveBulletEvidence(page, found);
      if (!citesEqual(page.bulletCites?.[found], nextCite)) {
        return editedEvidence(evidence);
      }
      return evidence;
    }
    return editedEvidence(null);
  });
}
