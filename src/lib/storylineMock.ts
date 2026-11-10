import type { Lang } from '@/lib/i18n';
import { STORYLINE_DEMO_TEXT, STORYLINE_DEMO_TEXT_EN } from '@/lib/storylineDemoSession';

export const STORYLINE_MOCK_TEXT = `统一的视角锚点：
"内分泌科医生是T2DM患者心肾保护的第一责任人，而UACR是2026年这个角色里最新增加的管理维度。"

第一章｜问题界定（P1–P5，约5页）
核心问题：在你已经管理的T2DM患者中，有一个风险维度正在被系统性低估。
叙事逻辑：
P2：用LEADER数据（>80%已用RASi，仍50%患者UACR继续升高） + Beernink 2025数据 建立一个认知矛盾——"现有治疗没有解决这个问题"。这个矛盾的对象不是内分泌科HCP，而是"现有标准治疗"。受众不会有防御心理，反而会产生共鸣。
P3：呈现内分泌科的管理现状（中国流调数据、亚洲患病率）——说明问题的规模就在内分泌科诊室里，不是远在肾科的患者群体
P4–P5：用连续风险曲线和C统计量数据建立科学严肃性——这不是临床直觉，是经过大规模RCT和荟萃分析反复证实的独立风险因子
这一幕的结尾应该是一个"认知悬置"： 既然UACR是独立的、显著的、发生在内分泌科诊室里的风险——那么，我们应该把它管到什么程度？

第二章｜范式转变（P6–P13，约8页）
核心问题：2026年，UACR管理的目标和工具都发生了实质性变化。
这一幕是整个演讲的叙事核心，也是需要做最大调整的部分。
当前第二幕（P6–P11）主要在堆砌"降了有用"的证据，但这对内分泌科HCP来说不是最关键的认知跃迁。他们早就相信RASi能降蛋白尿——关键是"降到什么程度""用什么工具能降得更低"。
建议将第二幕的叙事重心从"降了有用"转移到"越低越好"和"联合治疗才能达到目标"：
P6（机制页）：简化为"为什么现有治疗不够——覆盖缺口"。这一页是整个故事线的机制铰链，连接"为什么需要新工具"和"新工具的作用靶点"
P7–P9（风险数据）：保持现有逻辑，但在每页加一句内分泌科专属转化句，明确说明"这个风险发生在你随访的时间窗内""这是你日常管理的并发症的共同驱动因素"
P10（小结）：将小结重新定位为"范式转变的引导页"，而不只是前九页的回顾。建议结尾句改为："循证和机制共同指向同一个方向——2026年，这个方向被写入了指南。"这句话是第二幕的叙事枢纽，把证据积累和指南更新连接起来
P11–P12（获益 + 逆转窗口）：将这两页的位置意义从"更多证据"升格为"行动的时间紧迫性"——P11证明"降低有用"，P12证明"越早越好"，两者共同回答"为什么现在就要行动"
P13（获益全景）：这页保持不变，作为第二幕结尾的证据汇总，同时作为进入第三幕的过渡——"既然如此，目标应该是什么、工具应该是什么"

第三章｜行动框架（P14–P18，约5页）
核心问题：基于2026年最新指南，内分泌科的UACR管理有了具体的目标和可操作的路径。
这一幕应该是整个演讲信息密度最低、操作价值最高的部分。受众在这里不需要更多证据，他们需要的是可以带走并在下周门诊中使用的决策框架。
P14：一张阶梯图 + 三条指南来源。这是全场最重要的一页，应该是演讲者停留最长时间的页面。建议专门留出时间让受众"拍照"——这不是玩笑，这是三方会的实际行为。
P15：如前所述，建议将A2残余风险的机制论证压缩，以高血压类比作为核心叙事句，解决Hui批注#10的矛盾感，然后快速过渡
P16（流程+药物）：拆分为两页，每页对应一个具体问题——"如何做"和"凭什么这样做"。前者是操作手册，后者是证据背书
P17（指南支撑）：将这页的故事改为"2026年是分水岭"。四条指南的共同方向，是给内分泌科HCP的行动授权——不是"你可以管"，而是"指南说你应该管，工具已经齐了"
P18（分层策略）：保持不变，这是整个演讲最具临床价值的工具页

一个关键的叙事视角调整
整个故事线需要一个统一的视角锚点，建议是：
"内分泌科医生是T2DM患者心肾保护的第一责任人，而UACR是2026年这个角色里最新增加的管理维度。"`;

