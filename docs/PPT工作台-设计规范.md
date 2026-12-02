---
name: CMS 2.0 PPT 工作台
description: 医学与推广内容 PPT 制作工作台的视觉规范：三栏磨砂玻璃、阅读卡片、PPT 预览工具栏与缩略图。
colors:
  ink: "#10384F"
  ink-secondary: "#355367"
  ink-tertiary: "#526B7A"
  action-ink: "#174661"
  primary: "#007199"
  primary-hover: "#006DA7"
  primary-soft: "#E6F8FF"
  primary-soft-line: "#BFDFED"
  focus: "#0075B4"
  success: "#286436"
  success-soft: "#F1FAE5"
  success-line: "#C9E7A8"
  danger: "#B42318"
  danger-soft: "#FCEEEA"
  warning-dot: "#AD6000"
  shell: "#F4F9FD"
  pane-solid: "#F5FAFC"
  reading: "#FCFEFF"
  group: "#F8FCFE"
  well: "#F0F8FB"
  chip: "#E3EFF4"
  surface: "#FFFFFF"
  field-line: "#CEDFE7"
  input-line: "#D4E3EC"
  control-line: "#DBE9EE"
  disabled-fill: "#E9EFF2"
  disabled-ink: "#526672"
  bayer-bright-blue: "#00BCFF"
  bayer-bright-green: "#89D329"
typography:
  stage-title:
    fontFamily: '"Bayer Sans", sans-serif'
    fontSize: 19px
    fontWeight: 600
    lineHeight: 27px
  panel-title:
    fontSize: 14px
    fontWeight: 600
    lineHeight: 21px
  page-title:
    fontSize: 14px
    fontWeight: 600
    lineHeight: 22px
  body:
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.65
  input:
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
  field-label:
    fontSize: 12px
    fontWeight: 600
    lineHeight: 21px
  caption:
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
  button-label:
    fontSize: 13px
    fontWeight: 600
    lineHeight: 20px
  step-label:
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
  thumbnail-page:
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1
  cite:
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1
rounded:
  slide: 2px
  thumbnail: 2px
  tag: 6px
  control: 8px
  inner: 12px
  step-track: 14px
  panel: 16px
  dialog: 24px
  pill: 999px
spacing:
  s1: 4px
  s2: 8px
  s3: 12px
  s4: 16px
  s5: 24px
  s6: 32px
components:
  button-primary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button-label}"
    rounded: "{rounded.control}"
    height: 32px
    padding: 5px 11px
  button-secondary:
    backgroundColor: "{colors.reading}"
    textColor: "{colors.action-ink}"
    typography: "{typography.button-label}"
    rounded: "{rounded.control}"
    height: 32px
    padding: 5px 11px
  button-quiet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.control}"
    height: 32px
  button-icon:
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.control}"
    size: 32px
  button-disabled:
    backgroundColor: "{colors.disabled-fill}"
    textColor: "{colors.disabled-ink}"
    rounded: "{rounded.control}"
  step-current:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.step-label}"
    rounded: "{rounded.pill}"
    height: 32px
  page-card:
    backgroundColor: "{colors.reading}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: 11px 26px 13px
  preview-toolbar:
    backgroundColor: "{colors.reading}"
    rounded: "{rounded.panel}"
    height: 40px
    padding: 4px 12px
  slide-inspector:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
    padding: 8px 12px 10px
  storyline-strip:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink-tertiary}"
    typography: "{typography.caption}"
    rounded: "{rounded.tag}"
    padding: 4px 8px
---

# Design System: CMS 2.0 PPT 工作台

范围：任务提案、故事线、页面脚本、生成 PPT 四个环节所在的三栏工作台，以及外壳里与之共用的步骤导航、对话栏和弹层。首页、库页、登录页不在本文范围内。整个产品的总览见根目录 `DESIGN.md`，本文只展开 PPT 工作台，没有覆盖也没有替换它。

数值取自 `src/styles/` 下已落地的样式，主要来源：`workbench.css`（令牌）、`workbench-glass.css`（材质）、`workbench-v3.css`（步骤与阅读卡片）、`ppt-slide-stage.css`（生成 PPT 舞台）、`outline-page-card.css`（页面脚本卡片）、`ppt-inspector.css`、`ppt-preview-toolbar.css`、`action-buttons.css`、`workbench-scrollbars.css`。

## 1. Overview

**Creative North Star: "浅蓝浅绿的磨砂工作台"**

