import type { ContentBrief } from '@/types/content';
import type { ChatSession } from '@/types/session';

export const STORYLINE_DEMO_SESSION_ID = 'sess_demo_storyline_ppt';
export const STORYLINE_DEMO_MATERIAL_ID = 91001;
export const STORYLINE_DEMO_PROJECT_MATERIAL_ID = 91002;

const DEMO_USER_PROMPT =
  '参考左侧素材栏中《肾内科专家周周谈》的结构，结合任务提案中的信息，帮我生成一版故事线，控制在五部分。';

const STORYLINE_DEMO_BRIEF: ContentBrief = {
  audience: '医生',
  scenario: '肾内科专家周周谈 · 慢性肾病早期识别',
  format: 'PPT',
  goal: '帮助肾内科医生把早期风险识别和后续随访放在同一个问题里讨论。',
  keyMessage: '早期肾功能变化往往缺少单一警报指标，需要先确定一个核心问题，再让建议与这个问题对应。',
  length: '演示幻灯，五部分',
  notes: '结构参考《肾内科专家周周谈》。语气保持客观，不把资料未支持的结论写成定论。',
  narrative: '现状背景 → 一个核心问题 → 与该问题对应的建议 → 支持依据 → 总结。',
};

export const STORYLINE_DEMO_TEXT = `一、现状背景
肾内科门诊中，相当一部分就诊者处于慢性肾病早期。常规检查可以发现部分异常，但不同指标反映的问题并不相同，单次结果也容易受到检测条件和合并疾病的影响。

二、核心问题
本期只讨论一个问题：早期风险常常被拆成互不关联的指标来看，缺少一个可以贯穿随访的核心判断。

三、应对思路
建议围绕这一个问题组织内容，而不是并列罗列多个风险点。
先说明哪些信息足以支持继续随访，哪些信息只提示需要进一步确认。
随访建议与上述判断对应：何时复查、复查什么，以及何种情况建议转诊。
尚未在本项目资料中得到支持的干预效果，不写成既定结论。

四、支持依据
依据限定在任务提案和已引用资料能够支持的范围内。
流行病学和指南资料用于说明早期识别的必要性，不外推为某位患者预后的确定结论。
《肾内科专家周周谈》提供的是叙事结构，不作为临床证据。
涉及具体数值或药物获益时，使用“研究提示”“指南建议”等限定，避免“一定”“必然”等绝对表述。

五、总结
早期风险管理的关键，是把分散的异常收束为同一个随访问题，并让后续建议只回答这个问题。其余延伸话题可留作后续期次，不在本期展开。`;

export const STORYLINE_DEMO_TEXT_EN = `1. Current context
In nephrology clinics, a substantial share of patients are in the early stage of chronic kidney disease. Routine tests can detect some abnormalities, but different markers reflect different problems, and a single result is easily affected by testing conditions and comorbidities.

2. Core question
This episode discusses only one question: early risk is often read as unrelated markers, without one judgment that can carry through follow-up.

3. How to respond
Organize the content around that single question instead of listing several risk points side by side.
First state which findings are enough to continue follow-up, and which only suggest that further confirmation is needed.
Follow-up advice should match that judgment: when to recheck, what to recheck, and when referral is appropriate.
Do not present intervention effects that are not supported by the project materials as established conclusions.

4. Supporting basis
Keep the basis within what the task brief and cited materials can support.
Epidemiology and guideline materials explain why early recognition matters. Do not extend them into a definite prognosis for an individual patient.
Nephrology Expert Weekly Talk supplies the narrative structure. It is not clinical evidence.
When specific numbers or drug benefits are mentioned, use qualifiers such as "studies suggest" and "guidelines recommend". Avoid absolute wording such as "always" or "inevitably".

5. Summary
The key to early risk management is to gather scattered abnormalities into one follow-up question, and to let later recommendations answer only that question. Other topics can wait for later episodes.`;

