export interface DemandIntent {
  category: string;
  titleSuggestion: string;
  recommendedProviderTypes: string[];
  matchTags: string[];
  deliveryHint?: string;
}

export interface DemandPlan {
  variantName: string;
  variantKey: "simple" | "pro" | "fast";
  category: string;
  title: string;
  description: string;
  deliverables: string;
  acceptanceCriteria: string;
  matchTags: string[];
  recommendedProviderTypes: string[];
}

interface RuleVariants {
  category: string;
  matchTags: string[];
  recommendedProviderTypes: string[];
  titlePrefix: string;
  variants: { variantName: string; variantKey: "simple" | "pro" | "fast"; title: (input: string) => string; description: string; deliverables: string; acceptanceCriteria: string }[];
}

// ─── 规则库（每条规则带 3 个变体）────────────────────────────────────────────

const RULES_WITH_VARIANTS: { keywords: string[]; rule: RuleVariants }[] = [
  {
    keywords: ["视频", "短视频", "抖音", "快手", "脚本", "分镜", "口播", "剪映", "数字人", "短剧", "剧情", "宣传片", "配音"],
    rule: {
      category: "AI视频",
      matchTags: ["AI视频", "脚本", "口播", "内容制作"],
      recommendedProviderTypes: ["AI视频制作"],
      titlePrefix: "视频",
      variants: [
        {
          variantName: "简单实用版",
          variantKey: "simple",
          title: (input) => input.length <= 20 ? input : `帮我做视频：${input.slice(0, 14)}`,
          description: "核心需求：按要求产出视频 / 脚本成品，风格活泼自然，不需要复杂特效，能直接用于发布。",
          deliverables: "视频成品文件或脚本文档",
          acceptanceCriteria: "内容符合要求，可直接发布使用",
        },
        {
          variantName: "专业完整版",
          variantKey: "pro",
          title: (input) => input.length <= 20 ? input : `专业视频制作：${input.slice(0, 12)}`,
          description: "需要完整专业输出：含脚本创作、分镜设计、配音配乐、字幕包装，最终输出达到商用水准，可用于对外传播。",
          deliverables: "完整成片 + 脚本文档 + 素材源文件",
          acceptanceCriteria: "视觉/音频达到商用标准，字幕准确，符合平台格式要求",
        },
        {
          variantName: "快速交付版",
          variantKey: "fast",
          title: (input) => `48h交付视频需求`,
          description: "48 小时内快速产出。聚焦核心场景，不追求精细包装，内容简洁流畅，可直接使用。",
          deliverables: "视频成片文件（含基础字幕）",
          acceptanceCriteria: "内容准确，48小时内交付",
        },
      ],
    },
  },
  {
    keywords: ["文案", "朋友圈", "公众号", "标题", "种草", "带货", "推文", "软文", "内容运营", "小红书", "写作"],
    rule: {
      category: "自媒体",
      matchTags: ["文案", "营销", "种草", "内容运营"],
      recommendedProviderTypes: ["AI文案"],
      titlePrefix: "文案",
      variants: [
        {
          variantName: "简单实用版",
          variantKey: "simple",
          title: (input) => input.length <= 20 ? input : `文案需求：${input.slice(0, 14)}`,
          description: "输出一篇符合平台调性的文案，语言自然流畅，能引起目标用户共鸣，不过分堆砌卖点，可直接发布。",
          deliverables: "文案正文（Word 或在线文档）",
          acceptanceCriteria: "字数达标，符合平台风格，可直接发布",
        },
        {
          variantName: "专业完整版",
          variantKey: "pro",
          title: (input) => input.length <= 20 ? input : `品牌文案策划：${input.slice(0, 12)}`,
          description: "完整文案策划：含核心卖点梳理、标题多版本、正文 3 个风格变体、配图建议，交付可用于 A/B 测试的完整文案包。",
          deliverables: "文案策划包（多版本标题 + 多版本正文 + 配图建议）",
          acceptanceCriteria: "包含至少 3 版风格，有完整卖点逻辑",
        },
        {
          variantName: "快速交付版",
          variantKey: "fast",
          title: (input) => `24h交付：${input.slice(0, 14)}`,
          description: "24 小时内快速交付。一篇主推文案，不需要多版本，核心诉求清晰，可直接复制使用。",
          deliverables: "正式文案 1 篇",
          acceptanceCriteria: "符合需求方向，24小时内交付",
        },
      ],
    },
  },
  {
    keywords: ["表格", "excel", "飞书表格", "库存", "利润", "成本", "统计", "报表", "客户表", "数据整理", "数据处理"],
    rule: {
      category: "小工具",
      matchTags: ["表格", "数据整理", "库存", "报表"],
      recommendedProviderTypes: ["AI表格工具", "数据整理"],
      titlePrefix: "表格",
      variants: [
        {
          variantName: "简单实用版",
          variantKey: "simple",
          title: (input) => input.length <= 20 ? input : `做一个能自动计算的表格`,
          description: "核心需求：输入基础数据后自动计算结果，公式正确可用，不需要复杂界面，交付 Excel 或飞书文件即可。",
          deliverables: "Excel 或飞书表格文件（含公式）",
          acceptanceCriteria: "公式运行正常，填入数据后自动计算",
        },
        {
          variantName: "专业完整版",
          variantKey: "pro",
          title: (input) => input.length <= 20 ? input : `专业数据管理表格系统`,
          description: "需要完整的数据管理方案：多维数据录入、自动汇总统计、数据看板或图表，含操作说明，支持多人协作使用。",
          deliverables: "完整表格系统 + 使用说明文档",
          acceptanceCriteria: "逻辑准确，含汇总视图，有操作说明，支持多人使用",
        },
        {
          variantName: "快速交付版",
          variantKey: "fast",
          title: (input) => `3天交付：自动计算表格`,
          description: "3 天内交付基础版本。聚焦一个核心计算逻辑，不追求复杂，能快速上手使用，公式准确即可。",
          deliverables: "可直接使用的 Excel/飞书文件",
          acceptanceCriteria: "核心公式正确，3天内交付，可直接填入使用",
        },
      ],
    },
  },
  {
    keywords: ["自动化", "自动回复", "客服机器人", "工作流", "n8n", "dify", "coze", "agent", "自动", "定时推送", "批量处理"],
    rule: {
      category: "自动化",
      matchTags: ["AI工具", "自动化", "工作流"],
      recommendedProviderTypes: ["AI自动化流程", "AI智能客服"],
      titlePrefix: "自动化",
      variants: [
        {
          variantName: "简单实用版",
          variantKey: "simple",
          title: (input) => input.length <= 20 ? input : `搭建自动化流程`,
          description: "搭建一个核心自动化流程：触发条件明确，输出结果清晰，不追求高度复杂，能稳定运行即可。",
          deliverables: "可运行的工作流配置文件或部署说明",
          acceptanceCriteria: "核心流程能按预期触发，输出结果正确",
        },
        {
          variantName: "专业完整版",
          variantKey: "pro",
          title: (input) => input.length <= 20 ? input : `完整AI自动化系统搭建`,
          description: "完整自动化系统：多节点流程设计、异常处理、日志记录、接入多个平台，含运维文档，可长期稳定运行。",
          deliverables: "完整工作流 + 异常处理 + 运维说明文档",
          acceptanceCriteria: "全链路自动化，含异常日志，有运维说明",
        },
        {
          variantName: "快速交付版",
          variantKey: "fast",
          title: (input) => `快速搭建：自动化工具`,
          description: "3-5 天快速上线。聚焦单一核心流程，工具选型以易用为主，能解决眼前问题，后续可扩展。",
          deliverables: "基础工作流配置 + 简单说明",
          acceptanceCriteria: "核心流程跑通，3-5天内交付",
        },
      ],
    },
  },
  {
    keywords: ["网站", "小程序", "网页", "系统", "后台管理", "登录", "原型", "页面设计", "前端", "界面"],
    rule: {
      category: "小工具",
      matchTags: ["网站", "小程序", "系统", "原型"],
      recommendedProviderTypes: ["网站/小程序"],
      titlePrefix: "网站",
      variants: [
        {
          variantName: "简单实用版",
          variantKey: "simple",
          title: (input) => input.length <= 20 ? input : `搭建一个轻量网页工具`,
          description: "做一个轻量实用的页面或工具：核心功能几个页面，无需复杂后台，能正常访问和使用，不追求精美设计。",
          deliverables: "可访问的网页链接或小程序",
          acceptanceCriteria: "核心功能可用，页面正常加载，无明显错误",
        },
        {
          variantName: "专业完整版",
          variantKey: "pro",
          title: (input) => input.length <= 20 ? input : `专业网站/系统开发`,
          description: "完整网站系统：含用户登录、核心业务功能、后台管理、响应式设计，可部署上线，含基础 SEO 和安全设置。",
          deliverables: "完整代码 + 部署文档 + 后台管理",
          acceptanceCriteria: "全功能可用，已部署上线，含后台管理，代码可交付",
        },
        {
          variantName: "快速交付版",
          variantKey: "fast",
          title: (input) => `7天上线：网页/工具搭建`,
          description: "7 天内快速上线。聚焦 1-2 个核心页面，设计简洁即可，不追求完美，能解决当前需求。",
          deliverables: "可访问页面 + 基础功能",
          acceptanceCriteria: "核心功能跑通，7天内上线",
        },
      ],
    },
  },
];