三栏（引用素材、中栏预览与编辑、对话）共用同一种偏白的磨砂面，背景只透出淡淡的亮蓝、亮绿和一点淡紫光晕。真正要读、要改的内容放在更实的阅读卡片上，让文字对比稳定。界面语气沿用 `PRODUCT.md`：专业、可信、清晰，让内容团队快速进入任务，并在关键步骤看到明确的状态和合规提示。

这个系统明确不做的事，沿用 `PRODUCT.md` 的反例：营销落地页式的夸张表达、装饰性动效、不可追溯的内容来源、把知识文件与视觉资产混在同一信息架构里，以及依赖固定脚本的演示交互。

**Key Characteristics:**

- 桌面优先，只面向电脑浏览器。三栏保留，1000 CSS px 及以下才切成「引用素材 / 预览 / 对话」三个面板切换。
- 大面板用磨砂玻璃，面板内部不再二次模糊，一块面板只有一层模糊。
- 阅读卡片比面板更实，用填色和留白分组，不靠边框。
- 一个行动色（`#007199`）只用于主操作、选中和焦点，不用作装饰。
- 幻灯片本身保持原比例、原色，工具、缩略图和面板围绕它布局。

**布局骨架**

- 三栏之间的间距是 16px；窗口宽度 1366px 及以下或高度 860px 及以下时收到 12px。
- 中栏顶部是步骤导航胶囊条，其下是各环节内容。步骤条到下一块内容的距离是 28px（`--wb-s3` 加 `--wb-s4`）。
- 生成 PPT 环节是两列网格：左列缩略图栏（默认 92px，可拖到 72 到 220px，折叠后 28px），右列放大预览。第一行是工具栏，横跨两列。
- 工具栏到幻灯片顶部、步骤导航到工具栏都是 28px。缩略图栏与幻灯片顶部对齐，高度等于幻灯片高度；打开讲者备注或合规问题时，缩略图栏延伸到该面板底部。
- 讲者备注和合规问题面板的宽度等于幻灯片宽度，居中。

**待核对（如实记录，没有猜测）**

- 本文数值是 CMS 桌面端候选值，不是 B1 的实测令牌；与 `@b1/ui` 的对应关系待 B1 核对。
- `fonts.css` 写的是 `"Bayer Sans", sans-serif`，但项目里没有 `@font-face`，字库由本机安装才会命中；未安装时浏览器回落到系统无衬线字体，不同电脑看到的字形会不同。根目录 `DESIGN.md` 的字体栈写的是 Nunito Sans，与代码不一致，以代码为准。
- `--nt-17-rgb` 在工作台里没有重写，仍是全局值 `46 42 55`（偏紫灰）。工具栏分组竖线用的就是它，与其余冷蓝灰不一致。
- 引用图片大图预览的遮罩，样式表里写了 72% 深蓝，但工作台的弹层规则带 `!important` 把它改回统一遮罩（9% 填充加 8px 模糊），所以实际效果是统一遮罩。这条 72% 的写法属于失效代码。

## 2. Colors

偏冷的蓝绿色阶，墨蓝作文字，行动色克制。品牌原色来自拜耳 Identity Net 调色板（Bayer Bright Blue `#00BCFF`、Bayer Bright Green `#89D329`、Bayer Dark Blue `#10384F`），界面实际用的衍生色另列于下。

### Primary

- **Workbench Blue** (`#007199`)：主操作、选中、焦点环、链接式强调。白字在其上约 7:1。悬停加深为 `#006DA7`。
- **Focus Blue** (`#0075B4`)：键盘焦点外轮廓（2px，偏移 2px）。独立于行动色，保证在玻璃上也看得清。
- **Soft Sky** (`#E6F8FF`) 与 **Soft Sky Line** (`#BFDFED`)：选中态底色、手动编辑铅笔图标底、故事线条的底色来源。

### Secondary

- **Leaf Green** (`#286436`) 配 **Meadow Wash** (`#F1FAE5`) 与 **Meadow Line** (`#C9E7A8`)：完成、封面与目录类标签、步骤完成圆点。
- 品牌亮蓝与亮绿（`#00BCFF` / `#89D329`）只出现在光晕背景、选中缩略图的流动边缘和少量高光里，不作为大面积填色。

### Neutral