function demoMessages(): ChatSession['messages'] {
  const user = { role: 'user' as const, html: '', model: 'GPT-5.5' };
  const ai = { role: 'ai' as const, html: '', model: 'DeepSeek-V3.1' };
  return [
    { ...user, html: DEMO_USER_PROMPT },
    { ...ai, html: '正在读取两份素材，提取参考稿的结构，并整理本项目可用的内容。' },
    {
      ...ai,
      html: '参考稿采用的是“现状背景、核心问题、应对思路、支持依据、总结”的结构。我已将项目资料中的相关内容对应到这五部分，正在生成故事线并检查关键表述的依据。',
    },
    { ...ai, html: '故事线草稿已生成，共五部分，请在中间工作区查看。' },
    {
      ...user,
      html: '第二部分有点散，精简一下，聚焦最核心的问题。后面的建议也要跟这个问题对应起来，整体语气再客观一点。',
    },
    { ...ai, html: '正在修改当前故事线，重点调整第二部分及后续建议，同时检查整体表述的语气。' },
    {
      ...ai,
      html: '已合并第二部分重复的问题描述，并调整了后续建议与核心问题的对应关系。正在核对相关依据，将过于绝对的表述改得更客观。',
    },
    {
      ...ai,
      html: '修改完成，中间的故事线已更新。第二部分更精简，后续建议与核心问题一一对应，整体语气也已调整。你可以直接查看修改稿。',
    },
  ];
}

export function storylineDemoMaterialText(): string {
  return [
    '《肾内科专家周周谈》栏目结构',
    '每期固定为五部分，只聚焦一个临床问题：',
    '1. 现状背景',
    '2. 核心问题',
    '3. 应对思路',
    '4. 支持依据',
    '5. 总结',
    '建议需要回到本期的核心问题，表述保留证据边界。',
  ].join('\n');
}

export function storylineDemoProjectMaterialText(): string {
  return [
    '本期可用内容',
    '受众：肾内科医生。',
    '主题：慢性肾病早期识别。',
    '可用事实：常规检查可以发现部分早期异常，但不同指标不能互相替代；单次结果受检测条件和合并疾病影响。',
    '可用建议：先判断是否需要继续随访，再对应复查时间和复查项目；资料未支持的干预效果不作定论。',
  ].join('\n');
}

export function buildStorylineDemoSession(createdAt = Date.now() - 2 * 3600000): ChatSession {
  const now = Date.now() - 60 * 1000;
  return {
    id: STORYLINE_DEMO_SESSION_ID,
    title: '肾内科专家周周谈演示幻灯',
    titleLocked: true,
    createdAt,
    updatedAt: now,
    messages: demoMessages(),
    workspace: {
      state: {
        tabs: ['brief', 'storyline'],
        active: 'storyline',
        insight: false,
        topicRecommendation: false,
        literature: false,
        copy: false,
        richText: false,
        team: false,
        visual: false,
        videoScript: false,
        videoRender: false,
        videoBrief: false,
        videoHero: false,
        videoStoryboard: false,
        videoFrames: false,
        pptOutline: false,
        articleOutline: false,
        longImageOutline: false,
        pptDesign: false,
        brief: true,
        storyline: true,
        meetingTemplates: false,
        meetingSessions: false,
        posterPlanB: false,
        posterPlanC: false,
        submit: false,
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
      contentBrief: STORYLINE_DEMO_BRIEF,
      storylineContent: STORYLINE_DEMO_TEXT,
      generatedImages: [],
      selectedImages: [],
      insightSummary: '',
      hotInsightReport: null,
      recommendedTopics: [],
      selectedTopics: [],
      selectedCopies: [],
      copyRevisions: [],
      copyRevisionBase: '',
      entryContext: {
        intent: 'copy',
        source: 'promo',
        productFormat: 'PPT',
        entryLabel: '医学推广PPT',
      },
      flowEntry: 'promo',
      selectedProduct: null,
      pptWizard: null,
      videoWizard: null,
      visualWizard: null,
    },
  };
}

export function storylineDemoLooksCurrent(session: ChatSession): boolean {
  const hasPrompt = session.messages.some((message) => message.html.includes(DEMO_USER_PROMPT));
  return hasPrompt && Boolean(session.workspace.storylineContent?.trim());
}
