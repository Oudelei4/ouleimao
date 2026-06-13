export interface PublishHint {
  type: string;
  text: string;
  appendText: string;
}

const AI_KEYWORDS   = ["ai机器人", "客服机器人", "自动回复", "智能体", "agent", "dify", "coze", "n8n", "工作流", "知识库", "rag", "自动客服", "问答库", "自动处理"];
const WEB_KEYWORDS  = ["网站", "小程序", "网页", "系统", "程序", "app", "原型", "页面", "后台", "前端", "后端", "接口", "管理系统", "登录", "数据库"];
const TOOL_KEYWORDS = ["表格", "excel", "飞书", "库存", "利润", "成本", "提成", "排班", "记录", "统计", "自动计算", "自动化", "工具", "模板", "台账", "报表"];
const DATA_KEYWORDS = ["数据", "整理", "清洗", "分类", "分析", "统计", "报表", "爬取", "采集", "名单", "资料", "csv"];
const CONTENT_KEYWORDS = ["文案", "脚本", "短视频", "抖音", "小红书", "快手", "视频号", "海报", "封面", "标题", "卖点", "详情页", "菜单", "活动", "宣传", "图片", "设计", "ppt", "简历", "报告"];

type HintCategory = "ai" | "web" | "tool" | "data" | "content" | "fallback";

const QUICK_ID_CATEGORY: Record<string, HintCategory> = {
  workflow:     "ai",
  tool:         "web",
  video:        "content",
  copy:         "content",
  poster:       "content",
  avatar:       "content",
  shop:         "content",
  "prompt-pack": "fallback",
};

function matches(lower: string, keywords: string[]): boolean {
  return keywords.some(k => lower.includes(k));
}

function categoryFromText(lower: string): HintCategory {
  if (matches(lower, AI_KEYWORDS))      return "ai";
  if (matches(lower, WEB_KEYWORDS))     return "web";
  if (matches(lower, TOOL_KEYWORDS))    return "tool";
  if (matches(lower, DATA_KEYWORDS))    return "data";
  if (matches(lower, CONTENT_KEYWORDS)) return "content";
  return "fallback";
}

const HINTS: Record<HintCategory, PublishHint[]> = {
  ai: [
    { type: "交付形式", text: "可以说明需要工作流配置、机器人原型、部署教程还是可运行工具。", appendText: "交付形式：" },
    { type: "使用场景", text: "可以补充用于客服、社群、内部问答还是销售辅助。",               appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清输入是什么、输出是什么、需要回答哪些问题。",           appendText: "验收标准：" },
    { type: "风格/目标", text: "可以说明更重视准确率、响应速度还是维护简单。",               appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以补充是否已有知识库资料，以及期望完成时间。",             appendText: "数量/时间：" },
  ],
  web: [
    { type: "交付形式", text: "可以说明需要页面原型、静态页面、可运行版本还是完整系统。",   appendText: "交付形式：" },
    { type: "使用场景", text: "可以补充给谁使用、手机端还是电脑端、是否需要登录。",         appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清需要哪些页面、按钮、字段和核心流程。",               appendText: "验收标准：" },
    { type: "风格/目标", text: "可以说明更重视快速可用、视觉美观还是后续可扩展。",          appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以补充页面数量、功能范围和期望交付时间。",                appendText: "数量/时间：" },
  ],
  tool: [
    { type: "交付形式", text: "可以说明需要 Excel、飞书表格、网页工具还是小程序原型。",     appendText: "交付形式：" },
    { type: "使用场景", text: "可以补充谁来使用、几个人同时用、是否需要多人协作。",         appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清需要哪些字段、公式、统计结果或预警规则。",           appendText: "验收标准：" },
    { type: "风格/目标", text: "可以说明更重视简单好用，还是数据分析和可视化。",            appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以补充是否需要示例数据、使用说明和期望完成时间。",        appendText: "数量/时间：" },
  ],
  data: [
    { type: "交付形式", text: "可以说明需要整理成 Excel、CSV、报告还是图表。",              appendText: "交付形式：" },
    { type: "使用场景", text: "可以补充这些数据用于销售、运营、库存、调研还是汇报。",       appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清字段、去重规则、分类标准和准确率要求。",             appendText: "验收标准：" },
    { type: "风格/目标", text: "可以说明更重视完整性、准确性还是分析结论。",               appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以补充大概数据量和期望完成时间。",                        appendText: "数量/时间：" },
  ],
  content: [
    { type: "交付形式", text: "可以说明需要几条文案、几张图、几版方案或完整脚本。",         appendText: "交付形式：" },
    { type: "使用场景", text: "可以补充用于抖音、小红书、朋友圈还是电商详情页。",           appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清是否需要标题、正文、分镜、CTA 或尺寸要求。",         appendText: "验收标准：" },
    { type: "风格/目标", text: "可以说明风格偏正式、活泼、促销、种草还是专业干货。",        appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以补充需要多少条/多少版，以及期望交付时间。",             appendText: "数量/时间：" },
  ],
  fallback: [
    { type: "交付形式", text: "可以补充你希望最终拿到什么文件或成果。",                    appendText: "交付形式：" },
    { type: "使用场景", text: "可以说明这个成果准备用在哪里、给谁看或谁来用。",            appendText: "使用场景：" },
    { type: "验收标准", text: "可以写清你会如何判断服务方完成得好不好。",                  appendText: "验收标准：" },
    { type: "风格/目标", text: "可以补充偏好的风格、目标效果或参考案例。",                 appendText: "风格/目标：" },
    { type: "数量/时间", text: "可以说明需要几个版本、几天完成、是否需要修改。",            appendText: "数量/时间：" },
  ],
};

export function getPublishHintSuggestions(description: string, quickTypeId?: string): PublishHint[] {
  const trimmed = description.trim();
  const chCount = (trimmed.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  const hasText = chCount >= 3 || trimmed.length >= 6;

  if (hasText) {
    return HINTS[categoryFromText(trimmed.toLowerCase())];
  }

  if (quickTypeId && QUICK_ID_CATEGORY[quickTypeId]) {
    return HINTS[QUICK_ID_CATEGORY[quickTypeId]];
  }

  return [];
}
