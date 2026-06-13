import { useState, useEffect, useMemo, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useSearch, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Package, MapPin, AlertCircle, ChevronRight, X, Zap, RefreshCw } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { findOfficialService, CATEGORY_PRICE_HINTS } from "@/lib/services-catalog";
import { getPublishHintSuggestions } from "@/lib/publishHints";
import { analyzeDemandIntent, generateThreeVariants, getTagsForCapabilities, type DemandPlan } from "@/lib/demand-intent";

const CATEGORIES: { value: string; label: string; sub: string }[] = [
  { value: "AI视频", label: "AI 视频 / 短剧", sub: "数字人、产品片、短剧、剧情片" },
  { value: "想象成片", label: "想象成片", sub: "梦境、故事、纪念、AI短剧、宠物" },
  { value: "小工具", label: "做个小工具", sub: "查询器、网页、表格工具" },
  { value: "学习", label: "学习 / 资料", sub: "考研资料、课程笔记、文献" },
  { value: "商家", label: "本地商家", sub: "门店宣传、探店脚本、海报" },
  { value: "自媒体", label: "自媒体账号", sub: "选题、脚本、内容日历" },
  { value: "自动化", label: "AI 自动化", sub: "客服自动回复、工作流" },
  { value: "灵感", label: "灵感变作品", sub: "梦境、故事、漫画分镜" },
  { value: "快单", label: "基础快单", sub: "海报、文案、PPT、头像" },
  { value: "其它", label: "其它 / 不确定", sub: "找不到合适分类？先发出来" },
];