const FALLBACK_VARIANTS: RuleVariants = {
  category: "其它",
  matchTags: ["AI服务"],
  recommendedProviderTypes: ["需求拆解顾问"],
  titlePrefix: "需求",
  variants: [
    {
      variantName: "简单实用版",
      variantKey: "simple",
      title: (input) => input.length <= 20 ? input : `AI需求：${input.slice(0, 16)}`,
      description: "核心需求：解决眼前主要问题，不过度设计，交付物明确可验收，预算合理即可达成。",
      deliverables: "根据沟通确认的交付物",
      acceptanceCriteria: "双方约定后验收",
    },
    {
      variantName: "专业完整版",
      variantKey: "pro",
      title: (input) => input.length <= 20 ? input : `专业定制：${input.slice(0, 14)}`,
      description: "完整专业输出：充分沟通需求后提供系统性解决方案，有完整交付物和验收标准，可持续迭代。",
      deliverables: "完整交付包 + 说明文档",
      acceptanceCriteria: "满足所有需求点，有明确验收标准",
    },
    {
      variantName: "快速交付版",
      variantKey: "fast",
      title: (input) => `快速完成：${input.slice(0, 14)}`,
      description: "3 天内快速产出核心部分，解决当前最迫切的问题，不追求完美，快速可用，后续可补充完善。",
      deliverables: "核心交付物（快速版）",
      acceptanceCriteria: "核心功能达标，3天内交付",
    },
  ],
};

