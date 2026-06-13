import { useState } from "react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, ArrowRight, BookOpen, Zap, Table2, Bot, HeadphonesIcon, Puzzle } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

interface Template {
  id: string;
  category: string;
  title: string;
  scenario: string;
  preview: string;
  tags: string[];
  templateText: string;
}

const CATEGORIES = [
  { label: "全部", value: "全部", icon: BookOpen },
  { label: "AI视频脚本", value: "AI视频脚本", icon: Zap },
  { label: "文案营销", value: "文案营销", icon: Puzzle },
  { label: "表格工具", value: "表格工具", icon: Table2 },
  { label: "自动化流程", value: "自动化流程", icon: Bot },
  { label: "客服话术", value: "客服话术", icon: HeadphonesIcon },
  { label: "需求拆解", value: "需求拆解", icon: Puzzle },
];

const TEMPLATES: Template[] = [
  {
    id: "xhs-explore",
    category: "AI视频脚本",
    title: "小红书探店短视频脚本",
    scenario: "本地商家 / 探店博主",
    preview: "帮我写一份60秒探店视频脚本，包含开场钩子、产品亮点展示（3个）和结尾互动引导……",
    tags: ["小红书", "探店", "短视频", "脚本"],
    templateText: "帮我写一份60秒小红书探店短视频脚本。店铺类型：[填写]，主要卖点：[填写]，目标观众：[填写]。要求：开场钩子（5秒）、产品亮点展示（30秒×3个卖点）、互动引导（10秒）、结尾CTA。语气轻松活泼，适合年轻女性观众。",
  },
  {
    id: "product-video",
    category: "AI视频脚本",
    title: "产品卖点短视频脚本",
    scenario: "电商卖家 / 产品推广",
    preview: "为电商产品写一份30秒短视频脚本，突出核心卖点和用户痛点解决……",
    tags: ["电商", "产品推广", "卖点", "脚本"],
    templateText: "为我的产品写一份30秒短视频推广脚本。产品名称：[填写]，核心卖点：[填写]，解决的用户痛点：[填写]，目标平台：[抖音/小红书/视频号]。脚本需要：前3秒抓眼球（痛点共鸣）、中间展示3个核心卖点、结尾限时优惠引导下单。",
  },
  {
    id: "wechat-event",
    category: "文案营销",
    title: "朋友圈活动文案",
    scenario: "线下活动 / 促销运营",
    preview: "写一组朋友圈活动推广文案，包含开场预告、活动当天和收尾总结三条……",
    tags: ["朋友圈", "活动", "文案", "促销"],
    templateText: "帮我写一组朋友圈活动推广文案（共3条：预热、活动当天、收尾）。活动类型：[填写]，时间：[填写]，核心优惠：[填写]，目标客群：[填写]。风格：[轻松/正式/温情]，每条100字以内，带emoji，有行动号召。",
  },
  {
    id: "xhs-grass",
    category: "文案营销",
    title: "小红书种草笔记",
    scenario: "品牌推广 / KOC营销",
    preview: "写一篇真实感种草笔记，包含使用前后对比、产品体验和真实评价……",
    tags: ["小红书", "种草", "内容营销", "KOC"],
    templateText: "帮我写一篇小红书种草笔记。产品：[填写]，产品卖点：[填写]，我的使用场景：[填写]，使用前后对比：[填写]。要求：真实感强（非硬广风），包含使用体验、3个优点和1个小缺点（增加真实感），结尾引导互动，配上合适的话题标签（5-8个）。字数300字左右。",
  },
  {
    id: "inventory-table",
    category: "表格工具",
    title: "小店库存利润表",
    scenario: "零售店主 / 电商卖家",
    preview: "帮我设计一个Excel库存利润管理表，能自动计算利润率和库存预警……",
    tags: ["Excel", "库存管理", "利润", "表格"],
    templateText: "帮我设计一个小店库存利润管理Excel表格。需要包含：商品名称/SKU、进货价、售价、库存数量、库存金额、销售数量、利润、利润率（自动计算）、库存预警线（低于设定数量变红）。最好有月度汇总和畅销品TOP10排名。我的店铺类型：[填写]，大约有[填写]个SKU。",
  },
  {
    id: "customer-followup",
    category: "表格工具",
    title: "客户跟进登记表",
    scenario: "销售 / 私域运营",
    preview: "设计一个销售客户跟进表，记录客户信息、跟进阶段和下次行动……",
    tags: ["CRM", "客户管理", "销售", "跟进"],
    templateText: "帮我设计一个客户跟进管理表格（Excel或飞书表格均可）。需要记录：客户姓名/公司、联系方式、来源渠道、意向产品、当前跟进阶段（潜客/意向/报价/成交/流失）、最近跟进时间、下次跟进日期、跟进备注。加上漏斗统计（各阶段客户数量汇总）。我负责的业务类型：[填写]。",
  },
  {
    id: "cs-auto-reply",
    category: "自动化流程",
    title: "客服自动回复流程",
    scenario: "电商客服 / 私域服务",
    preview: "设计一套客服自动回复流程图，覆盖常见问题和转人工判断条件……",
    tags: ["客服", "自动化", "流程", "机器人"],
    templateText: "帮我设计一套客服自动回复流程。我的业务类型：[填写]，主要客服场景：[填写常见问题类型]，当前使用的客服工具：[微信/企业微信/淘宝/其他]。需要覆盖：订单查询、发货进度、退换货政策、常见产品问题自动回复，以及何时触发转人工的判断逻辑。输出流程图描述或Markdown格式。",
  },
  {
    id: "daily-data-alert",
    category: "自动化流程",
    title: "每日数据汇总提醒",
    scenario: "运营团队 / 管理者",
    preview: "搭建一个自动抓取数据并每日定时推送汇总报告到微信/钉钉的流程……",
    tags: ["自动化", "数据", "定时提醒", "n8n"],
    templateText: "帮我设计/搭建一个每日数据自动汇总推送流程。数据来源：[填写，如Excel表格/飞书/Google Sheet/数据库]，需要汇总的指标：[填写，如销售额/订单数/新增用户]，推送时间：[填写，如每天早9点]，推送渠道：[微信企业号/钉钉/飞书/邮件]，推送格式：简洁日报。工具偏好：[n8n/Coze/简道云/其他]。",
  },
  {
    id: "presale-script",
    category: "客服话术",
    title: "售前咨询话术",
    scenario: "客服人员 / 销售助理",
    preview: "整理一套覆盖20+常见售前问题的标准话术，提升转化率……",
    tags: ["客服", "话术", "售前", "转化"],
    templateText: "帮我整理一套售前咨询标准话术。我的产品/服务：[填写]，客户主要关心的问题：[填写，如价格/效果/售后/发货]，常见顾虑：[填写]。需要覆盖：第一次咨询接待、价格异议处理、与竞品对比回应、催促下单话术、加微信/建群引导。语气要求：[专业/亲切/热情]。",
  },
  {
    id: "aftersale-script",
    category: "客服话术",
    title: "售后安抚话术",
    scenario: "客服人员 / 售后团队",
    preview: "设计一套处理客户投诉、退换货和差评的安抚话术模板……",
    tags: ["客服", "售后", "安抚", "投诉处理"],
    templateText: "帮我设计一套售后安抚话术。业务类型：[填写]，主要售后场景：[填写，如质量问题/物流延迟/使用问题/退款纠纷]。需要包含：第一步安抚开场白（降低客户情绪）、问题确认话术、解决方案提供（3种不同程度）、好评引导话术。要求真诚不套路，避免反复道歉式敷衍。",
  },
  {
    id: "describe-demand",
    category: "需求拆解",
    title: "不知道怎么描述需求",
    scenario: "第一次发布需求的买家",
    preview: "用问答式引导帮你理清楚到底想要什么，然后整理成一份清晰的需求说明……",
    tags: ["需求", "入门", "引导", "买家"],
    templateText: "我想找人帮我做一个AI相关的工作，但不太确定怎么描述。请帮我整理成清晰的需求：我的目的是[填写，如：省时间/提升内容质量/自动化某个流程]，目前手动在做的事情是[填写]，最终希望交付的成果是[填写，如：一个工具/一批文案/一套流程]，预算大概是[填写]，时间急迫程度：[不急/1周内/2-3天]。",
  },
  {
    id: "ai-tool-brief",
    category: "需求拆解",
    title: "找人做AI工具前要说清楚什么",
    scenario: "想做AI工具但不懂技术的买家",
    preview: "找AI工具开发者之前，需要提前准备的信息清单和需求文档模板……",
    tags: ["AI工具", "开发需求", "技术对接", "买家"],
    templateText: "我想请人帮我开发一个AI工具/自动化流程，请帮我整理成开发需求文档。工具要解决的问题：[填写]，主要使用场景：[填写]，大概的输入内容是什么：[填写]，期望的输出结果：[填写]，每天大概使用频率：[填写]，需要对接的已有系统/工具：[填写或无]，预算范围：[填写]，需要在[填写]前完成。",
  },
];

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "AI视频脚本": { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  "文案营销":   { bg: "bg-pink-50",   text: "text-pink-700",   border: "border-pink-200" },
  "表格工具":   { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200" },
  "自动化流程": { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
  "客服话术":   { bg: "bg-green-50",  text: "text-green-700",  border: "border-green-200" },
  "需求拆解":   { bg: "bg-amber-50",  text: "text-amber-700",  border: "border-amber-200" },
};

export default function AiResources() {
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState("全部");

  const filtered = activeCategory === "全部" ? TEMPLATES : TEMPLATES.filter(t => t.category === activeCategory);

  const handleCopy = (tpl: Template) => {
    navigator.clipboard.writeText(tpl.templateText).then(() => {
      toast({ title: "已复制到剪贴板", description: "你可以直接粘贴到发布需求的描述框里" });
    }).catch(() => {
      toast({ title: "复制失败", description: "请手动选中文字复制", variant: "destructive" });
    });
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl pb-24 md:pb-8">
      <PageMeta
        title="AI 资源库 — 需求描述模板"
        description="欧雷猫 AI 资源库：精选需求描述模板，涵盖 AI 视频脚本、自动化流程、数据分析、运营内容等场景，一键复制快速发布需求。"
        canonicalPath="/resources"
      />
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1.5">AI 资源库</h1>
        <p className="text-muted-foreground text-sm">选择一个模板，快速整理成可发布的需求。共 {TEMPLATES.length} 个模板，点击即可复制或直接发布。</p>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mb-5">
        {CATEGORIES.map(cat => (
          <button
            key={cat.value}
            onClick={() => setActiveCategory(cat.value)}
            className={`flex items-center gap-1.5 shrink-0 px-3.5 py-2 rounded-full text-sm font-medium transition-all border ${
              activeCategory === cat.value
                ? "bg-[#1677FF] text-white border-[#1677FF] shadow-sm"
                : "bg-white text-muted-foreground border-gray-200 hover:border-primary/40 hover:text-primary"
            }`}
          >
            <cat.icon className="h-3.5 w-3.5" />
            {cat.label}
            {activeCategory !== "全部" && cat.value !== "全部" && cat.value === activeCategory && null}
            {cat.value !== "全部" && <span className={`text-[10px] ml-0.5 font-normal ${activeCategory === cat.value ? "opacity-70" : "opacity-50"}`}>
              {TEMPLATES.filter(t => t.category === cat.value).length}
            </span>}
          </button>
        ))}
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map(tpl => {
          const colors = CATEGORY_COLORS[tpl.category] ?? { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200" };
          return (
            <div key={tpl.id}
              className="bg-white border border-gray-200 rounded-2xl p-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${colors.bg} ${colors.text} border ${colors.border} inline-block mb-1.5`}>
                    {tpl.category}
                  </span>
                  <h3 className="font-bold text-sm leading-snug">{tpl.title}</h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">适用：{tpl.scenario}</p>
                </div>
              </div>

              {/* Preview */}
              <div className="text-[12px] text-muted-foreground leading-relaxed bg-gray-50 rounded-xl p-3 mb-3 border border-gray-100 flex-1 line-clamp-3">
                {tpl.preview}
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1 mb-3">
                {tpl.tags.map(tag => (
                  <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-full bg-white border border-gray-200 text-muted-foreground">
                    {tag}
                  </span>
                ))}
              </div>

              {/* Actions */}
              <div className="flex gap-2 mt-auto">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 h-8 text-xs gap-1.5 border-gray-200 hover:border-primary/40"
                  onClick={() => handleCopy(tpl)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制模板
                </Button>
                <Link href={`/publish?quickDesc=${encodeURIComponent(tpl.templateText)}`} className="flex-1">
                  <Button
                    size="sm"
                    className="w-full h-8 text-xs gap-1.5 text-white border-none font-semibold"
                    style={{ background: "#FF7A00" }}
                  >
                    用这个发需求
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <div className="mt-8 p-5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 text-center">
        <div className="text-sm font-bold mb-1">没找到合适的模板？</div>
        <p className="text-xs text-muted-foreground mb-3">你可以直接在发布页输入一句话，让平台帮你整理成完整需求</p>
        <Link href="/publish">
          <Button size="sm" style={{ background: "#1677FF" }} className="text-white border-none font-semibold px-5">
            直接去发布需求 →
          </Button>
        </Link>
      </div>
    </div>
  );
}
