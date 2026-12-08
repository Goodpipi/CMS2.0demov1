import { matchesBrand, type ContentBrand } from '@/lib/brands';

export interface ExpressionEvidence {
  id: string;
  /** 来源标题（文献或文件标题）；兼容旧字段「刊物文献信息」 */
  citation: string;
  /** 原文摘录：支撑这句表达的原句 */
  sourceText: string;
  /** 原文位置：页码、段落或图表编号；旧数据可缺省 */
  sourceLocation?: string;
}

export interface CommonExpression {
  id: string;
  text: string;
  evidences: ExpressionEvidence[];
  /** 不填则各品牌都能使用 */
  brand?: ContentBrand;
}

export const COMMON_EXPRESSIONS: CommonExpression[] = [
  {
    id: 'expr-early-symptom',
    text: '多数患者在肾功能明显下降之前没有特异症状。',
    brand: '拜新同',
    evidences: [
      {
        id: 'expr-early-symptom-1',
        citation: '中华肾脏病杂志, 2024, 40(3): 18-19. 早期筛查路径真实世界研究.',
        sourceText: '多数患者在肾小球滤过率明显下降之前没有特异症状，尿白蛋白升高往往是最早可被检出的信号。',
        sourceLocation: '第 18 页第 2 段',
      },
      {
        id: 'expr-early-symptom-2',
        citation: 'Nephrol Dial Transplant, 2023, 38(6): 1104-1112. eGFR trajectories and HCP communication.',
        sourceText: '开始随访后的失访主要发生在尚无症状的阶段，症状不明显并不等于风险已经消失。',
        sourceLocation: '第 1106 页',
      },
    ],
  },
  {
    id: 'expr-awareness',
    text: '社区居民对定期检查尿白蛋白的知晓仍然有限。',
    brand: '拜唐苹',
    evidences: [
      {
        id: 'expr-awareness-1',
        citation: '中华肾脏病杂志, 2024, 40(3): 18-19. 早期筛查路径真实世界研究.',
        sourceText: '受访社区居民中，知道需要定期检查尿白蛋白的比例不足三成，基层年度筛查覆盖率仍低于指南建议。',
        sourceLocation: '第 19 页表 2',
      },
      {
        id: 'expr-awareness-2',
        citation: 'JAMA Netw Open, 2025, 8(2): 3-7. UACR screening uptake in primary care.',
        sourceText: '基层门诊中，糖尿病或高血压患者完成尿白蛋白肌酐比检测的比例为37%，低于指南建议的年度筛查。',
      },
      {
        id: 'expr-awareness-3',
        citation: 'Am J Kidney Dis, 2022, 79(3): 355-364. Health literacy–adapted patient education RCT.',
        sourceText: '被告知定期检查尿液原因的患者，6个月内完成复查的比例为62%，对照组为39%。',
      },
    ],
  },
  {
    id: 'expr-risk-label',
    text: '高风险患者被记录和标注的比例仍然不高。',
    brand: '优迈',
    evidences: [
      {
        id: 'expr-risk-label-1',
        citation: 'Nephrol Dial Transplant, 2023, 38(6): 1104-1112. eGFR trajectories and HCP communication.',
        sourceText: '在估算肾小球滤过率已低于60的门诊患者中，仅有41%在就诊记录里被标注为慢性肾脏病高风险。',
        sourceLocation: '第 1108 页第 1 段',
      },
      {
        id: 'expr-risk-label-2',
        citation: 'Circulation, 2024, 149(4): 221-229. Integrated cardiorenal care pathways.',
        sourceText: '将肾功能评估列为心肾共管路径的第一步后，高风险分层完成率从46%升至81%。',
      },
    ],
  },
  {
    id: 'expr-plain-language',
    text: '把检验指标改写成日常用语，有助于患者理解自身风险。',
    brand: '爱格希',
    evidences: [
      {
        id: 'expr-plain-language-1',
        citation: 'Am J Kidney Dis, 2022, 79(3): 355-364. Health literacy–adapted patient education RCT.',
        sourceText: '把检验指标改写成日常用语后，患者复述自身风险等级的正确率从31%提高到68%。',
        sourceLocation: '表 3',
      },
      {
        id: 'expr-plain-language-2',
        citation: 'Ther Innov Regul Sci, 2024, 58(1): 88-94. Evidence traceability in medical communications.',
        sourceText: '材料中每一条风险表述都能回溯到已批准文献中的原句，审阅者定位依据的时间缩短了约一半。',
      },
    ],
  },
];

let managedExpressions: CommonExpression[] = COMMON_EXPRESSIONS.map((item) => ({
  ...item,
  evidences: item.evidences.map((evidence) => ({ ...evidence })),
}));

export function getCommonExpressions(): CommonExpression[] {
  return managedExpressions;
}

export function setCommonExpressions(next: CommonExpression[]): void {
  managedExpressions = next.map((item) => ({
    ...item,
    evidences: item.evidences.map((evidence) => ({ ...evidence })),
  }));
}

export function upsertCommonExpression(expression: CommonExpression): CommonExpression[] {
  const exists = managedExpressions.some((item) => item.id === expression.id);
  managedExpressions = exists
    ? managedExpressions.map((item) => (item.id === expression.id ? cloneExpression(expression) : item))
    : [cloneExpression(expression), ...managedExpressions];
  return getCommonExpressions();
}

export function expressionsForBrand(brand: ContentBrand): CommonExpression[] {
  return getCommonExpressions().filter((item) => matchesBrand(item.brand, brand));
}

export function expressionBrandLabel(expression: Pick<CommonExpression, 'brand'>): string {
  return expression.brand || '通用';
}

function cloneExpression(expression: CommonExpression): CommonExpression {
  return {
    ...expression,
    evidences: expression.evidences.map((evidence) => ({ ...evidence })),
  };
}