// V7.6-B4：原有模板 + 7 类本地商家模板（用于 ?tpl= 预填）
const TEMPLATES: { id: string; label: string; sub: string; category: string; titleHint: string; descHint: string; budgetHint?: string; materialsHint?: string }[] = [
  { id: "video", label: "我想做视频", sub: "短视频 / 数字人 / 短剧", category: "AI视频",
    titleHint: "我想做一条 60 秒的产品宣传视频",
    descHint: "请描述：\n- 视频用途（宣传 / 讲解 / 短剧 / 带货 / 自媒体）\n- 时长（15s / 30s / 1 分钟 / 更长）\n- 风格（科技感 / 温情 / 活泼 / 电影感）\n- 是否需要脚本，或由创作者代写\n- 是否有参考视频（有的话附链接）\n- 截止时间\n\n[标签建议：AI视频 / 短视频]",
    budgetHint: "参考预算：200 - 2000 元（视时长和复杂度），短片通常 500 元起",
    materialsHint: "需提供：视频用途说明、时长要求、参考视频链接（有则提供）" },
  { id: "tool", label: "我想做小工具", sub: "网页 / 查询器 / 小程序", category: "小工具",
    titleHint: "我想做一个 XX 查询小工具",
    descHint: "请描述：使用人群、核心功能、希望的数据来源、是否需要登录、是否需要部署、参考产品链接。",
    budgetHint: "参考预算：300 - 3000 元（视功能复杂度），简单展示页 500 元起",
    materialsHint: "需提供：功能说明、目标用户描述、参考产品链接、是否需要部署" },
  { id: "shop", label: "我是商家想做宣传", sub: "门店 / 探店 / 团购", category: "商家",
    titleHint: "本地烧烤店想做 5 条探店短视频",
    descHint: "请描述：店铺类型、所在城市、卖点、参考账号、希望投放平台、需要不需要文案脚本。",
    budgetHint: "参考预算：100 - 500 元（单条视频），整套方案可打包询价",
    materialsHint: "需提供：店铺类型、城市区域、主推产品、有无参考账号" },
  { id: "study", label: "我想整理学习资料", sub: "考研 / 笔记 / PPT", category: "学习",
    titleHint: "想整理一份考研政治重点资料",
    descHint: "请描述：科目、范围、希望的形式（PPT / PDF / 思维导图）、字数、是否要原创讲解。" },
  { id: "creator", label: "我想做账号内容", sub: "选题 / 文案 / 日历", category: "自媒体",
    titleHint: "想做一个小红书账号的 30 天内容日历",
    descHint: "请描述：账号方向、目标用户、已发笔记数量、希望增长目标、对标账号链接。" },
  { id: "tool-install", label: "我想安装/配置一个 AI 工具", sub: "OpenClaw / ComfyUI / Dify / Coze / n8n", category: "自动化",
    titleHint: "想装一个 OpenClaw，本地环境一直配不通",
    descHint: "请描述：要装的工具名（OpenClaw / ComfyUI / Dify / Coze / n8n / Stable Diffusion 等）、操作系统（Win / Mac / Linux）、目前卡在哪一步、报什么错、希望本地装还是部署到服务器。\n\n[标签建议：工具安装/排错]" },
  { id: "tool-debug", label: "我想找人排查工具报错", sub: "依赖冲突 / 模型加载 / 启动报错", category: "自动化",
    titleHint: "ComfyUI 装好了但模型加载失败",
    descHint: "请描述：工具名和版本、报错截图或日志、之前做过什么改动、本机配置（显卡 / 内存 / 系统）。可以远程协助优先。\n\n[标签建议：工具排错]" },
  { id: "workflow", label: "我想搭一个自动化工作流", sub: "Dify 知识库 / n8n 流程 / Agent 配置", category: "自动化",
    titleHint: "想搭一个 Dify 知识库，但不会接文档",
    descHint: "请描述：用什么工具（Dify / Coze / n8n / Agent）、输入是什么（文档 / 表格 / 网页）、希望输出什么、给谁用、是否需要接微信 / 飞书 / 网页。\n\n[标签建议：工作流搭建]",
    budgetHint: "参考预算：200 - 2000 元（视节点数量和复杂度），基础流程 300 元起",
    materialsHint: "需提供：工具名称（Dify/n8n等）、数据来源说明、期望的输出结果" },
  { id: "deploy", label: "我想部署一个 AI 工具到服务器", sub: "API 接入 / 云服务器 / 域名", category: "自动化",
    titleHint: "想把某个 AI 工具部署到服务器供团队用",
    descHint: "请描述：要部署的工具、目标服务器（自有云 / 已有账号？）、需要域名 / HTTPS 吗、几个人同时用、是否需要登录鉴权。\n\n[标签建议：服务器部署 / API 接入]" },
  { id: "imagination", label: "想象成片（综合）", sub: "梦境 / 故事 / 纪念，先聊定方向", category: "想象成片",
    titleHint: "我有一个想象的画面，想做成短片",
    descHint: "请用大白话描述：你想呈现的核心画面是什么、给谁看（自己留念 / 朋友 / 账号粉丝）、希望多长、希望什么风格（梦幻 / 电影感 / 治愈 / 怀旧）。\n\n[标签建议：想象成片]" },
  { id: "dream-video", label: "梦境成片", sub: "印象深刻的梦做成短片", category: "想象成片",
    titleHint: "想把一个梦做成 30 秒短片",
    descHint: "梦的内容、3 个最深印象画面、希望色调、是否要旁白和音乐。\n\n[标签建议：梦境成片 / 电影感]" },
  { id: "story-video", label: "故事成片", sub: "脑子里的小故事变画面", category: "想象成片",
    titleHint: "想把我写的小故事做成 1 分钟短片",
    descHint: "故事大纲（300 字内）、想要的氛围、参考片段链接、是否需要分镜稿。\n\n[标签建议：故事成片 / 分镜脚本]" },
  { id: "memory-video", label: "回忆 / 纪念视频", sub: "给家人 / 朋友 / 自己留念", category: "想象成片",
    titleHint: "想给家人做一段纪念视频",
    descHint: "想纪念的人或事、可提供的照片或片段数量、希望出现的文字、希望的情绪基调。\n\n[标签建议：纪念视频]" },
  { id: "ai-short-drama", label: "AI 短剧片段", sub: "1-3 集 60-90s 短剧", category: "想象成片",
    titleHint: "想做 1 集 AI 短剧片段",
    descHint: "剧情梗概、主要角色形象描述、风格（古风 / 校园 / 悬疑 / 都市）、需要几集，是否要角色一致性。\n\n[标签建议：AI短剧 / 角色一致性]" },
  { id: "novel-video", label: "小说片段视觉化", sub: "把小说的画面做出来", category: "想象成片",
    titleHint: "想把我小说里的一个片段做成视觉化视频",
    descHint: "小说原文（1000 字内）、角色设定、世界观参考图、希望视频长度。\n\n[标签建议：小说片段 / 角色一致性]" },
  { id: "pet-story-video", label: "宠物故事视频", sub: "宠物题材 · 治愈/搞笑/纪念", category: "想象成片",
    titleHint: "想给我家宠物做一条故事视频",
    descHint: "宠物照片数量、想讲的故事、希望的语气（治愈 / 搞笑 / 纪念）、需不需要拟人化形象和配音。\n\n[标签建议：宠物视频]" },
  { id: "open", label: "我有一个说不清的想法", sub: "先聊聊，再确定方向", category: "灵感",
    titleHint: "我有一个想法，想找人帮我落地",
    descHint: "用大白话描述你的想法：你想做什么、给谁看、解决什么问题。说不清也没关系，平台会引导。" },
  { id: "promo-video", label: "AI 宣传视频", sub: "探店 / 产品 / 开业 / 活动", category: "商家",
    titleHint: "例如：帮我的门店做一条 30 秒 AI 宣传视频",
    descHint: "请简单说明：\n- 你的店铺类型\n- 想宣传什么产品/活动\n- 想发布到抖音/快手/视频号/朋友圈/其他\n- 有没有照片、视频或参考风格\n\n[标签建议：本地商家 / 宣传视频]" },
  { id: "poster", label: "门店海报", sub: "活动海报 / 促销图 / 朋友圈宣传图", category: "商家",
    titleHint: "例如：帮我做一张门店活动海报",
    descHint: "请简单说明：\n- 店铺名称、行业\n- 活动 / 促销主题\n- 希望投放位置（门店张贴 / 朋友圈 / 海报机）\n- 配色或风格偏好（可上传参考图）\n\n[标签建议：本地商家 / 海报]",
    budgetHint: "参考预算：30 - 200 元（单张），套图或多尺寸适当提高",
    materialsHint: "需提供：店铺名称、活动主题、配色偏好（可上传参考图）" },
  { id: "store-script", label: "探店脚本", sub: "抖音 / 快手 / 视频号 / 探店口播", category: "商家",
    titleHint: "例如：帮我写 3 条 60 秒探店口播脚本",
    descHint: "请简单说明：\n- 店铺类型、所在城市\n- 主推产品 / 特色\n- 投放平台（抖音 / 快手 / 视频号）\n- 口播风格（亲切 / 搞笑 / 专业）\n\n[标签建议：本地商家 / 探店脚本]" },
  { id: "social-copy", label: "平台文案", sub: "抖音 / 快手 / 小红书 / 视频号 / 朋友圈", category: "商家",
    titleHint: "例如：帮我写一周朋友圈/小红书宣传文案",
    descHint: "请简单说明：\n- 店铺名称、行业\n- 投放平台（抖音 / 快手 / 小红书 / 视频号 / 朋友圈，可多选）\n- 想宣传的内容（新品 / 活动 / 日常）\n- 文案风格（口语 / 文艺 / 专业）\n\n[标签建议：本地商家 / 平台文案]" },
  { id: "short-video-script", label: "短视频脚本", sub: "门店介绍 / 产品介绍 / 活动脚本", category: "商家",
    titleHint: "例如：帮我写门店介绍短视频脚本",
    descHint: "请简单说明：\n- 视频时长（15s / 30s / 60s）\n- 主题（门店介绍 / 产品介绍 / 活动）\n- 拍摄方式（口播 / 实拍 / AI 数字人）\n- 投放平台\n\n[标签建议：本地商家 / 短视频脚本]" },
  { id: "product-image", label: "商品图 / 宣传图", sub: "产品展示 / 团购主图 / 场景图", category: "商家",
    titleHint: "例如：帮我做一组团购主图 / 产品场景图",
    descHint: "请简单说明：\n- 产品类型\n- 用途（团购主图 / 详情图 / 朋友圈宣传）\n- 张数和尺寸\n- 是否有现成素材（实拍图 / 商品图）\n\n[标签建议：本地商家 / 商品图]" },
  { id: "other", label: "其他需求", sub: "我有别的想法，需要创作者帮我整理", category: "商家",
    titleHint: "例如：我有一个本地商家宣传需求，想找会 AI 的人帮我整理",
    descHint: "请用大白话说说你想做什么：\n- 店铺类型\n- 想达成的目标（拉新 / 复购 / 引流到群）\n- 期待的形式（视频 / 图片 / 文案 / 整套方案）\n- 想投放到哪些平台\n\n[标签建议：本地商家 / 其他]" },
  // V7.8-H1 新增
  { id: "copy", label: "AI 文案/脚本", sub: "短视频 / 小红书 / 公众号 / 直播口播", category: "自媒体",
    titleHint: "帮我写一套小红书账号 5 月份的内容文案",
    descHint: "请描述：\n- 平台（小红书 / 抖音 / 公众号 / 视频号）\n- 账号方向和目标用户\n- 字数 / 篇数 / 话题风格\n- 是否需要配图说明 / 排版建议\n\n[标签建议：文案 / 脚本]",
    budgetHint: "参考预算：30 - 300 元（单篇/条），批量文案可打包询价",
    materialsHint: "需提供：平台名称、账号方向、字数要求、参考风格示例" },
  { id: "avatar", label: "AI 头像写真", sub: "个人形象 / 艺术风格 / 商业头像", category: "快单",
    titleHint: "帮我做 5 张 AI 头像写真（商务风）",
    descHint: "请描述：\n- 风格（写实 / 动漫 / 水彩 / 商务 / 国风 / 赛博）\n- 张数和尺寸\n- 参考图或参考链接\n- 是否商用（商用通常需要额外授权）\n\n[标签建议：AI头像 / 写真]",
    budgetHint: "参考预算：50 - 300 元（5-10 张），商用授权另计",
    materialsHint: "需提供：本人清晰正脸照片 2-3 张、风格偏好、是否商用" },
  { id: "prompt-pack", label: "提示词/资料包", sub: "提示词模板 / 学习资料 / 教程文档", category: "学习",
    titleHint: "想要一套可灵 / Sora 高质量出片提示词包",
    descHint: "请描述：\n- 想要的类型（提示词 / 资料 / 教程）\n- 用途（视频 / 图片 / 写作 / 工具）\n- 希望的格式（文档 / 表格 / PDF）\n- 数量和使用场景\n\n[标签建议：提示词 / 资料]",
    budgetHint: "参考预算：20 - 200 元（份），大型资料包另议",
    materialsHint: "需提供：使用场景说明、目标工具名称、希望的格式" },
];