- **Deep Ink** (`#10384F`)：正文和标题。**Secondary Ink** (`#355367`)：字段标签、次级正文。**Tertiary Ink** (`#526B7A`)：说明、占位符、图注。三者在白底上都不低于 4.5:1。
- **Shell** (`#F4F9FD`) 是整页底色；**Pane Solid** (`#F5FAFC`) 是减少透明度时面板的实底；**Reading** (`#FCFEFF`) 是阅读卡片和工具栏的实底；**Group** (`#F8FCFE`) 是素材分组底；**Well** (`#F0F8FB`) 是第二层中性色。
- 线条用 `#DBE9EE`（控件）、`#CEDFE7`（字段，对白底约 3:1）、`#D4E3EC`（输入框）。分隔线用 `rgb(35 91 112 / 6%)` 到 `9%`。
- 禁用：底 `#E9EFF2`，字 `#526672`，仍能读出操作名称。

### Status

- **Alarm Red** (`#B42318`) 配 **Blush** (`#FCEEEA`)：错误、危险操作。删除类操作文字用 `#AF281E`，悬停底 `#FFF0ED`。
- **Amber Dot** (`#AD6000`)：合规风险圆点，白色 1px 描边，叠在图标右上角。

### Named Rules

**The One Voice Rule.** 行动色 `#007199` 只用于主操作、当前选中和焦点。装饰、悬停底、分组不用它，用 `#E6F8FF` 这类柔和蓝。

**The Cool Wash Rule.** 背景光晕只有三团：上缘中部的亮蓝（`rgb(170 225 255 / .88)`）、右侧中部的亮绿（`rgb(204 242 196 / .82)`）、底缘的淡紫（`rgb(224 226 252 / .45)`），整体模糊 80px，叠一层 20px 间距的点阵。不要再加第四种颜色。

**The Ink Contrast Rule.** 普通文字与背景至少 4.5:1，在实际合成后的背景上测，不只在令牌上测。小字用同色系的深色阶，不用浅灰。

## 3. Typography

**界面字体：** `"Bayer Sans", sans-serif`（需要本机安装，见 Overview 待核对）
**字体数量：** 一种。标题、按钮、标签、正文共用一个字族，用字重和字号拉开层级。

**Character：** 中文优先校准，行高偏松，字重只用 400、500、600、650、700 几档。产品界面不用展示字体。

### Hierarchy

- **Stage Title** (600, 19px, 27px)：环节大标题。任务提案、故事线、页面脚本三处统一为这个尺寸。页面脚本的标题固定显示「页面脚本」四个字。
- **Panel Title** (600, 14px, 21px)：栏标题，如「引用素材」「对话」。
- **Page Title** (600, 14px, 22px)：页面脚本里每页卡片的标题。
- **Body** (400, 13px, 1.65)：页面内容列表、故事线正文、讲者备注。正文行长在需要时限制在 65 到 75 字符；页面卡片容器宽度达到 1100px 以上时，页面内容列表限制到 42rem。
- **Input** (400, 14px, 22px)：页面卡片里的文本域、AI 提示输入。
- **Field Label** (600, 12px, 21px，色 `#355367`)：「页面内容」「引用图片」「参考文献」「视觉需求」等小标题，图标 14px。
- **Caption** (400, 12px, 18px，色 `#526B7A`)：图注、说明、故事线条。
- **Button Label** (600, 13px, 20px)：所有文字按钮。
- **Step Label** (500, 12px, 18px)：步骤名。当前步骤改为 600；步骤条容器宽度 650px 以上放大到 13px。
- **Thumbnail Page** (500, 11px，等宽数字)：缩略图旁页码。
- **Cite** (700, 11px，上标)：文献角标，页面内容和图注里的写法完全相同。

### Named Rules

**The Tabular Page Number Rule.** 页码一律开启 `tabular-nums`，翻页时数字不抖动。

**The One Superscript Rule.** 文献角标只有一种样式：11px、700、上标、行内跟在文字后面。禁止再做成压在图片角上的深色胶囊。

## 4. Elevation

混合方案：大面板是磨砂玻璃，阅读卡片靠实底和极轻的投影，幻灯片像纸一样有自己的阴影。深度主要来自底色明度、留白和模糊，投影只是辅助。

### Shadow Vocabulary