const STORYLINE_MOCK_TEXT_EN_PREVIOUS = `Shared point of view:
"The endocrinologist is the first owner of cardiorenal protection for people with T2DM, and UACR is the newest management dimension added to that role in 2026."

Chapter 1 | Defining the problem (P1–P5, about 5 pages)
Core question: Among the people with T2DM you already manage, one risk dimension is being systematically underestimated.
Narrative logic:
P2: Use LEADER (>80% already on an RASi, yet UACR still rose in 50%) plus Beernink 2025 to create a cognitive tension: current therapy has not solved this problem. The tension is aimed at standard therapy, not at the endocrinology audience, so it invites recognition rather than defensiveness.
P3: Show how endocrinology manages this today (Chinese survey data and prevalence in Asia). The scale of the problem is in the endocrinology clinic, not in a distant nephrology population.
P4–P5: Use the continuous risk curve and C-statistic data to establish scientific seriousness. This is not clinical intuition. It is an independent risk factor confirmed repeatedly by large RCTs and meta-analyses.
This chapter should end on an open question: if UACR is independent, meaningful, and present in the endocrinology clinic, how far should we manage it?

Chapter 2 | The paradigm shift (P6–P13, about 8 pages)
Core question: In 2026, both the goal and the tools of UACR management have materially changed.
This is the narrative center of the talk, and the section that needs the largest adjustment.
The current second act (P6–P11) mostly stacks evidence that "lowering helps". For endocrinology HCPs, that is not the key leap. They already believe an RASi can lower albuminuria. The question is how low, and which tools can go lower.
Move the emphasis from "lowering helps" to "lower is better" and "combination therapy is what reaches the goal":
P6 (mechanism): Simplify to why current therapy is not enough — the coverage gap. This page is the mechanism hinge of the storyline. It connects why a new tool is needed with where that tool acts.
P7–P9 (risk data): Keep the current logic, and add one endocrinology-specific translation line on each page. Make clear that this risk appears inside the follow-up window, and that it is a shared driver of complications they already manage.
P10 (summary): Reposition the summary as the bridge into the paradigm shift, not only a recap of the first nine pages. Suggested closing line: "The evidence and the mechanism point the same way — in 2026, that direction was written into the guidelines." That sentence connects the evidence to the guideline update.
P11–P12 (benefit + reversal window): Raise these pages from "more evidence" to "why action is time-sensitive". P11 shows that lowering helps. P12 shows that earlier is better. Together they answer why action should happen now.
P13 (benefit overview): Keep this page. It closes the second act and bridges into the third: if that is true, what should the goal be, and what should the tool be?

Chapter 3 | The action framework (P14–P18, about 5 pages)
Core question: Based on the latest 2026 guidance, endocrinology now has a concrete UACR goal and a usable path.
This act should have the lowest information density and the highest practical value. The audience does not need more evidence here. They need a decision framework they can take into clinic next week.
P14: One step diagram plus three guideline sources. This is the most important page. The speaker should stay here the longest, and leave time for the audience to photograph it. In a three-party meeting, that is what people actually do.
P15: Compress the mechanistic argument for residual A2 risk. Use the hypertension analogy as the core sentence, resolve the tension in Hui's note #10, and move on.
P16 (pathway + therapy): Split into two pages, one question each — how to do it, and why that choice is justified. The first is an operating guide. The second is the evidence behind it.
P17 (guideline support): Recast this page as "2026 is the watershed". The shared direction of four guidelines authorizes endocrinology to act. The message is not "you may manage this". It is "guidance says you should, and the tools are ready".
P18 (stratified strategy): Keep as is. This is the most clinically useful tool page in the talk.

One adjustment to the narrative point of view
The whole storyline needs one shared anchor:
"The endocrinologist is the first owner of cardiorenal protection for people with T2DM, and UACR is the newest management dimension added to that role in 2026."`;