// V7.8-H1: 发布需求快速模板入口（8类）
const QUICK_TEMPLATES: { id: string; emoji: string; label: string; category: string }[] = [
  { id: "poster",       emoji: "🖼️", label: "AI 图片/海报",  category: "快单"   },
  { id: "video",        emoji: "🎬", label: "AI 视频",       category: "AI视频" },
  { id: "copy",         emoji: "✍️", label: "AI 文案/脚本",  category: "自媒体" },
  { id: "avatar",       emoji: "👤", label: "AI 头像写真",   category: "快单"   },
  { id: "tool",         emoji: "⚙️", label: "AI 网站/工具",  category: "小工具" },
  { id: "workflow",     emoji: "🤖", label: "AI 自动化",     category: "自动化" },
  { id: "shop",         emoji: "🏪", label: "本地商家宣传",  category: "商家"   },
  { id: "prompt-pack",  emoji: "📚", label: "提示词/资料",   category: "学习"   },
];

interface FormState {
  category: string;
  title: string;
  templateId: string;
  description: string;
  referenceLinks: string;
  needCommercial: boolean;
  needExclusive: boolean;
  allowShowcase: boolean;
  allowPhased: boolean;
  wantQuoteFirst: boolean;
  budgetType: "fixed" | "range" | "negotiable";
  budgetFixed: string;
  budgetMin: string;
  budgetMax: string;
  deliveryDays: string;
  fulfillmentRequirement: "none" | "suggested" | "required";
  needDeposit: boolean;
  depositPreset: "none" | "1000" | "5000" | "10000" | "custom";
  depositCustom: string;
  lowThreshold: boolean;
}

const INITIAL: FormState = {
  category: "", title: "", templateId: "", description: "", referenceLinks: "",
  needCommercial: false, needExclusive: false, allowShowcase: true, allowPhased: false, wantQuoteFirst: true,
  budgetType: "negotiable", budgetFixed: "", budgetMin: "", budgetMax: "", deliveryDays: "",
  fulfillmentRequirement: "none",
  needDeposit: false,
  depositPreset: "none",
  depositCustom: "",
  lowThreshold: false,
};

const DAYS_PRESETS = [
  { v: "", l: "可协商" },
  { v: "1", l: "1 天内" },
  { v: "3", l: "3 天内" },
  { v: "7", l: "7 天内" },
  { v: "15", l: "15 天内" },
];

function FieldError({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <div className="flex items-center gap-1 mt-1.5 text-xs text-[#FF4D4F]">
      <AlertCircle className="h-3 w-3 shrink-0" />
      <span>{msg}</span>
    </div>
  );
}