- **Pane**（玻璃模式 `--lg-pane-shadow`；实底模式 `0 12px 42px #3465810b, inset 0 1px 0 #ffffffb3`）：三栏大面板。玻璃模式用上沿高光、侧缘接光和低处的浅投影，让边缘从底色里浮起。
- **Sheet**（`--lg-sheet-shadow`：`inset 0 1px 0 rgb(255 255 255 / .85)` 加 `0 5px 10px -7px rgb(0 82 120 / .14)`）：页面卡片、工具栏、故事线卡片。这是阅读层的统一浮起程度。
- **Control**（`--wb-elev-0`：`inset 0 1px 0 #fff, 0 1px 3px rgb(16 56 79 / .11)`）：普通按钮、当前步骤。`--wb-elev-1` 到 `--wb-elev-3` 依次用于卡片悬停、较高层卡片、菜单。
- **Slide Paper**（`0 2px 5px rgb(34 66 88 / .12), 0 7px 18px -8px rgb(34 66 88 / .18)`）：只有幻灯片使用，圆角 2px，让它像一张纸放在桌面上。
- **Inspector**（`inset 0 1px 0 rgb(255 255 255 / 88%), 0 2px 8px rgb(35 89 103 / 7%)`）：讲者备注与合规问题面板。
- **Float**（`0 26px 90px #28547024, 0 5px 23px #3465810a, inset 0 1px 0 #ffffffe0`）与 **Menu**（`inset 0 0 0 1px #cddfe6, 0 12px 32px #2854701a`）：弹窗和菜单。

### 模糊与遮罩

- 三栏面板：`blur(26px) saturate(140%)`；面板内部的元素一律不再模糊（`workbench.css` 对 `.wpanel *` 强制 `backdrop-filter: none`，弹层除外）。
- 浮层与弹窗：`blur(42px) saturate(155%)`，填充 `#ffffffb8` 到 `#e9f9f46e`。遮罩 `rgb(31 67 92 / .09)` 加 `blur(8px)`，只轻微着色。
- 阅读卡片的填充是 `rgb(255 255 255 / .68)`（玻璃模式）或 `#FCFEFF`（实底模式），由 `@layer card-material` 统一提供。要去掉某张卡片的底，必须写在同一个 layer 里，否则被 `!important` 压住。

### 降级

- 系统开启「减少透明度」或浏览器不支持 `backdrop-filter`：面板用 `#F5FAFC`，阅读卡片用 `#FCFEFF`，浮层用 `#F8FCFD`，全部实底、无模糊。
- 增强对比度和强制颜色模式：全部切到 `Canvas`、`CanvasText`、`Highlight` 等系统色，去掉阴影，用 1px 轮廓和 2px 焦点区分。

### Named Rules

**The One Blur Rule.** 一块面板最多一层模糊。内层卡片靠填色和留白分组，不叠模糊，也不给每层容器都加边框和阴影。

**The Paper Rule.** 幻灯片永远带自己的纸张阴影，周围的预览卡、画布、缩略图栏不加底、不加框、不加阴影。

## 5. Components

### Buttons

按钮用 `data-action` 表达层级，所有文字按钮共用 13px、600、圆角 8px、最小高度 32px、内边距 `5px 11px`，图标 15px。

- **Primary**（`data-action="primary"`）：乳白珠光底，左上淡蓝、右侧淡绿，1px 渐变边缘收至乳白，字用 `#10384F`。右下两层灰紫软影表现厚度。用于「生成页面脚本」「生成 PPT」这类推进动作。
- **Secondary**（默认）：更透明的液态玻璃，字 `#174661`，边线 `rgb(86 141 164 / .14)`。用于「合规检查」等次操作。
- **Quiet / Danger**：透明底。Quiet 字色 `#365B70`，悬停 `rgb(224 241 250 / .88)`；Danger 字 `#AF281E`，悬停 `#FFF0ED`。
- **Icon-only**（`data-icon-only`）：32×32；缩略图插入点、引用图删除、素材删除等紧凑位置为 24×24。必须有 `aria-label` 和提示。
- **状态：** 悬停提亮底色（150ms 内过渡）；按下下移 1px 并加内影；焦点 2px `#00679E` 外轮廓、偏移 2px；禁用用 `#E9EFF2` 底和 `#526672` 字，不用透明度变灰；选中或展开（`aria-pressed`、`aria-expanded`）底 `#E6F4FB`、字 `#005B88`。

### 步骤导航（Stepper）