// ─── 主函数 ────────────────────────────────────────────────────────────────────

export function analyzeDemandIntent(input: string): DemandIntent {
  const lower = input.toLowerCase();
  for (const { keywords, rule } of RULES_WITH_VARIANTS) {
    if (keywords.some((k) => lower.includes(k.toLowerCase()))) {
      const v = rule.variants[0];
      return {
        category: rule.category,
        titleSuggestion: v.title(input),
        recommendedProviderTypes: rule.recommendedProviderTypes,
        matchTags: rule.matchTags,
      };
    }
  }
  const v = FALLBACK_VARIANTS.variants[0];
  return {
    category: FALLBACK_VARIANTS.category,
    titleSuggestion: v.title(input),
    recommendedProviderTypes: FALLBACK_VARIANTS.recommendedProviderTypes,
    matchTags: FALLBACK_VARIANTS.matchTags,
  };
}

export function generateThreeVariants(input: string, seed = 0): DemandPlan[] {
  const lower = input.toLowerCase();
  let rule: RuleVariants = FALLBACK_VARIANTS;
  for (const { keywords, rule: r } of RULES_WITH_VARIANTS) {
    if (keywords.some((k) => lower.includes(k.toLowerCase()))) {
      rule = r;
      break;
    }
  }
  const variants = rule.variants;
  const rotated = [...variants.slice(seed % variants.length), ...variants.slice(0, seed % variants.length)];
  return rotated.map((v) => ({
    variantName: v.variantName,
    variantKey: v.variantKey,
    category: rule.category,
    title: v.title(input),
    description: v.description,
    deliverables: v.deliverables,
    acceptanceCriteria: v.acceptanceCriteria,
    matchTags: rule.matchTags.slice(0, 4),
    recommendedProviderTypes: rule.recommendedProviderTypes.slice(0, 2),
  }));
}

export const CAPABILITY_TYPES = [
  "AI视频制作",
  "AI文案",
  "AI设计",
  "AI表格工具",
  "AI自动化流程",
  "AI智能客服",
  "网站/小程序",
  "数据整理",
  "需求拆解顾问",
] as const;

export type CapabilityType = typeof CAPABILITY_TYPES[number];

const CAPABILITY_TO_TAGS: Record<string, string[]> = {
  "AI视频制作":   ["AI视频", "脚本", "口播", "内容制作", "短视频"],
  "AI文案":       ["文案", "营销", "种草", "内容运营"],
  "AI设计":       ["海报", "设计", "视觉", "AI图片"],
  "AI表格工具":   ["表格", "数据整理", "库存", "报表"],
  "AI自动化流程": ["AI工具", "自动化", "工作流", "n8n"],
  "AI智能客服":   ["智能客服", "自动回复", "客服", "自动化"],
  "网站/小程序":  ["网站", "小程序", "系统", "原型"],
  "数据整理":     ["数据整理", "统计", "报表", "表格"],
  "需求拆解顾问": ["AI服务"],
};

export function getTagsForCapabilities(capabilityTypes: string[]): string[] {
  const tags = new Set<string>();
  for (const cap of capabilityTypes) {
    const related = CAPABILITY_TO_TAGS[cap] ?? [];
    related.forEach((t) => tags.add(t));
  }
  return Array.from(tags);
}
