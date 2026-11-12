import type { ContentBrief } from '@/types/content';

export interface PromoScenarioProduct {
  name: string;
  category?: string;
  hint?: string;
}

export interface PromoScenario {
  id: string;
  title: string;
  summary: string;
}

interface ScenarioCopy {
  audience: string;
  goal: string;
  keyMessage: string;
  length: string;
  notes: string;
  narrative: string;
}

const SCENARIO_COPY: Record<string, (topic: string) => ScenarioCopy> = {
  department: (topic) => ({
    audience: '',
    goal: `用约 20 分钟帮助科室医生复习${topic}的识别与沟通要点，方便会后在门诊沿用。`,
    keyMessage: '先对齐适用人群和关键信息，再把沟通收成可执行的随访动作；表达不超出获批信息。',
    length: 'PPT 12 页',
    notes: '适合晨会或科会，讲解节奏紧凑，预留 5 分钟提问。',
    narrative: '从一例门诊问题切入，再回到识别、沟通和长期随访。',
  }),
  national: (topic) => ({
    audience: '',
    goal: `在全国学术年会专题会中，系统呈现${topic}的证据框架和临床决策路径。`,
    keyMessage: '以关键研究与指南要点支撑临床决策，强调规范使用和长期管理。',
    length: 'PPT 24 页',
    notes: '面向大会专题会，保留讲者备注和参考文献页。',
    narrative: '临床问题，证据更新，决策路径，最后留下讨论问题。',
  }),
  city: (topic) => ({
    audience: '',
    goal: `用一场城市会把${topic}的核心证据讲清楚，并给出本地门诊可以直接使用的沟通要点。`,
    keyMessage: '证据要能变成门诊里的一句话：谁适合、如何解释获益与注意事项。',
    length: 'PPT 16 页',
    notes: '控制在 40 分钟，包含 2 页讨论。',
    narrative: '本地常见问题，证据回应，门诊话术，最后做总结。',
  }),
  regional: (topic) => ({
    audience: '',
    goal: `帮助区域内骨干医生对齐${topic}的共同口径，便于回到本院带教。`,
    keyMessage: '统一识别、沟通和随访节点，避免各院讲解口径不一致。',
    length: 'PPT 18 页',
    notes: '可作为区域巡讲底稿，病例页按到访城市替换。',
    narrative: '区域差异，共同原则，病例讨论，以及带回本院的三件事。',
  }),
  hospital: (topic) => ({
    audience: '',
    goal: `面向本院医生做一场可直接用于科内培训的${topic}分享。`,
    keyMessage: '把要点收成院内可执行的评估、沟通和随访清单。',
    length: 'PPT 14 页',
    notes: '少放会议宣传页，突出院内培训和病例复盘。',
    narrative: '本院常见遗漏点，规范路径，病例复盘，科内执行清单。',
  }),
  satellite: (topic) => ({
    audience: '',
    goal: `在大会卫星会上用紧凑结构讲清${topic}里的一个核心问题，并留下会后能回忆的关键信息。`,
    keyMessage: '一个问题、一条证据、一个临床动作，方便会后回忆。',
    length: 'PPT 10 页',
    notes: '时长约 15 分钟，封面预留会议名称和讲者位置。',
    narrative: '抛出问题，用证据回答，给出临床动作，最后用一页带走。',
  }),
};

export const PROMO_SCENARIOS: PromoScenario[] = [
  { id: 'department', title: '科室会', summary: '科室内小范围交流，适合晨会或科会' },
  { id: 'national', title: '全国会', summary: '全国学术年会专题报告' },
  { id: 'city', title: '城市会', summary: '城市级学术研讨会' },
  { id: 'regional', title: '区域会', summary: '跨城市的区域学术交流' },
  { id: 'hospital', title: '院内会', summary: '本院培训与病例复盘' },
  { id: 'satellite', title: '卫星会', summary: '大会期间的卫星专题会' },
];

function audienceFor(category: string): string {
  if (/糖尿病|心|肾|代谢/.test(category)) return '内分泌科与心内科医生';
  if (/孕哺|营养/.test(category)) return '妇产科及临床营养医生';
  if (/避孕|内膜|更年|妇|宫内/.test(category)) return '妇产科医生';
  return '相关科室医生';
}

function topicFor(product?: PromoScenarioProduct | null): string {
  const hint = product?.hint?.split('·')[0]?.trim();
  if (hint) return hint;
  if (product?.category?.trim()) return product.category.trim();
  return '核心临床信息';
}

export function promoScenarioBrief(
  scenario: PromoScenario,
  product?: PromoScenarioProduct | null
): ContentBrief {
  const topic = topicFor(product);
  const copy = SCENARIO_COPY[scenario.id](topic);
  const name = product?.name?.trim();
  return {
    audience: audienceFor(product?.category || ''),
    scenario: scenario.title,
    format: 'PPT',
    goal: name ? copy.goal.replace('。', `，并自然带出${name}的适用边界。`) : copy.goal,
    keyMessage: name ? `${name}：${copy.keyMessage}` : copy.keyMessage,
    length: copy.length,
    notes: name ? `${copy.notes} 当前产品：${name}。` : copy.notes,
    narrative: copy.narrative,
  };
}
