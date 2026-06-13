// V6.4 官方服务包静态目录（10 个首批服务包）
// slug 用于 /services/:slug 路由，与 /publish?service=:slug 模板对接
export type OfficialService = {
  slug: string;
  title: string;
  category: string;
  tag: string;
  summary: string;
  priceRef: string;     // 显示用「参考价」
  priceMin: number;
  priceMax: number;
  period: string;
  deliverables: string;
  needBuyerProvide: string;
  supportPhased: boolean;
  skills: string[];
  publishTpl: string;   // /publish?tpl=
  publishCategory: string; // 预填 publish 分类值
  publishTitle: string;
  publishDesc: string;
};

export const OFFICIAL_SERVICES: OfficialService[] = [
  {
    slug: "openclaw-install",
    title: "OpenClaw 远程安装与配置",
    category: "AI自动化",
    tag: "工具急救",
    summary: "本地 / 服务器远程帮你装好 OpenClaw，含依赖、模型路径、首次跑通。",
    priceRef: "¥200 - ¥500",
    priceMin: 200, priceMax: 500,
    period: "1-3 天",
    deliverables: "可正常运行的 OpenClaw 环境 + 配置说明文档",
    needBuyerProvide: "操作系统、目前报错截图或日志、是否能远程协助",
    supportPhased: false,
    skills: ["OpenClaw", "环境配置", "Python", "依赖排错"],
    publishTpl: "tool-install",
    publishCategory: "自动化",
    publishTitle: "想装 OpenClaw，希望有人远程帮我配置好",
    publishDesc: "请描述：操作系统（Win / Mac / Linux）、目前卡在哪一步、报什么错、希望本地装还是部署到服务器、是否可以远程协助。\n\n[标签建议：工具安装/排错]",
  },
  {
    slug: "comfyui-rescue",
    title: "ComfyUI 安装与排错",
    category: "AI自动化",
    tag: "工具急救",
    summary: "ComfyUI 环境装好但模型加载失败、节点报错、显存不足？远程协助一次性解决。",
    priceRef: "¥150 - ¥400",
    priceMin: 150, priceMax: 400,
    period: "1-2 天",
    deliverables: "ComfyUI 正常出图 + 常用工作流模板 1 套",
    needBuyerProvide: "显卡型号、报错截图、想跑的工作流文件",
    supportPhased: false,
    skills: ["ComfyUI", "Stable Diffusion", "节点排错"],
    publishTpl: "tool-debug",
    publishCategory: "自动化",
    publishTitle: "ComfyUI 装好了但跑不通，想找人远程排查",
    publishDesc: "请描述：显卡 / 内存 / 系统、报错截图或日志、之前做过什么改动、想跑哪个工作流。可以远程协助优先。\n\n[标签建议：工具排错]",
  },
  {
    slug: "dify-knowledgebase",
    title: "Dify 知识库 / 工作流搭建",
    category: "AI自动化",
    tag: "工作流",
    summary: "把你的文档 / 表格 / 网页接入 Dify，搭一个能问能答的 AI 助手或工作流。",
    priceRef: "¥500 - ¥1500",
    priceMin: 500, priceMax: 1500,
    period: "3-7 天",
    deliverables: "Dify 应用 1 个 + 知识库录入 + 调用文档",
    needBuyerProvide: "要喂的资料文件、想给谁用、希望的对话风格",
    supportPhased: true,
    skills: ["Dify", "知识库", "RAG", "Prompt"],
    publishTpl: "workflow",
    publishCategory: "自动化",
    publishTitle: "想搭一个 Dify 知识库，把公司资料接进去",
    publishDesc: "请描述：输入是什么（文档 / 表格 / 网页）、希望输出什么、给谁用、是否需要接微信 / 飞书 / 网页。\n\n[标签建议：工作流搭建]",
  },
  {
    slug: "n8n-workflow",
    title: "n8n 自动化工作流",
    category: "AI自动化",
    tag: "工作流",
    summary: "把重复的事情交给 n8n：表单 → 表格 → 通知 → AI 处理 → 入库，全自动跑。",
    priceRef: "¥600 - ¥2000",
    priceMin: 600, priceMax: 2000,
    period: "3-10 天",
    deliverables: "n8n 工作流 + 部署说明 + 试运行验收",
    needBuyerProvide: "想自动化的流程描述、涉及的账号/系统、期望频率",
    supportPhased: true,
    skills: ["n8n", "Webhook", "API", "自动化"],
    publishTpl: "workflow",
    publishCategory: "自动化",
    publishTitle: "想用 n8n 把一段重复工作自动化",
    publishDesc: "请描述：现在每天 / 每周做什么重复操作、希望节省哪一步、用到哪些工具或平台。\n\n[标签建议：工作流搭建]",
  },
  {
    slug: "local-shop-video",
    title: "本地商家短视频 5 条套餐",
    category: "本地商家",
    tag: "本地商家",
    summary: "门店探店脚本 + 5 条短视频成片，覆盖卖点、产品、人物、评价、口令。",
    priceRef: "¥800 - ¥2000",
    priceMin: 800, priceMax: 2000,
    period: "5-10 天",
    deliverables: "5 条 30-60 秒成片 + 字幕 + 文案脚本",
    needBuyerProvide: "店铺类型、城市、卖点 3 条、参考账号、可用素材",
    supportPhased: true,
    skills: ["短视频", "探店脚本", "剪映", "AI 配音"],
    publishTpl: "shop",
    publishCategory: "商家",
    publishTitle: "本地店铺想做 5 条探店短视频",
    publishDesc: "请描述：店铺类型、所在城市、卖点、参考账号、希望投放平台、需要不需要原创脚本。",
  },
  {
    slug: "xhs-content-plan",
    title: "小红书 30 天选题日历",
    category: "自媒体",
    tag: "自媒体",
    summary: "围绕你的账号方向，给出 30 天选题 + 标题 + 封面方向 + 发布节奏。",
    priceRef: "¥200 - ¥600",
    priceMin: 200, priceMax: 600,
    period: "3-5 天",
    deliverables: "30 篇选题表 + 标题样式 + 封面建议 + 节奏表",
    needBuyerProvide: "账号方向、目标用户、对标账号 3 个",
    supportPhased: false,
    skills: ["小红书", "选题", "内容运营"],
    publishTpl: "creator",
    publishCategory: "自媒体",
    publishTitle: "想做小红书账号，需要 30 天的选题和标题",
    publishDesc: "请描述：账号方向、目标用户、已发笔记数量、对标账号链接、希望的更新节奏。",
  },
  {
    slug: "study-material",
    title: "考研 / 资格证 学习资料整理",
    category: "学习",
    tag: "学习",
    summary: "把零散资料整理成结构清晰的电子讲义 / 思维导图 / PPT，可加原创讲解。",
    priceRef: "¥150 - ¥800",
    priceMin: 150, priceMax: 800,
    period: "3-7 天",
    deliverables: "PDF 讲义 / PPT / 思维导图（任选） + 重点摘录",
    needBuyerProvide: "原始资料、科目、范围、希望的形式与字数",
    supportPhased: false,
    skills: ["资料整理", "考研", "PPT"],
    publishTpl: "study",
    publishCategory: "学习",
    publishTitle: "想整理一份学习资料",
    publishDesc: "请描述：科目、范围、希望的形式（PPT / PDF / 思维导图）、字数、是否要原创讲解。",
  },
  {
    slug: "ai-video-script",
    title: "AI 视频脚本（产品 / 数字人）",
    category: "AI视频",
    tag: "AI 视频",
    summary: "60-90 秒的 AI 视频脚本：分镜、口播、字幕、画面提示词，可直接拿去出片。",
    priceRef: "¥150 - ¥400",
    priceMin: 150, priceMax: 400,
    period: "1-3 天",
    deliverables: "脚本 + 分镜表 + 口播字幕 + 画面提示词",
    needBuyerProvide: "产品 / 主题、目标人群、参考视频、想要的风格",
    supportPhased: false,
    skills: ["脚本", "分镜", "数字人", "Prompt"],
    publishTpl: "video",
    publishCategory: "AI视频",
    publishTitle: "想要一份可以直接拿去出片的 AI 视频脚本",
    publishDesc: "请描述：用途场景、目标受众、参考案例链接、画面风格、需不需要配音和字幕、希望几天内交付。",
  },
  {
    slug: "small-tool",
    title: "做个小工具（网页 / 查询器）",
    category: "小工具",
    tag: "小工具",
    summary: "把你脑里的小工具想法做成一个可以直接用的网页：查询器、计算器、抽卡器…",
    priceRef: "¥300 - ¥1000",
    priceMin: 300, priceMax: 1000,
    period: "3-7 天",
    deliverables: "可访问的网页链接 + 源码包（可选） + 部署说明",
    needBuyerProvide: "使用场景、核心功能、参考产品、是否需要登录 / 部署",
    supportPhased: true,
    skills: ["前端", "Vibe Coding", "API"],
    publishTpl: "tool",
    publishCategory: "小工具",
    publishTitle: "想做一个 XX 小工具网页",
    publishDesc: "请描述：使用人群、核心功能、希望的数据来源、是否需要登录、是否需要部署、参考产品链接。",
  },
  {
    slug: "service-bot",
    title: "客服机器人 / 自动回复",
    category: "AI自动化",
    tag: "自动化",
    summary: "微信 / 飞书 / 网页客服机器人，常见问题 AI 自动答，复杂问题转人工。",
    priceRef: "¥800 - ¥2500",
    priceMin: 800, priceMax: 2500,
    period: "5-10 天",
    deliverables: "客服机器人 + 知识库 + 后台 + 接入说明",
    needBuyerProvide: "常见问答清单、想接入的渠道、是否需要转人工",
    supportPhased: true,
    skills: ["Dify", "Coze", "客服机器人", "知识库"],
    publishTpl: "workflow",
    publishCategory: "自动化",
    publishTitle: "想做一个客服自动回复机器人",
    publishDesc: "请描述：业务场景、常见问题清单、想接入的渠道（微信 / 飞书 / 网页）、是否需要转人工。\n\n[标签建议：客服机器人]",
  },
];