export const STORYLINE_MOCK_TEXT_EN = `Chapter 1
Narrative logic:
P2: Use LEADER (>80% already on an RASi, yet UACR still rose in 50%) plus Beernink 2025 to create a cognitive tension: current therapy has not solved this problem. The tension is aimed at standard therapy, not at the endocrinology audience, so it invites recognition rather than defensiveness.
P3: Show how endocrinology manages this today (Chinese survey data and prevalence in Asia). The scale of the problem is in the endocrinology clinic, not in a distant nephrology population.
P4–P5: Use the continuous risk curve and C-statistic data to establish scientific seriousness. This is not clinical intuition. It is an independent risk factor confirmed repeatedly by large RCTs and meta-analyses.
This chapter should end on an open question: if UACR is independent, meaningful, and present in the endocrinology clinic, how far should we manage it?

Chapter 2 | The paradigm shift (P6–P13, about 8 pages)
This is the narrative center of the talk, and the section that needs the largest adjustment.
The current second act (P6–P11) mostly stacks evidence that "lowering helps". For endocrinology HCPs, that is not the key leap. They already believe an RASi can lower albuminuria. The question is how low, and which tools can go lower.
Move the emphasis from "lowering helps" to "lower is better" and "combination therapy is what reaches the goal":
P6 (mechanism): Simplify to why current therapy is not enough — the coverage gap. This page is the mechanism hinge of the storyline. It connects why a new tool is needed with where that tool acts.
P7–P9 (risk data): Keep the current logic, and add one endocrinology-specific translation line on each page. Make clear that this risk appears inside the follow-up window, and that it is a shared driver of complications they already manage.
P10 (summary): Reposition the summary as the bridge into the paradigm shift, not only a recap of the first nine pages. Suggested closing line: "The evidence and the mechanism point the same way — in 2026, that direction was written into the guidelines." That sentence connects the evidence to the guideline update.
P11–P12 (benefit + reversal window): Raise these pages from "more evidence" to "why action is time-sensitive". P11 shows that lowering helps. P12 shows that earlier is better. Together they answer why action should happen now.
P13 (benefit overview): Keep this page. It closes the second act and bridges into the third: if that is true, what should the goal be, and what should the tool be?

Chapter 3 | The action framework (P14–P18, about 5 pages)
This act should have the lowest information density and the highest practical value. The audience does not need more evidence here. They need a decision framework they can take into clinic next week.
P14: One step diagram plus three guideline sources. This is the most important page. The speaker should stay here the longest, and leave time for the audience to photograph it. In a three-party meeting, that is what people actually do.
P15: Compress the mechanistic argument for residual A2 risk. Use the hypertension analogy as the core sentence, resolve the tension in Hui's note #10, and move on.
P16 (pathway + therapy): Split into two pages, one question each — how to do it, and why that choice is justified. The first is an operating guide. The second is the evidence behind it.
P17 (guideline support): Recast this page as "2026 is the watershed". The shared direction of four guidelines authorizes endocrinology to act. The message is not "you may manage this". It is "guidance says you should, and the tools are ready".
P18 (stratified strategy): Keep as is. This is the most clinically useful tool page in the talk.`;

/** 仍带章节目标与篇幅的英文故事线，用于把已保存文案切到新版 */
const STORYLINE_MOCK_TEXT_EN_WITH_OPENING = STORYLINE_MOCK_TEXT_EN.replace(
  /^Chapter 1\n/,
  'Chapter 1 | Defining the problem (P1–P5, about 5 pages)\n'
);

/** 步骤仍叫「故事线/大纲」时保存的中文故事线 */
const STORYLINE_MOCK_TEXT_WITH_OUTLINE_LABEL = STORYLINE_MOCK_TEXT
  .replace('整个故事线的机制铰链', '整个故事线/大纲的机制铰链')
  .replace('整个故事线需要一个统一的视角锚点', '整个故事线/大纲需要一个统一的视角锚点');

function normalized(text: string): string {
  return text.replace(/\r\n/g, '\n').trim();
}

export function storylineMockForLang(lang: Lang): string {
  return lang === 'en' ? STORYLINE_MOCK_TEXT_EN : STORYLINE_MOCK_TEXT;
}

export function localizeStoryline(text: string, lang: Lang): string {
  const value = normalized(text);
  if (
    value === normalized(STORYLINE_MOCK_TEXT_EN_PREVIOUS) ||
    value === normalized(STORYLINE_MOCK_TEXT_EN_WITH_OPENING) ||
    value === normalized(STORYLINE_MOCK_TEXT_WITH_OUTLINE_LABEL)
  ) {
    return lang === 'en' ? STORYLINE_MOCK_TEXT_EN : STORYLINE_MOCK_TEXT;
  }
  const pairs: [string, string][] = [
    [STORYLINE_DEMO_TEXT, STORYLINE_DEMO_TEXT_EN],
    [STORYLINE_MOCK_TEXT, STORYLINE_MOCK_TEXT_EN],
  ];
  for (const [zh, en] of pairs) {
    if (value === normalized(zh)) return lang === 'en' ? en : zh;
    if (value === normalized(en)) return lang === 'en' ? en : zh;
  }
  return text;
}