- 外轨是 14px 圆角的细凹槽，内边距 4px，底色 `--wb-well`，内凹阴影 `inset 0 1px 2px rgb(16 56 79 / .06)`。
- 每个步骤是 32px 高的胶囊：24px 圆点加步骤名。当前步骤是白色浮起胶囊，圆点用珠光主操作底；已完成步骤的圆点是 `#F1FAE5` 底、`#286436` 字加勾号；未到的步骤圆点 `#E3EFF4`、字 `#526B7A`。
- 七个步骤平分宽度，相邻点击区间隔 2px，窄栏可横向滚动或用「全部步骤」下拉。当前项带 `aria-current="step"`。
- 悬停时，最靠近指针的边缘亮起（径向高光，只画被悬停的控件，不过滤下方文档）。

### 页面脚本卡片（Page Card）

- 圆角 16px，底 `Reading`，投影 `Sheet`，内边距 `11px 26px 13px`（折叠时上下各 7px）。卡片之间由首张卡片上方 12px 起算，不加外框。
- 标题行：页码徽标（最小 23px，圆角 6px）、可折叠的标题、合规提示图标、页面类型标签、拖动手柄、更多菜单。**合规提示图标放在页面类型标签的前面。**
- 页面类型标签：封面、目录、封底用绿底（`#F1FAE5`、`#286436`），章节标题用淡蓝底（`#E6F8FF`），正文用中性底；12px，圆角为胶囊。
- 故事线条：卡片顶部一行，淡蓝底、圆角 6px、12px 说明字。只显示一行，放不下时右端渐隐（18px 宽的遮罩），鼠标悬停或键盘聚焦时展开显示全文。
- **阅读态字段布局：** 小标题在左、正文在右，两列之间 20px。小标题列宽随文字（`max-content`），正文列占满剩余宽度。卡片容器宽度 420px 以下时，小标题改到正文上方。
- **字段间距：** 字段之间 10px，引用图片与参考文献分组之间 14px。
- **引用图片：** 缩略图统一裁成 16:9（`object-fit: cover`，居中），圆角 8px，约为整列宽的四分之一，一行四张，间隔 10px，说明文字在图片下方，12px，色 `#526B7A`，文献角标紧跟说明文字。点击缩略图打开完整原图预览：预览用 `modal-bg`，铺满整个视口，原图按比例显示（`object-fit: contain`，最大 `min(960px, 92vw)` 乘 `min(86vh, 860px)`），右上角有关闭按钮，Esc 和点击空白处同样关闭。
- **编辑态：** 卡片进入编辑（`.is-editing`）后恢复上下堆叠的表单，不适用阅读态的两列布局。

### 生成 PPT 舞台

- **工具栏卡片：** 高约 40 到 48px，圆角 16px，底 `Reading`，投影 `Sheet`，横跨缩略图列和预览列。左侧是小图标按钮（手动编辑铅笔、讲者备注、版本、模板、导入导出等，始终排成一行），右侧是「合规检查」按钮。分组之间用 12px 高的竖线分隔。**本页没有合规问题时，不显示「查看合规问题」图标。**
- **缩略图栏：** 无卡片、无外框。每个缩略图是 12px 页码加缩略图（宽高比 16:9，1px 描边 `rgb(36 76 98 / .17)`，圆角 1.5px）。选中的缩略图有 2px 蓝绿渐变流动边缘，缩略图内容保持原色；系统开启「减少动态效果」时，边缘静止。顶部有 22px 的折叠按钮；折叠后栏宽 28px，只留一个展开箭头。右边缘有 10px 宽的拖拽把手，悬停或聚焦时显示 2px 蓝线；方向键移动 8px，按住 Shift 移动 24px，Home 和 End 到最小（72px）和最大（220px）值。
- **大预览：** 无卡片，只有幻灯片本身，宽度取容器宽度与「容器高度乘宽高比」的较小值，保持原比例；打开讲者备注或合规问题时，可用宽度收到容器的 91%。
- **讲者备注与合规问题面板（Inspector）：** 圆角 12px，底 `rgb(255 255 255 / 68%)`，内边距 `8px 12px 10px`，高度 `clamp(128px, 17vh, 200px)`（屏高 720px 以下固定 88px）。标题 13px、650；内容 13px、行高 1.55；文本域边线 `rgb(95 152 177 / 18%)`、圆角 8px。宽度与幻灯片一致，居中。合规面板只在本页有问题时才会保持打开，切到没有问题的页面会自动收起。
- **矮窗口（高度 560px 以下）：** 预览、备注和问题在中栏内可向下滚动，幻灯片保持可读尺寸。

### 合规提示