export function findOfficialService(slug: string): OfficialService | undefined {
  return OFFICIAL_SERVICES.find(s => s.slug === slug);
}

// V6.4 分类参考价（用于 publish 第三步价格提示）
export const CATEGORY_PRICE_HINTS: Record<string, { range: string; note: string }> = {
  "AI视频":   { range: "¥300 - ¥3000", note: "脚本类 ¥150 起，成片每条 ¥300-¥800，长视频按时长" },
  "小工具":   { range: "¥300 - ¥3000", note: "简单网页 ¥300-¥800，复杂带后端建议 ¥1500+" },
  "学习":     { range: "¥100 - ¥800",  note: "整理类 ¥100-¥300，原创讲解 ¥500+" },
  "商家":     { range: "¥300 - ¥3000", note: "宣传图单条 ¥80-¥200，5 条短视频套餐 ¥800-¥2000" },
  "自媒体":   { range: "¥150 - ¥1500", note: "选题日历 ¥200-¥600，单篇文案 ¥80-¥200" },
  "自动化":   { range: "¥200 - ¥3000", note: "工具排错 ¥150-¥500，工作流搭建 ¥600-¥2000" },
  "灵感":     { range: "¥200 - ¥2000", note: "建议先和创作者聊清楚再确定预算" },
  "快单":     { range: "¥30 - ¥300",   note: "海报 / 头像 / PPT 单页常见 ¥30-¥150" },
};