// 闲鱼式底部抽屉（白底，无外部依赖）
function BottomSheet({ open, title, onClose, children, footer }: {
  open: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white w-full max-w-xl rounded-t-2xl shadow-xl flex flex-col animate-in slide-in-from-bottom"
        style={{ maxHeight: "calc(100dvh - 80px)" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="text-sm font-semibold">{title}</div>
          <button onClick={onClose} className="p-1 -mr-1 text-muted-foreground hover:text-foreground" aria-label="关闭">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4 flex-1">{children}</div>
        {footer && (
          <div className="border-t px-4 pt-3 bg-white shrink-0"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// 细长条入口行
function Row({ label, value, placeholder, error, onClick }: {
  label: string; value: string | null; placeholder: string; error?: string | null; onClick: () => void;
}) {
  return (
    <div>
      <button type="button" onClick={onClick}
        className="w-full flex items-center justify-between gap-3 py-3 text-left active:bg-gray-50 transition-colors">
        <div className="text-sm text-foreground shrink-0">{label} <span className="text-[#FF4D4F]">*</span></div>
        <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
          <span className={`text-sm truncate ${value ? "text-foreground" : "text-muted-foreground"}`}>
            {value || placeholder}
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        </div>
      </button>
      {error && <FieldError msg={error} />}
    </div>
  );
}

export default function Publish() {
  const { toast } = useToast();
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const search = useSearch();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [refMedia, setRefMedia] = useState<MediaItem[]>([]);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [taskId, setTaskId] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const [appendedHints, setAppendedHints] = useState<Set<string>>(new Set());

  // V8.2-B: 从 URL 参数初始化 quickDesc（资源库模板跳转带入）
  const urlQuickDesc = (() => { try { return new URLSearchParams(search).get("quickDesc") ?? ""; } catch { return ""; } })();
  // V8.2-A1: 一句话整理需求（3 方案卡版）
  const [quickDesc, setQuickDesc] = useState(urlQuickDesc);
  const [plans, setPlans] = useState<DemandPlan[] | null>(null);
  const [selectedPlanIdx, setSelectedPlanIdx] = useState<number | null>(null);
  const [variantSeed, setVariantSeed] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  // Legacy compat for mutation body
  const analyzed = plans ? { matchTags: plans[selectedPlanIdx ?? 0]?.matchTags ?? [], recommendedProviderTypes: plans[selectedPlanIdx ?? 0]?.recommendedProviderTypes ?? [] } : null;

  const handleAnalyze = () => {
    const text = quickDesc.trim() || form.description.trim() || form.title.trim();
    if (!text) return;
    setAnalyzing(true);
    setTimeout(() => {
      const result = generateThreeVariants(text, variantSeed);
      setPlans(result);
      setSelectedPlanIdx(null);
      // 自动填充分类（仅当用户未选）
      if (!form.category && result[0]?.category) {
        setForm(f => ({ ...f, category: f.category || result[0].category }));
      }
      setAnalyzing(false);
    }, 400);
  };

  const handleRefreshVariants = () => {
    const text = quickDesc.trim() || form.description.trim() || form.title.trim();
    if (!text) return;
    setAnalyzing(true);
    const nextSeed = variantSeed + 1;
    setVariantSeed(nextSeed);
    setTimeout(() => {
      const result = generateThreeVariants(text, nextSeed);
      setPlans(result);
      setSelectedPlanIdx(null);
      setAnalyzing(false);
    }, 300);
  };

  const handleApplyPlan = (plan: DemandPlan) => {
    setForm(f => ({
      ...f,
      title: f.title || plan.title,
      category: f.category || plan.category,
      description: f.description || plan.description,
    }));
  };

  // 抽屉开关
  const [sheet, setSheet] = useState<"category" | "budget" | "days" | null>(null);
  // 抽屉内临时状态（用户点确认才回填）
  const [tmpBudgetType, setTmpBudgetType] = useState<FormState["budgetType"]>("negotiable");
  const [tmpBudgetFixed, setTmpBudgetFixed] = useState("");
  const [tmpBudgetMin, setTmpBudgetMin] = useState("");
  const [tmpBudgetMax, setTmpBudgetMax] = useState("");
  const [tmpDaysPreset, setTmpDaysPreset] = useState<string>("");
  const [tmpDaysCustom, setTmpDaysCustom] = useState<string>("");
  const [tmpDaysMode, setTmpDaysMode] = useState<"preset" | "custom">("preset");

  const refCategory = useRef<HTMLDivElement>(null);
  const refTitle = useRef<HTMLDivElement>(null);
  const refDesc = useRef<HTMLDivElement>(null);
  const refBudget = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!loading && !user) navigate("/login?next=/publish"); }, [user, loading, navigate]);

  const [fromService, setFromService] = useState<string | null>(null);
  const [fromSource, setFromSource] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(search);
    setFromSource(params.get("source"));
    const svc = params.get("service");
    if (svc) {
      const os = findOfficialService(svc);
      if (os) {
        setFromService(os.title);
        setForm(f => ({
          ...f,
          templateId: os.publishTpl,
          category: os.publishCategory,
          title: f.title || os.publishTitle,
          description: f.description || os.publishDesc,
          budgetType: "range",
        }));
        return;
      }
    }
    const tpl = params.get("tpl");
    if (tpl) {
      const t = TEMPLATES.find(x => x.id === tpl);
      if (t) {
        setForm(f => ({
          ...f,
          templateId: t.id,
          category: t.category,
          title: f.title || "",
          description: f.description || "",
        }));
      }
    }
    const cat = params.get("category");
    if (cat) setForm(f => ({ ...f, category: f.category || cat }));
  }, [search]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm(f => ({ ...f, [k]: v }));

  const currentTpl = useMemo(() => TEMPLATES.find(t => t.id === form.templateId), [form.templateId]);
  const publishHints = useMemo(() => getPublishHintSuggestions(form.description, form.templateId), [form.description, form.templateId]);
  const titlePh = currentTpl?.titleHint || "例如：我想做一个考研资料整理工具";
  const descPh = currentTpl?.descHint || "再说细一点：场景、风格、参考案例、目标人群、需要哪些素材…\n描述越详细，匹配越精准。";

  const errors = useMemo(() => {
    const e: Record<string, string | null> = {
      category: null, title: null, description: null, budget: null, deposit: null,
    };
    if (!form.category) e.category = "请选择需求类型";
    if (form.title.trim().length < 4) e.title = "请填写需求标题（至少 4 个字）";
    if (form.description.trim().length < 10) e.description = "请描述你想让创作者帮你做什么（至少 10 个字）";
    if (form.budgetType === "fixed" && (!form.budgetFixed || parseInt(form.budgetFixed) <= 0)) {
      e.budget = "请输入合理预算（大于 0）";
    }
    if (form.budgetType === "range" && (!form.budgetMin || !form.budgetMax)) {
      e.budget = "请填写预算上下限";
    }
    // V8.1-D1: 保证金校验
    if (form.needDeposit) {
      if (form.depositPreset === "none") {
        e.deposit = "请选择保证金金额";
      } else if (form.depositPreset === "custom") {
        const v = parseFloat(form.depositCustom);
        const budgetCapYuan = form.budgetType === "fixed" ? parseFloat(form.budgetFixed) : form.budgetType === "range" ? parseFloat(form.budgetMax) : null;
        if (isNaN(v) || v < 10) e.deposit = "保证金最小 ¥10";
        else if (budgetCapYuan && v > budgetCapYuan) e.deposit = `保证金不能超过预算上限 ¥${budgetCapYuan}`;
        else if (!budgetCapYuan && v > 1000) e.deposit = "无预算上限时保证金最大 ¥1000";
      }
    }
    return e;
  }, [form]);

  const hasError = Object.values(errors).some(Boolean);

  const mutation = useMutation({
    mutationFn: async () => {
      const tags: string[] = [];
      if (form.allowPhased) tags.push("[支持分阶段交付]");
      if (form.wantQuoteFirst) tags.push("[希望先沟通后报价]");
      if (form.lowThreshold) tags.push("[低门槛体验]");
      const description = tags.length ? `${form.description}\n\n${tags.join(" ")}` : form.description;

      // V8.1-D1: 计算保证金分值
      let depositAmountCents: number | null = null;
      if (form.needDeposit) {
        if (form.depositPreset === "custom") {
          const v = parseFloat(form.depositCustom);
          depositAmountCents = !isNaN(v) && v >= 10 ? Math.round(v * 100) : null;
        } else if (form.depositPreset !== "none") {
          depositAmountCents = parseInt(form.depositPreset, 10);
        }
      }

      const body: any = {
        category: form.category,
        title: form.title.trim(),
        description,
        referenceLinks: form.referenceLinks || null,
        needCommercial: form.needCommercial,
        needExclusive: form.needExclusive,
        noShowcase: !form.allowShowcase,
        allowNegotiate: form.wantQuoteFirst,
        budgetType: form.budgetType,
        deadline: null,
        deliveryDays: form.deliveryDays ? parseInt(form.deliveryDays, 10) : null,
        // V7.8-D1: 履约说明要求持久化
        guaranteeRequirement: form.fulfillmentRequirement,
        // V8.1-D1: 服务方履约保证金
        needDeposit: form.needDeposit,
        depositAmount: depositAmountCents,
        matchTags: [...(analyzed?.matchTags ?? []), ...(form.lowThreshold ? ["低门槛体验"] : [])],
        recommendedProviderTypes: analyzed?.recommendedProviderTypes ?? [],
      };
      if (form.budgetType === "fixed") body.budgetFixed = parseInt(form.budgetFixed);
      else if (form.budgetType === "range") {
        body.budgetMin = parseInt(form.budgetMin);
        body.budgetMax = parseInt(form.budgetMax);
      }
      body.mediaIds = refMedia.map(m => m.id);

      const r = await fetch("/api/submissions", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "发布失败");
      return data;
    },
    onSuccess: (data) => {
      setSubmittedId(data.id);
      setTaskId(data.taskId ?? null);
      // V8.3-C5.1: 发布成功后刷新需求大厅缓存，确保保证金等字段立即可见
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "发布成功", description: "你的需求已经在需求大厅展示" });
    },
    onError: (e: any) => toast({ title: "发布失败", description: e.message, variant: "destructive" }),
  });

  const handleSubmit = () => {
    setTried(true);
    if (hasError) {
      const target = errors.category ? refCategory.current
        : errors.title ? refTitle.current
        : errors.description ? refDesc.current
        : errors.budget ? refBudget.current
        : null;
      if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      toast({ title: "请检查表单", description: "有必填项还没填好", variant: "destructive" });
      return;
    }
    mutation.mutate();
  };

  // 打开预算抽屉时同步临时态
  const openBudget = () => {
    setTmpBudgetType(form.budgetType);
    setTmpBudgetFixed(form.budgetFixed);
    setTmpBudgetMin(form.budgetMin);
    setTmpBudgetMax(form.budgetMax);
    setSheet("budget");
  };
  const confirmBudget = () => {
    setForm(f => ({
      ...f,
      budgetType: tmpBudgetType,
      budgetFixed: tmpBudgetType === "fixed" ? tmpBudgetFixed : "",
      budgetMin: tmpBudgetType === "range" ? tmpBudgetMin : "",
      budgetMax: tmpBudgetType === "range" ? tmpBudgetMax : "",
    }));
    setSheet(null);
  };

  // 打开期望时间抽屉时同步临时态
  const openDays = () => {
    const isPreset = DAYS_PRESETS.some(p => p.v === form.deliveryDays);
    setTmpDaysMode(isPreset ? "preset" : "custom");
    setTmpDaysPreset(isPreset ? form.deliveryDays : "");
    setTmpDaysCustom(isPreset ? "" : form.deliveryDays);
    setSheet("days");
  };
  const confirmDays = () => {
    let val = "";
    if (tmpDaysMode === "preset") val = tmpDaysPreset;
    else {
      const n = parseInt(tmpDaysCustom, 10);
      if (!Number.isFinite(n) || n < 1 || n > 365) {
        toast({ title: "请输入 1-365 的天数", variant: "destructive" });
        return;
      }
      val = String(n);
    }
    set("deliveryDays", val);
    setSheet(null);
  };

  // 显示值
  const categoryLabel = CATEGORIES.find(c => c.value === form.category)?.label || null;
  const budgetLabel = (() => {
    if (form.budgetType === "negotiable") return "等待报价";
    if (form.budgetType === "fixed" && form.budgetFixed) return `¥${form.budgetFixed}`;
    if (form.budgetType === "range" && form.budgetMin && form.budgetMax) return `¥${form.budgetMin}–${form.budgetMax}`;
    return null;
  })();
  const daysLabel = (() => {
    if (!form.deliveryDays) return "可协商";
    const preset = DAYS_PRESETS.find(p => p.v === form.deliveryDays);
    return preset ? preset.l : `${form.deliveryDays} 天内`;
  })();

  // ── 发布成功页 ──
  if (submittedId) {
    const detailHref = taskId ? `/tasks/${taskId}` : "/my/tasks";
    const shareText = `我在 欧雷猫发了一个需求：${form.title}${taskId ? `（编号 #${taskId}）` : ""}，有会的朋友可以来看看。`;
    const onShare = async () => {
      try {
        if (navigator.share) await navigator.share({ title: "欧雷猫需求", text: shareText });
        else { await navigator.clipboard.writeText(shareText); toast({ title: "已复制分享文案，可粘贴给创作者" }); }
      } catch {/* 用户取消 */}
    };
    return (
      <div className="min-h-[70vh] flex flex-col bg-white">
        <MobileHeader title="发布成功" back="/" />
        <div className="flex-1 flex flex-col items-center px-6 py-10 max-w-md mx-auto w-full">
          <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mb-5">
            <CheckCircle2 className="h-12 w-12 text-[#52C41A]" />
          </div>
          <h1 className="text-xl font-bold mb-2">需求已发布</h1>
          <div className="flex items-center gap-2 mb-5">
            {taskId && <span className="text-xs text-muted-foreground">需求编号 #{taskId}</span>}
            <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#E6FFED", color: "#389E0D", border: "1px solid #B7EB8F" }}>
              招募中 · 已展示在需求大厅
            </span>
          </div>
          <div className="bg-white rounded-2xl p-5 border w-full text-sm leading-relaxed text-muted-foreground mb-3">
            <p className="text-foreground font-medium mb-2">接下来：</p>
            你的需求已经在「需求大厅」公开展示，AI 创作者会在平台内与你沟通报价。确认方案后通过平台支付宝完成付款，全程留痕有保障。<br/>
            <span className="text-[#FF4D4F] font-medium">请勿脱离平台私下交易</span>，平台外交易将无法获得保障、仲裁和售后支持。
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <Link href={detailHref}><Button className="w-full text-white border-none font-bold" style={{ background: "#1677FF" }}>查看我的需求</Button></Link>
            <Link href="/tasks"><Button variant="outline" className="w-full">去需求大厅看看</Button></Link>
            <Button variant="outline" className="w-full" onClick={onShare}>分享给创作者</Button>
            <Link href="/"><Button variant="outline" className="w-full">回到首页</Button></Link>
          </div>
          <Link
            href={`/support/contact?type=${encodeURIComponent("发布问题")}&relatedType=task${taskId ? `&relatedId=${taskId}` : ""}`}
            className="mt-3 text-xs text-muted-foreground underline self-center"
          >发布有问题？联系官方客服</Link>
          <button
            onClick={() => { setForm(INITIAL); setRefMedia([]); setSubmittedId(null); setTaskId(null); setTried(false); }}
            className="mt-2 text-xs text-muted-foreground underline"
          >再发一个需求</button>
        </div>
      </div>
    );
  }

  // ── 发布表单：白底一体式 ──
  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 110px)" }}>
      <MobileHeader title="发布需求" subtitle="一页搞定 · 全部免费发布" />

      <div className="px-3 py-3 max-w-xl mx-auto space-y-3">

        {/* 来源轻提示（保留窄条） */}
        {fromSource === "local-business" && (
          <div className="bg-[#F0F7FF] border border-[#D6E8FF] rounded-xl p-3 flex items-start gap-2">
            <MapPin className="h-4 w-4 text-[#1677FF] mt-0.5 shrink-0" />
            <div className="text-xs text-[#1F1F1F] leading-relaxed">
              你正在发布<b>本地商家需求</b>，可按下方提示补充信息。
            </div>
          </div>
        )}
        {fromService && (
          <div className="bg-[#FFF7F3] border border-[#FFD8C2] rounded-xl p-3 flex items-start gap-2">
            <Package className="h-4 w-4 text-[#FF7A00] mt-0.5 shrink-0" />
            <div className="text-xs text-[#1F1F1F] leading-relaxed">
              已根据服务包<b>「{fromService}」</b>预填了标题与描述，请按你的实际需求填写预算。
            </div>
          </div>
        )}

        {/* V8.2-A: 一句话整理需求 */}
        <div className="bg-white rounded-2xl border overflow-hidden">
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Zap className="h-4 w-4 text-[#1677FF]" />
              <span className="text-sm font-semibold">一句话说明你想做什么</span>
              <span className="text-xs font-normal text-muted-foreground ml-0.5">（可选 · 平台帮你整理）</span>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="例如：想做一个 60 秒产品宣传视频，风格活泼，需要配音"
                value={quickDesc}
                onChange={e => setQuickDesc(e.target.value.slice(0, 200))}
                className="flex-1 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 px-3 border-[#1677FF] text-[#1677FF] hover:bg-blue-50"
                onClick={handleAnalyze}
                disabled={analyzing || (!quickDesc.trim() && !form.title.trim() && !form.description.trim())}
              >
                {analyzing ? <RefreshCw className="h-4 w-4 animate-spin" /> : "整理"}
              </Button>
            </div>
            {/* V8.2-A1: 3 方案卡 */}
            {plans && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-medium text-[#1677FF] flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> 已整理 3 个方案，点击卡片使用
                  </div>
                  <button
                    type="button"
                    className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-[#1677FF] transition-colors"
                    onClick={handleRefreshVariants}
                    disabled={analyzing}
                  >
                    <RefreshCw className={`h-3 w-3 ${analyzing ? "animate-spin" : ""}`} />
                    换一批
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
                  {plans.map((plan, idx) => {
                    const isSelected = selectedPlanIdx === idx;
                    const variantColors: Record<string, { border: string; badge: string; bg: string }> = {
                      simple: { border: "border-blue-200", badge: "bg-[#1677FF] text-white", bg: "bg-blue-50/40" },
                      pro:    { border: "border-purple-200", badge: "bg-purple-600 text-white", bg: "bg-purple-50/40" },
                      fast:   { border: "border-orange-200", badge: "bg-[#FF7A00] text-white", bg: "bg-orange-50/40" },
                    };
                    const colors = variantColors[plan.variantKey] ?? variantColors.simple;
                    return (
                      <div
                        key={plan.variantKey}
                        className={`shrink-0 w-[210px] rounded-xl border-2 p-3 cursor-pointer transition-all ${colors.bg} ${isSelected ? "border-[#1677FF] shadow-sm ring-1 ring-[#1677FF]/20" : colors.border} hover:border-[#1677FF]/50`}
                        onClick={() => setSelectedPlanIdx(idx)}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${colors.badge}`}>{plan.variantName}</span>
                          {isSelected && <span className="text-[10px] text-[#1677FF] font-semibold">✓ 已选</span>}
                        </div>
                        <div className="font-semibold text-[13px] leading-snug mb-1.5 line-clamp-2">{plan.title}</div>
                        <div className="text-[11px] text-muted-foreground leading-relaxed line-clamp-3 mb-2">{plan.description}</div>
                        <div className="text-[10px] text-muted-foreground mb-2 flex gap-1">
                          <span className="shrink-0">交付：</span>
                          <span className="line-clamp-1">{plan.deliverables}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mb-2.5">
                          {plan.matchTags.slice(0, 3).map(t => (
                            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full bg-white border border-gray-200 text-muted-foreground">{t}</span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="w-full py-1.5 rounded-lg text-[12px] font-semibold transition-all border border-[#1677FF] text-[#1677FF] hover:bg-[#1677FF] hover:text-white"
                          onClick={(e) => { e.stopPropagation(); setSelectedPlanIdx(idx); handleApplyPlan(plan); }}
                        >
                          使用这个方案
                        </button>
                      </div>
                    );
                  })}
                </div>
                {selectedPlanIdx !== null && (
                  <div className="mt-2 text-[11px] text-[#52C41A] flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    已将方案内容填入表单（空白字段已自动填入，已有内容不覆盖）
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* V7.8-H1: 快速模板选择器 */}
        <div className="bg-white rounded-2xl border overflow-hidden">
          <div className="px-4 pt-4 pb-3">
            <div className="text-sm font-semibold mb-0.5">你想做什么？
              <span className="text-xs font-normal text-muted-foreground ml-1">选一个快速开始（可跳过）</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {QUICK_TEMPLATES.map(qt => {
                const active = form.templateId === qt.id;
                return (
                  <button key={qt.id} type="button"
                    onClick={() => {
                      const t = TEMPLATES.find(x => x.id === qt.id);
                      setForm(f => ({
                        ...f,
                        templateId: qt.id,
                        category: qt.category,
                        title: f.title || (t?.titleHint ?? ""),
                      }));
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      active ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200 text-foreground hover:border-[#1677FF]/40"
                    }`}>
                    <span>{qt.emoji}</span>
                    <span>{qt.label}</span>
                  </button>
                );
              })}
            </div>
            {form.templateId && currentTpl && (
              <div className="mt-2 space-y-1.5">
                <div className="text-[11px] text-[#1677FF] flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  已为你选好分类和参考标题，描述框保持空白，自由输入即可。
                </div>
                {(currentTpl.budgetHint || currentTpl.materialsHint) && (
                  <div className="bg-[#F0F7FF] rounded-lg p-2.5 space-y-1.5">
                    {currentTpl.budgetHint && (
                      <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                        <span className="shrink-0">💰</span>
                        <span>{currentTpl.budgetHint}</span>
                      </div>
                    )}
                    {currentTpl.materialsHint && (
                      <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                        <span className="shrink-0">📎</span>
                        <span>{currentTpl.materialsHint}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 主发布面板：白底一体式 */}
        <div className="bg-white rounded-2xl border overflow-hidden">

          {/* ① 标题（保留大输入） */}
          <div ref={refTitle} className="px-4 pt-4 pb-3">
            <div className="text-sm font-semibold mb-2">需求标题 <span className="text-[#FF4D4F]">*</span></div>
            <Input
              placeholder={titlePh}
              value={form.title}
              onChange={e => set("title", e.target.value.slice(0, 60))}
              className="text-base"
            />
            <div className="text-[11px] text-muted-foreground mt-1.5">{form.title.length}/60 · 越具体越容易被接单</div>
            {tried && <FieldError msg={errors.title} />}
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ② 描述（保留大文本框） */}
          <div ref={refDesc} className="px-4 py-3">
            <div className="text-sm font-semibold mb-2">需求描述 <span className="text-[#FF4D4F]">*</span></div>
            <Textarea
              rows={6}
              placeholder={descPh}
              value={form.description}
              onChange={e => set("description", e.target.value.slice(0, 2000))}
            />
            <div className="text-[11px] text-muted-foreground mt-1.5">{form.description.length}/2000</div>
            {tried && <FieldError msg={errors.description} />}
            {publishHints.length > 0 && (
              <div className="mt-3 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <div className="text-[12px] font-medium text-gray-600 mb-0.5">写得更清楚，服务方更容易报价</div>
                <div className="text-[11px] text-muted-foreground mb-2">这些只是建议，可忽略，也可点击补充到描述里。</div>
                <div className="flex flex-col gap-1.5">
                  {publishHints.map(hint => {
                    const appended = appendedHints.has(hint.appendText) || form.description.includes(hint.appendText);
                    return (
                      <button
                        key={hint.appendText}
                        type="button"
                        disabled={appended}
                        onClick={() => {
                          if (appended) return;
                          set("description", (form.description + `\n${hint.appendText}`).slice(0, 2000));
                          setAppendedHints(prev => new Set(prev).add(hint.appendText));
                        }}
                        className={[
                          "flex items-start gap-2 text-left rounded-lg px-2.5 py-1.5 text-[12px] transition-colors w-full",
                          appended
                            ? "bg-gray-100 text-gray-400 cursor-default"
                            : "bg-white border border-gray-200 hover:border-[#FF7A00] hover:bg-orange-50 cursor-pointer",
                        ].join(" ")}
                      >
                        <span className={[
                          "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight mt-0.5",
                          appended ? "bg-gray-200 text-gray-400" : "bg-orange-100 text-[#FF7A00]",
                        ].join(" ")}>
                          {hint.type}
                        </span>
                        <span className="leading-snug text-gray-600">{hint.text}</span>
                        {appended && <span className="ml-auto shrink-0 text-[10px] text-gray-400">已追加</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ③ 上传参考素材（精简） */}
          <div className="px-4 py-3">
            <div className="text-sm font-semibold mb-2">参考素材</div>
            <MediaUpload value={refMedia} onChange={setRefMedia} maxItems={6} label="可上传参考图/视频，帮助创作者理解效果" sourcePage="publish" />
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ④ 分类细长条 */}
          <div ref={refCategory} className="px-4">
            <Row
              label="需求类型 / 分类"
              value={categoryLabel}
              placeholder="请选择"
              error={tried ? errors.category : null}
              onClick={() => setSheet("category")}
            />
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ⑤ 预算细长条 */}
          <div ref={refBudget} className="px-4">
            <Row
              label="预算"
              value={budgetLabel}
              placeholder="请选择"
              error={tried ? errors.budget : null}
              onClick={openBudget}
            />
            {form.category && CATEGORY_PRICE_HINTS[form.category] && (
              <div className="mb-3 -mt-1 px-3 py-2 rounded-lg bg-[#1677FF]/5 text-[11px] text-muted-foreground leading-relaxed">
                <span className="text-[#1677FF] font-medium">「{form.category}」参考价 {CATEGORY_PRICE_HINTS[form.category].range}</span>
                <span className="ml-1">· {CATEGORY_PRICE_HINTS[form.category].note}</span>
              </div>
            )}
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ⑥ 期望完成时间细长条（替代溢出 input） */}
          <div className="px-4">
            <button type="button" onClick={openDays}
              className="w-full flex items-center justify-between gap-3 py-3 text-left active:bg-gray-50 transition-colors">
              <div className="text-sm text-foreground shrink-0">期望完成时间</div>
              <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
                <span className="text-sm text-foreground truncate">{daysLabel}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </div>
            </button>
          </div>

          <div className="h-px bg-gray-100 mx-4" />

          {/* ⑦ 参考链接（轻输入） */}
          <div className="px-4 py-3">
            <div className="text-[12px] text-muted-foreground mb-1.5">参考链接（可选）</div>
            <Textarea rows={2}
              placeholder="网盘 / 视频 / 文档链接，多个换行"
              value={form.referenceLinks}
              onChange={e => set("referenceLinks", e.target.value.slice(0, 1000))} />
          </div>
        </div>

        {/* ⑧ 更多交付要求 / 权属说明（保留展开/收起） */}
        <details className="bg-white rounded-2xl border group">
          <summary className="flex items-center justify-between px-4 py-3 cursor-pointer select-none">
            <div className="text-sm font-semibold">更多交付要求 / 权属说明（可选）</div>
            <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
            <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
          </summary>
          <div className="px-4 pb-4 space-y-3 border-t pt-3">
            {[
              { k: "needCommercial" as const, label: "成果用于商业用途", sub: "对方价格通常会更高" },
              { k: "needExclusive" as const, label: "需要独家创作", sub: "不允许对方再卖给别人" },
              { k: "allowShowcase" as const, label: "允许对方展示在作品集", sub: "买家不涉及敏感信息时打开" },
              { k: "allowPhased" as const, label: "支持分阶段交付", sub: "大需求建议打开" },
              { k: "wantQuoteFirst" as const, label: "希望先沟通再报价", sub: "我先说清楚需求，再让对方给方案" },
              { k: "lowThreshold" as const, label: "低门槛体验", sub: "简单小额需求，不要求服务方缴纳保证金，降低接单门槛" },
            ].map(it => (
              <label key={it.k} className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <div className="flex-1 min-w-0">
                  <div className="text-sm">{it.label}</div>
                  <div className="text-[11px] text-muted-foreground leading-tight">{it.sub}</div>
                </div>
                <input type="checkbox" checked={form[it.k]} onChange={e => set(it.k, e.target.checked)}
                  className="w-5 h-5 rounded accent-[#1677FF] shrink-0" />
              </label>
            ))}

            {/* V8.1-D1: 履约说明要求（原"订单级履约保障"，改名强调无资金约束）*/}
            <div className="pt-1 border-t">
              <div className="text-sm font-medium mb-1.5">履约说明要求</div>
              <div className="text-[11px] text-muted-foreground mb-2.5 leading-snug">
                这是对服务方方案说明的文字要求，<span className="font-medium text-foreground">不涉及资金保证</span>。若需要服务方缴纳履约保证金，请使用下方「服务方履约保证金」设置。
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { v: "none", l: "不特别要求", sub: "按平台默认订单规则" },
                  { v: "suggested", l: "建议说明履约方式", sub: "建议在方案中说明交付方式、时间安排和修改次数" },
                  { v: "required", l: "必须说明履约方式", sub: "方案中必须写明交付方式、时间安排和验收方式" },
                ] as { v: FormState["fulfillmentRequirement"]; l: string; sub: string }[]).map(o => (
                  <button key={o.v} type="button"
                    onClick={() => set("fulfillmentRequirement", o.v)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${form.fulfillmentRequirement === o.v ? "border-[#1677FF] bg-[#F0F7FF]" : "border-border bg-white hover:border-[#1677FF]/40"}`}>
                    <div className={`text-xs font-semibold leading-snug ${form.fulfillmentRequirement === o.v ? "text-[#1677FF]" : "text-[#1F1F1F]"}`}>{o.l}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{o.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* V8.1-D1: 服务方履约保证金（needDeposit / depositAmount）*/}
            <div className="pt-1 border-t">
              <div className="text-sm font-medium mb-1.5">服务方履约保证金</div>
              <div className="text-[11px] text-muted-foreground mb-2.5 leading-snug">
                由你决定是否要求服务方在被选中后缴纳履约保证金。保证金不等于订单款，后续将按平台规则单独处理。
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                {([
                  { v: false, l: "不要求保证金", sub: "按平台默认规则" },
                  { v: true,  l: "要求缴纳保证金", sub: "服务方被选中后需缴纳" },
                ] as { v: boolean; l: string; sub: string }[]).map(o => (
                  <button key={String(o.v)} type="button"
                    onClick={() => { set("needDeposit", o.v); if (!o.v) { set("depositPreset", "none"); set("depositCustom", ""); } }}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${form.needDeposit === o.v ? "border-[#FF7A00] bg-orange-50" : "border-border bg-white hover:border-[#FF7A00]/40"}`}>
                    <div className={`text-xs font-semibold leading-snug ${form.needDeposit === o.v ? "text-[#FF7A00]" : "text-[#1F1F1F]"}`}>{o.l}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{o.sub}</div>
                  </button>
                ))}
              </div>
              {form.needDeposit && (
                <div className="mt-2 space-y-2">
                  <div className="text-xs font-medium text-foreground mb-1">选择保证金金额</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([
                      { v: "1000",  l: "¥10" },
                      { v: "5000",  l: "¥50" },
                      { v: "10000", l: "¥100" },
                      { v: "custom", l: "自定义" },
                    ] as { v: FormState["depositPreset"]; l: string }[]).map(o => (
                      <button key={o.v} type="button"
                        onClick={() => set("depositPreset", o.v)}
                        className={`p-2 rounded-lg border text-xs font-semibold transition-colors text-center ${form.depositPreset === o.v ? "border-[#FF7A00] bg-orange-50 text-[#FF7A00]" : "border-border bg-white hover:border-[#FF7A00]/40"}`}>
                        {o.l}
                      </button>
                    ))}
                  </div>
                  {form.depositPreset === "custom" && (
                    <div>
                      <input
                        type="number"
                        min={10}
                        placeholder="输入金额（元），最小 ¥10"
                        value={form.depositCustom}
                        onChange={e => set("depositCustom", e.target.value)}
                        className="w-full h-9 rounded-lg border border-border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF7A00]/30"
                      />
                      {form.depositCustom && (() => {
                        const v = parseFloat(form.depositCustom);
                        const budgetCapYuan = form.budgetType === "fixed" ? parseFloat(form.budgetFixed) : form.budgetType === "range" ? parseFloat(form.budgetMax) : null;
                        if (isNaN(v) || v < 10) return <div className="text-[11px] text-[#FF4D4F] mt-1">最小 ¥10</div>;
                        if (budgetCapYuan && v > budgetCapYuan) return <div className="text-[11px] text-[#FF4D4F] mt-1">不能超过预算上限 ¥{budgetCapYuan}</div>;
                        if (!budgetCapYuan && v > 1000) return <div className="text-[11px] text-[#FF4D4F] mt-1">无预算上限时最大 ¥1000</div>;
                        return null;
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </details>

        {/* 站内沟通提醒（轻条） */}
        <div className="px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
          只在平台内私信沟通，<span className="text-[#FF4D4F]">请勿脱离平台私下加微信、电话</span>，平台外交易出现问题平台无法介入。
        </div>
      </div>

      {/* 底部固定发布按钮 */}
      <div className="fixed bottom-14 md:bottom-0 left-0 right-0 bg-white border-t z-20" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center gap-2 px-4 py-3 max-w-xl mx-auto">
          <Button
            className="flex-1 h-11 text-white border-none font-bold disabled:opacity-60"
            style={{ background: "#FF7A00" }}
            disabled={mutation.isPending}
            onClick={handleSubmit}
          >
            {mutation.isPending ? "发布中..." : "发布到需求大厅"}
          </Button>
        </div>
      </div>

      {/* ── 分类抽屉 ── */}
      <BottomSheet open={sheet === "category"} title="选择需求类型" onClose={() => setSheet(null)}>
        <div className="grid grid-cols-1 gap-2">
          {CATEGORIES.map(c => {
            const active = form.category === c.value;
            return (
              <button key={c.value}
                onClick={() => { set("category", c.value); setSheet(null); }}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  active ? "border-[#1677FF] bg-[#1677FF]/5" : "border-border hover:bg-gray-50"
                }`}>
                <div className={`text-sm font-medium ${active ? "text-[#1677FF]" : ""}`}>{c.label}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{c.sub}</div>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* ── 预算抽屉 ── */}
      <BottomSheet open={sheet === "budget"} title="设置预算" onClose={() => setSheet(null)}
        footer={<Button className="w-full h-11 text-white border-none font-bold" style={{ background: "#1677FF" }} onClick={confirmBudget}>确定</Button>}>
        <div className="space-y-3">
          {[
            { v: "negotiable", l: "等待报价", s: "让创作者根据描述给出报价" },
            { v: "fixed", l: "固定预算", s: "明确知道多少" },
            { v: "range", l: "预算区间", s: "有上下限" },
          ].map(o => {
            const active = tmpBudgetType === o.v;
            return (
              <button key={o.v} type="button"
                onClick={() => setTmpBudgetType(o.v as any)}
                className={`w-full p-3 rounded-xl border text-left transition-colors ${
                  active ? "border-[#1677FF] bg-[#1677FF]/5" : "border-border"
                }`}>
                <div className={`text-sm font-medium ${active ? "text-[#1677FF]" : ""}`}>{o.l}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{o.s}</div>
              </button>
            );
          })}

          {tmpBudgetType === "fixed" && (
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">预算金额（元）</div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">¥</span>
                <Input type="number" inputMode="numeric" placeholder="例如 800"
                  value={tmpBudgetFixed} onChange={e => setTmpBudgetFixed(e.target.value)} className="pl-7 text-base" />
              </div>
            </div>
          )}
          {tmpBudgetType === "range" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-xs text-muted-foreground mb-1.5">最低（元）</div>
                <Input type="number" inputMode="numeric" placeholder="300" value={tmpBudgetMin} onChange={e => setTmpBudgetMin(e.target.value)} />
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1.5">最高（元）</div>
                <Input type="number" inputMode="numeric" placeholder="800" value={tmpBudgetMax} onChange={e => setTmpBudgetMax(e.target.value)} />
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* ── 期望完成时间抽屉 ── */}
      <BottomSheet open={sheet === "days"} title="期望完成时间" onClose={() => setSheet(null)}
        footer={<Button className="w-full h-11 text-white border-none font-bold" style={{ background: "#1677FF" }} onClick={confirmDays}>确定</Button>}>
        <div className="space-y-2">
          {DAYS_PRESETS.map(p => {
            const active = tmpDaysMode === "preset" && tmpDaysPreset === p.v;
            return (
              <button key={p.l} type="button"
                onClick={() => { setTmpDaysMode("preset"); setTmpDaysPreset(p.v); }}
                className={`w-full p-3 rounded-xl border text-left transition-colors ${
                  active ? "border-[#1677FF] bg-[#1677FF]/5" : "border-border"
                }`}>
                <div className={`text-sm ${active ? "text-[#1677FF] font-medium" : ""}`}>{p.l}</div>
              </button>
            );
          })}
          <button type="button"
            onClick={() => setTmpDaysMode("custom")}
            className={`w-full p-3 rounded-xl border text-left transition-colors ${
              tmpDaysMode === "custom" ? "border-[#1677FF] bg-[#1677FF]/5" : "border-border"
            }`}>
            <div className={`text-sm mb-2 ${tmpDaysMode === "custom" ? "text-[#1677FF] font-medium" : ""}`}>自定义天数</div>
            <div className="flex items-center gap-2">
              <Input type="number" min={1} max={365} placeholder="1–365"
                value={tmpDaysCustom}
                onChange={e => { setTmpDaysCustom(e.target.value); setTmpDaysMode("custom"); }}
                className="w-32" />
              <span className="text-xs text-muted-foreground">天</span>
            </div>
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