- 页面卡片标题行用合规风险图标，右上角叠 6px 的 `#AD6000` 圆点。图标 24×24，圆角 6px，色 `#365B70`，悬停显示「含不合规观点」提示，也可键盘聚焦。工具栏里的「查看合规问题」按钮使用同一个图标。
- 缩略图上只用一个 11px 的小角标（位于缩略图右上角，距边 1px）标记含合规问题的页面，读屏文字为「含不合规内容」。
- 故事线和页面内容里的高亮问题可点击，展开原因与建议卡片；卡片在备注区内以内联形式显示，无边框、无底。

### 输入与对话

- 表单、搜索和聊天输入壳共用近白填充（97% 到 70%），上缘一道窄高光，底部轻影；输入框边线 `#D4E3EC`，悬停 `#9FC0D1`。
- 聚焦：底边出现 2px 蓝绿渐变细线并向两端淡出，输入壳外圈用 `0 0 0 2px #007199`。
- 占位符 `#526B7A`（4.5:1）；必填错误用红字和红边；系统高对比模式用系统焦点色。

### 弹窗与菜单

- 浮层使用 `Float` 材质；大弹窗（参考素材预览、视频脚本、大纲浮层）圆角 24px。菜单项最小高度 36px、14px；危险项悬停 `#FCEEEA`。
- 遮罩用统一的 9% 蓝灰加 8px 模糊。同一时刻只保留一层遮罩模糊；嵌套弹窗时，外层的遮罩去掉。

### 滚动条

- 工作台及其弹窗内滚动条宽 10px，轨道透明，滑块为圆形、带 2px 透明边。静止 `rgb(75 102 111 / .31)`，悬停或正在滚动 `rgb(60 85 96 / .53)`，按下 `rgb(51 75 86 / .68)`。停止滚动并移开指针后恢复浅色。不支持 `::-webkit-scrollbar` 的浏览器退回 `scrollbar-color`。

## 6. Do's and Don'ts

### Do:

- **Do** 用底色明度、留白、圆角和轻投影区分层级；阅读内容放在 `#FCFEFF` 或 68% 白的阅读卡片上。
- **Do** 保持间距走 4、8、12、16、24、32 这一档；卡片之间、工具栏与导航之间沿用 12 加 16（28px）的节奏。
- **Do** 让小标题与正文贴近：阅读态两列之间 20px，窄容器改为上下堆叠。
- **Do** 让引用图片的小图保持 16:9 裁切、统一大小，说明放图下，点击看完整原图。
- **Do** 让文献角标在页面内容、图注、参考文献处都用同一种上标样式。
- **Do** 保持幻灯片原比例，缩略图栏高度对齐幻灯片，讲者备注与合规面板宽度对齐幻灯片。
- **Do** 对每个交互控件提供默认、悬停、焦点、按下、禁用状态，并给纯图标按钮加 `aria-label` 和提示。
- **Do** 在系统减少透明度、增强对比度、强制颜色、减少动态效果时提供降级；动画 140 到 180ms，缓动用 `cubic-bezier(0.22, 1, 0.36, 1)`。
- **Do** 对每个新视觉改动，用 1280、1440、1920 三种常见桌面宽度各检查一遍有无溢出。

### Don't:

- **Don't** 做营销落地页式的夸张表达，或加没有状态含义的装饰性动效。
- **Don't** 把知识文件和视觉资产混在同一个信息架构里；来源（引用素材、文献角标）必须始终可见、可追溯。
- **Don't** 依赖固定脚本的演示交互；可点击的都要有真实的状态反馈。
- **Don't** 在面板内部再叠一层模糊，或给每层容器都加边框和阴影。
- **Don't** 把行动色 `#007199` 用于装饰或大面积填充。
- **Don't** 给彩色背景配灰字；用同色系的深色阶。
- **Don't** 把文献角标做成图片角上的深色胶囊，或给不同位置的角标用不同样式。
- **Don't** 把引用图片拉伸变形；小图只允许 16:9 居中裁切，完整图只在预览里出现。
- **Don't** 给缩略图栏或大预览加圆角卡片外框。
- **Don't** 在没有合规问题的页面显示「查看合规问题」图标。
- **Don't** 用 `border-left` 或 `border-right` 大于 1px 的彩色侧边条做强调。
- **Don't** 使用渐变文字（`background-clip: text` 配渐变）。
- **Don't** 在不同页面对同一个操作使用不同外观；保存、生成、检查在哪里都是同一套按钮。
- **Don't** 修改业务逻辑、路由、数据交互、文案和权限来达成视觉目的；样式调整只改呈现。