// V6.4 6 个痛点落地页配置
export type UseCase = {
  topic: string;     // /use-cases/:topic
  badge: string;
  title: string;
  hero: string;
  intro: string;
  pains: string[];
  serviceSlugs: string[];   // 推荐的官方服务包 slug
  publishTpl: string;
  publishLabel: string;
};

export const USE_CASES: Record<string, UseCase> = {
  "tool-rescue": {
    topic: "tool-rescue",
    badge: "工具急救",
    title: "AI 工具装不上 / 跑不通？远程帮你救",
    hero: "OpenClaw / ComfyUI / Dify / n8n / Coze 装不上？远程一次帮你搞定。",
    intro: "环境配置、依赖冲突、模型加载失败、显存不足、报错看不懂——由会的人远程协助你跑通，平台全程保障。",
    pains: [
      "OpenClaw 装到一半报错，看不懂日志",
      "ComfyUI 节点装好了但模型加载失败",
      "Dify 想接文档但不知道怎么搭",
      "n8n 工作流跑不通，Webhook 接不上",
      "想部署到服务器但没经验",
    ],
    serviceSlugs: ["openclaw-install", "comfyui-rescue", "dify-knowledgebase", "n8n-workflow", "service-bot"],
    publishTpl: "tool-install",
    publishLabel: "发一个工具急救需求",
  },
  "local-business": {
    topic: "local-business",
    badge: "本地商家",
    title: "门店想做宣传？AI 帮你出脚本和短视频",
    hero: "餐饮 / 美业 / 教培 / 零售：宣传图、探店脚本、短视频、团购图，找会的人帮你做。",
    intro: "你只要描述店铺、卖点和投放平台，平台会撮合熟悉本地商家的创作者来对接。",
    pains: [
      "刚开店，不知道怎么发抖音 / 小红书",
      "请代运营太贵，想自己拍但没脚本",
      "节假日团购图、菜单图来不及做",
      "想做一组探店短视频但找不到人写脚本",
    ],
    serviceSlugs: ["local-shop-video", "ai-video-script", "xhs-content-plan", "small-tool"],
    publishTpl: "shop",
    publishLabel: "我是商家，发一个宣传需求",
  },
  "study": {
    topic: "study",
    badge: "学生 / 学习",
    title: "考研 / 考证 / 学习资料？AI 帮你整理",
    hero: "把几十份零散资料整理成 PPT / PDF / 思维导图，节省一周时间。",
    intro: "提供原始资料和范围，找会整理 + 会用 AI 的人帮你出一份能直接用的讲义。",
    pains: [
      "考研冲刺，资料太多看不完",
      "想做一份精简版的考点 PPT",
      "几十份文献想出一份综述",
      "需要把笔记做成思维导图",
    ],
    serviceSlugs: ["study-material", "small-tool"],
    publishTpl: "study",
    publishLabel: "发一个学习资料整理需求",
  },
  "content-creator": {
    topic: "content-creator",
    badge: "自媒体",
    title: "做账号没思路？AI 帮你出选题和脚本",
    hero: "小红书 / 抖音 / 视频号：30 天选题、标题、封面、文案、脚本一站式。",
    intro: "不管是新号起号还是老号缺题，找熟悉对应平台的内容人帮你规划和落地。",
    pains: [
      "新号不知道发什么，没爆款思路",
      "已经发了几十篇，但选题枯竭",
      "想做账号矩阵，需要内容日历",
      "AI 视频脚本不知道怎么写",
    ],
    serviceSlugs: ["xhs-content-plan", "ai-video-script", "local-shop-video"],
    publishTpl: "creator",
    publishLabel: "发一个内容规划需求",
  },
  "office": {
    topic: "office",
    badge: "上班族",
    title: "想让工作更省事？AI 帮你自动化重复工作",
    hero: "周报、表格、PPT、会议纪要、数据处理——把重复劳动交给 AI。",
    intro: "把你每天重复在做的事描述清楚，找会工作流的人帮你搭一个能跑起来的方案。",
    pains: [
      "每周写周报像挤牙膏",
      "Excel 数据要做透视和清洗",
      "会议录音要整理成会议纪要",
      "邮件回复模板想 AI 自动生成",
    ],
    serviceSlugs: ["n8n-workflow", "dify-knowledgebase", "service-bot", "small-tool"],
    publishTpl: "workflow",
    publishLabel: "发一个办公自动化需求",
  },
  "side-hustle": {
    topic: "side-hustle",
    badge: "副业 / 接单",
    title: "想靠 AI 接单赚钱？从小单开始练手",
    hero: "会装工具 / 会做视频 / 会搭自动化 / 会写脚本，都能在这里接单。",
    intro: "从 ¥100 的小单开始，按真实需求练手积累作品集，平台全程保障撮合。",
    pains: [
      "会用 AI，但不知道怎么变现",
      "想接单但不知道从哪类单开始",
      "想看看别人都接什么单、报什么价",
      "想发自己的接单名片让买家找到我",
    ],
    serviceSlugs: ["openclaw-install", "comfyui-rescue", "small-tool", "ai-video-script"],
    publishTpl: "tool-install",
    publishLabel: "去看看真实需求",
  },
};
