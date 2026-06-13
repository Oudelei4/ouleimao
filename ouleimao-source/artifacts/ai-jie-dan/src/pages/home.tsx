import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatBudget } from "@/lib/money";
import { motion } from "framer-motion";
import { InkCanvas } from "@/components/InkCanvas";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";
import {
  FileText, Users, Package, Sparkles, BookOpen, Headphones, Star, MapPin, Image,
} from "lucide-react";

type Reco = {
  id: number; title: string; description: string; category: string;
  budgetType: string; budgetMin: number | null; budgetMax: number | null; budgetFixed: number | null;
  deadline: string | null; audienceTag: string | null;
  isOfficialExample: boolean; isToolRescue: boolean; isHotDirection: boolean;
  isHomeRecommended: boolean; isFeatured: boolean;
};
type HomeRecoResp = {
  toolRescue: Reco[]; hotDirections: Reco[]; homeRecommended: Reco[]; officialExamples: Reco[];
  recommendedCreators: any[]; featuredCirclePosts: any[];
};

function fmtBudget(r: Reco): string {
  return formatBudget(r);
}

// V7.8-D: 功能滑动条（去掉重复"发需求"，AI创作者下移，加作品橱窗入口）
const FEATURE_SHORTCUTS: { label: string; href: string; icon: any }[] = [
  { label: "服务包", href: "/services", icon: Package },
  { label: "作品橱窗", href: "/works", icon: Image },
  { label: "想象成片", href: "/imagination", icon: Sparkles },
  { label: "AI资源库", href: "/resources", icon: BookOpen },
  { label: "找创作者", href: "/creators", icon: Users },
  { label: "开服共创", href: "/creator-boost", icon: Star },
  { label: "客服", href: "/support/contact", icon: Headphones },
  { label: "平台规则", href: "/rules", icon: FileText },
];

// 想象成片精选 4 个
const IMAGINATION_PICKS = [
  { slug: "dream", title: "梦境成片", sub: "印象深刻的梦做成短片", tag: "情绪向" },
  { slug: "story", title: "故事成片", sub: "脑子里的故事变成画面", tag: "故事向" },
  { slug: "memory", title: "回忆 / 纪念视频", sub: "给家人朋友留念", tag: "纪念向" },
  { slug: "ai-drama", title: "AI 短剧片段", sub: "60-90s 短剧", tag: "账号向" },
];

// 本地商家入口 6 类
const LOCAL_BIZ_PICKS: { emoji: string; label: string }[] = [
  { emoji: "🍜", label: "餐饮美食" },
  { emoji: "🏪", label: "门店零售" },
  { emoji: "🏡", label: "民宿酒店" },
  { emoji: "📚", label: "教培培训" },
  { emoji: "💆", label: "美业养生" },
  { emoji: "🐾", label: "宠物萌宠" },
];

// 1 元体验区精选 4 条（原 AI 资料库，V7.8-D 更名）
// 创作者引导 3 步
const CREATOR_STEPS = [
  { step: "1", title: "发布作品", sub: "贴 3 件代表作 / 选擅长方向", href: "/works/post" },
  { step: "2", title: "上传案例", sub: "让买家看到你之前做过什么", href: "/works/post" },
  { step: "3", title: "去大厅提方案", sub: "选感兴趣的需求，写方案对话", href: "/tasks" },
];

// --- 动画变体 ---
const fadeUpStagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
};
const fadeUpItem = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: "easeOut" as const } },
};
const scrollStagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.10 } },
};
const scrollItem = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" as const } },
};

export default function Home() {
  const { data: reco } = useQuery<HomeRecoResp>({
    queryKey: ["home-recommended"],
    queryFn: async () => {
      const r = await fetch("/api/home/recommended", { credentials: "include" });
      if (!r.ok) throw new Error("加载失败");
      return r.json();
    },
    staleTime: 60_000,
  });

  const realList: Reco[] = (reco?.homeRecommended ?? []).filter(r => !r.isOfficialExample);
  const officialFallback: Reco[] = (reco?.officialExamples ?? reco?.homeRecommended ?? [])
    .filter(r => r.isOfficialExample).slice(0, 3);
  const recentList: Reco[] = (realList.length > 0 ? realList : officialFallback).slice(0, 6);

  return (
    <div className="flex flex-col gap-0 pb-16 md:pb-0">
      <PageMeta
        title="有想法，找会 AI 的人帮你做"
        description="欧雷猫 · AI供需撮合平台 — 发布需求、找会AI的创作者、安全交易。视频、自动化、工具、本地商家宣传，一站搞定。"
        canonicalPath="/"
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": "https://ouleimao.top/#website",
              "url": "https://ouleimao.top",
              "name": "欧雷猫",
              "alternateName": "欧雷猫 AI 任务平台",
              "description": "AI供需撮合平台 — 发需求、找会AI的创作者、安全交易",
              "potentialAction": {
                "@type": "SearchAction",
                "target": {
                  "@type": "EntryPoint",
                  "urlTemplate": "https://ouleimao.top/tasks?q={search_term_string}"
                },
                "query-input": "required name=search_term_string"
              }
            },
            {
              "@type": "Organization",
              "@id": "https://ouleimao.top/#organization",
              "url": "https://ouleimao.top",
              "name": "欧雷猫",
              "description": "让「有AI需求的人」和「会AI的创作者」互相找到对方的撮合平台，买家发需求，创作者投方案，平台保障交易。",
              "logo": {
                "@type": "ImageObject",
                "url": "https://ouleimao.top/brand/ouleimao-logo-192.png",
                "width": 192,
                "height": 192
              },
              "sameAs": []
            }
          ]
        })}</script>
      </Helmet>

      {/* 水墨互动画布：固定层，覆盖整页，鼠标划过落墨晕染 */}
      <InkCanvas />

      {/* ① Hero — V8.4-C: 原配色渐变背景 */}
      <section className="px-4 pt-10 pb-7 relative overflow-hidden" style={{ background: "linear-gradient(160deg,#fff5ed 0%,#f0f7ff 50%,#fff 100%)" }}>
        {/* 原轻微浮动光斑 */}
        <div className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #FF7A00 0%, transparent 70%)", animation: "float 8s ease-in-out infinite" }} />
        <div className="pointer-events-none absolute -bottom-10 -right-10 w-56 h-56 rounded-full opacity-15"
          style={{ background: "radial-gradient(circle, #1677FF 0%, transparent 70%)", animation: "float 10s ease-in-out infinite reverse" }} />

        <div className="container mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full mb-5 border"
            style={{ color: "#595959", borderColor: "#E5E7EB", background: "#F5F5F5" }}>
            创作者免费入驻 · 需求免费发
          </div>
          <div className="inline-block text-xs font-medium px-2.5 py-0.5 rounded mb-3"
            style={{ color: "#1677FF", background: "#F0F7FF", border: "1px solid #D6E8FF" }}>
            欧雷猫 · AI 任务平台
          </div>
          <h1 className="text-2xl md:text-4xl font-bold leading-snug mb-2 text-foreground">
            有想法，找会 AI 的人帮你做
          </h1>
          <h2 className="text-xl md:text-3xl font-bold leading-snug mb-4" style={{ color: "#1F1F1F" }}>
            会 AI，就来这里接单赚钱
          </h2>
          <p className="text-muted-foreground text-sm mb-5 max-w-xl mx-auto">
            视频、资料、商家宣传、小工具、自动化、账号内容，都可以先发出来聊聊
          </p>

          {/* CTA 按钮 — V8.4-A: 进入动画 stagger + 橙色按钮 pulse glow */}
          <motion.div
            className="flex flex-wrap items-center justify-center gap-2 mb-6"
            initial="hidden"
            animate="visible"
            variants={fadeUpStagger}
          >
            <motion.div variants={fadeUpItem}>
              <Link href="/publish">
                <Button className="text-white border-none px-5 btn-pulse-orange" style={{ background: "#FF7A00" }}>
                  免费发需求
                </Button>
              </Link>
            </motion.div>
            <motion.div variants={fadeUpItem}>
              <Link href="/tasks">
                <Button variant="outline" className="px-5 bg-white border-[#1F1F1F]/15 hover:bg-gray-50">
                  去需求大厅接单
                </Button>
              </Link>
            </motion.div>
          </motion.div>

          {/* ② 功能滑动条 — V8.4-A: 滚入时从左 fade-in */}
          <motion.div
            className="overflow-x-auto scrollbar-none -mx-4 px-4"
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <div className="flex items-center gap-2 whitespace-nowrap pb-1">
              {FEATURE_SHORTCUTS.map(s => (
                <Link key={s.label} href={s.href}>
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border bg-white hover:bg-blue-50 hover:border-primary/40 transition-colors text-sm font-medium text-[#1F1F1F] shrink-0"
                    style={{ borderColor: "#E5E7EB" }}>
                    <s.icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {s.label}
                  </div>
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ③ 想象成片专区 */}
      <section className="container mx-auto px-4 py-7 max-w-5xl">
        <div className="flex items-end justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold leading-tight">想象成片专区</h2>
            <p className="text-xs text-muted-foreground mt-0.5">梦境 · 故事 · 回忆 · 脑洞 · 自媒体故事，都能做成 AI 视频</p>
          </div>
          <Link href="/imagination"><span className="text-xs text-[#1F1F1F] hover:underline shrink-0">全部 ›</span></Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {IMAGINATION_PICKS.map(p => (
            <Link key={p.slug} href="/imagination">
              <div className="bg-white rounded-2xl p-3.5 border hover:border-primary/30 hover:shadow-sm cursor-pointer transition-all h-full"
                style={{ borderColor: "#E5E7EB" }}>
                <div className="inline-block text-[10px] font-medium px-1.5 py-0.5 rounded mb-1.5" style={{ background: "#F0F0F0", color: "#595959" }}>{p.tag}</div>
                <div className="font-bold text-sm leading-snug">{p.title}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{p.sub}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ④ 本地商家 AI 宣传入口 */}
      <section className="border-t container mx-auto px-4 py-7 max-w-5xl">
        <div className="flex items-end justify-between mb-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#1677FF]" />
            <div>
              <h2 className="text-lg font-bold leading-tight">本地商家 AI 宣传</h2>
              <p className="text-xs text-muted-foreground mt-0.5">餐饮 / 门店 / 民宿 / 教培 / 美业 / 宠物，低成本上抖音快手小红书</p>
            </div>
          </div>
          <Link href="/local-business"><span className="text-xs text-[#1677FF] hover:underline shrink-0">查看全部 ›</span></Link>
        </div>
        <div className="rounded-2xl border bg-[#F0F7FF]/40 p-4" style={{ borderColor: "#D6E8FF" }}>
          <div className="grid grid-cols-6 gap-2 mb-3">
            {LOCAL_BIZ_PICKS.map(b => (
              <Link key={b.label} href="/local-business">
                <div className="flex flex-col items-center gap-1 py-2 rounded-lg hover:bg-white transition-colors cursor-pointer">
                  <span className="text-xl">{b.emoji}</span>
                  <span className="text-[10px] text-muted-foreground leading-tight text-center">{b.label}</span>
                </div>
              </Link>
            ))}
          </div>
          <Link href="/local-business">
            <Button className="w-full text-white border-none font-bold" style={{ background: "#1677FF" }}>
              发布本地商家宣传需求
            </Button>
          </Link>
        </div>
      </section>

      {/* ⑥ 大家都在发布什么 — V8.4-A: 卡片滚入 stagger */}
      <section className="border-y py-7 px-4" style={{ background: "rgba(240,247,255,0.35)" }}>
        <div className="container mx-auto max-w-5xl">
          <div className="flex items-end justify-between mb-3">
            <div>
              <h2 className="text-lg font-bold leading-tight">大家都在发布什么</h2>
              <p className="text-xs text-muted-foreground mt-0.5">真实需求 · 直接对话 · 支付宝安全付款</p>
            </div>
            <Link href="/tasks"><span className="text-xs text-[#1F1F1F] hover:underline shrink-0">进入需求大厅 ›</span></Link>
          </div>
          {recentList.length === 0 ? (
            <div className="rounded-2xl border bg-white p-6 text-center text-sm text-muted-foreground">
              还没有需求，发一个让创作者来抢
              <div className="mt-3"><Link href="/publish"><Button className="text-white border-none" style={{ background: "#FF7A00" }}>免费发需求</Button></Link></div>
            </div>
          ) : (
            <motion.div
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-60px" }}
              variants={scrollStagger}
            >
              {recentList.map(r => (
                <motion.div key={r.id} variants={scrollItem}>
                  <Link href={`/tasks/${r.id}`}>
                    <div className="bg-white rounded-xl border p-4 hover:border-primary/30 hover:shadow-sm cursor-pointer transition-all">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-medium" style={{ background: "#F0F0F0", color: "#666" }}>{r.audienceTag || r.category}</span>
                        {r.isOfficialExample && <span className="text-[10px] px-1.5 py-0.5 rounded font-medium" style={{ background: "#E6F4FF", color: "#1677FF" }}>官方示例</span>}
                        <span className="text-[10px] text-muted-foreground ml-auto">招募中</span>
                      </div>
                      <div className="font-medium text-sm mb-3 line-clamp-2 leading-snug">{r.title}</div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#FF7A00] font-bold">{fmtBudget(r)}</span>
                        <span className="text-muted-foreground">{r.deadline ?? "面议"}</span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ⑦ 作品橱窗（V7.8-D: 独立区块） — V8.4-A: 三格卡片滚入 stagger */}
      <section className="border-b container mx-auto px-4 py-7 max-w-5xl">
        <div className="flex items-end justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold leading-tight">作品橱窗</h2>
            <p className="text-xs text-muted-foreground mt-0.5">浏览创作者作品 · 通过作品找到创作者 · 直接沟通下单</p>
          </div>
          <Link href="/works"><span className="text-xs text-[#1677FF] hover:underline shrink-0">查看全部 ›</span></Link>
        </div>
        <div className="rounded-2xl border bg-[#FFF5F0]/50 p-4" style={{ borderColor: "#FFE0CC" }}>
          <motion.div
            className="grid grid-cols-3 gap-3 mb-4"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={scrollStagger}
          >
            {[
              { emoji: "🎬", title: "AI 视频 / 数字人", desc: "成片效果直接看，确认风格再下单" },
              { emoji: "🖼️", title: "AI 图片 / 海报", desc: "商业图 / 产品图 / 小红书封面" },
              { emoji: "⚙️", title: "工具 / 工作流", desc: "自动化流程 / 小工具实际运行效果" },
            ].map(c => (
              <motion.div key={c.title} variants={scrollItem}>
                <Link href="/works">
                  <div className="bg-white rounded-xl p-3 border hover:border-[#FF7A00]/40 hover:shadow-sm cursor-pointer transition-all h-full text-center"
                    style={{ borderColor: "#FFE0CC" }}>
                    <div className="text-2xl mb-1">{c.emoji}</div>
                    <div className="font-bold text-xs leading-snug mb-0.5">{c.title}</div>
                    <div className="text-[10px] text-muted-foreground leading-tight">{c.desc}</div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
          <div className="flex gap-2">
            <Link href="/works" className="flex-1">
              <Button className="w-full text-white border-none font-bold" style={{ background: "#1677FF" }}>
                浏览作品
              </Button>
            </Link>
            <Link href="/works/post" className="flex-1">
              <Button variant="outline" className="w-full font-bold border-[#1677FF]/30 text-[#1677FF] hover:bg-blue-50">
                发布我的作品
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ⑦.5 欧雷猫如何保障交易 — V8.4-A: 三张卡片滚入 stagger + hover lift */}
      <section className="border-t container mx-auto px-4 py-7 max-w-5xl">
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold leading-tight">欧雷猫如何保障交易</h2>
            <p className="text-xs text-muted-foreground mt-0.5">平台交易流程说明</p>
          </div>
          <Link href="/guide"><span className="text-xs text-[#1677FF] hover:underline shrink-0">新手指南 ›</span></Link>
        </div>
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          variants={scrollStagger}
        >
          {[
            { emoji: "📋", title: "确认方案后付款",  desc: "买家选定创作者方案，通过支付宝付款后，订单正式进入制作流程。服务方按约定交付。" },
            { emoji: "✅", title: "验收后款项结算",  desc: "服务方完成交付，买家在平台确认验收后，款项结算给服务方，双方可互评。" },
            { emoji: "🛡️", title: "出现问题可申诉",  desc: "若有纠纷，可在站内提交举报申诉。平台根据聊天记录、订单信息和证据材料处理。" },
          ].map(s => (
            <motion.div
              key={s.title}
              variants={scrollItem}
              whileHover={{ y: -3, boxShadow: "0 6px 20px rgba(0,0,0,0.08)" }}
              transition={{ duration: 0.2 }}
            >
              <div className="bg-white rounded-xl border p-4 flex flex-col gap-2 h-full">
                <span className="text-2xl">{s.emoji}</span>
                <div className="font-bold text-sm">{s.title}</div>
                <div className="text-[11px] text-muted-foreground leading-relaxed flex-1">{s.desc}</div>
              </div>
            </motion.div>
          ))}
        </motion.div>
        <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-[11px] text-gray-600 leading-relaxed">
          请全程在平台内沟通，<span className="font-medium text-[#FF4D4F]">勿转移到微信 / 私下交易</span>，平台外交易无法介入保障。
        </div>
      </section>

      {/* ⑧ 创作者怎么开始接单 */}
      <section className="container mx-auto px-4 py-7 max-w-5xl">
        <div className="bg-white rounded-2xl p-4 border" style={{ borderColor: "#EEE7C8" }}>
          <div className="flex items-end justify-between mb-3">
            <div>
              <h2 className="text-base font-bold leading-tight">创作者怎么开始接单</h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">注册即可接单，无需申请入驻</p>
            </div>
            <Link href="/join"><span className="text-xs text-[#1F1F1F] hover:underline shrink-0">接单指南 ›</span></Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {CREATOR_STEPS.map(s => (
              <Link key={s.step} href={s.href}>
                <div className="rounded-xl p-3 border h-full bg-white hover:border-primary/30 cursor-pointer transition-all" style={{ borderColor: "#E5E7EB" }}>
                  <div className="text-xs text-[#1677FF] font-bold">第 {s.step} 步</div>
                  <div className="font-bold text-sm leading-snug mt-0.5">{s.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{s.sub}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ⑧.5 新手入口：买家 + 服务方流程 */}
      <section className="border-t container mx-auto px-4 py-6 max-w-5xl">
        <h2 className="text-base font-bold mb-3">不知道怎么开始？</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border p-4">
            <div className="text-sm font-bold mb-2 flex items-center gap-1.5">
              <span className="text-base">🛒</span> 我是买家，怎么下单
            </div>
            <div className="flex items-center gap-1 flex-wrap text-xs mb-3">
              <span className="font-medium text-[#1F1F1F]">发需求</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">等报价</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">选方案</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">付款</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">验收</span>
            </div>
            <Link href="/publish">
              <button className="w-full h-9 rounded-xl text-white text-xs font-bold border-none" style={{ background: "#FF7A00" }}>
                免费发需求
              </button>
            </Link>
          </div>
          <div className="bg-white rounded-2xl border p-4">
            <div className="text-sm font-bold mb-2 flex items-center gap-1.5">
              <span className="text-base">🎨</span> 我是服务方，怎么接单
            </div>
            <div className="flex items-center gap-1 flex-wrap text-xs mb-3">
              <span className="font-medium text-[#1F1F1F]">完善主页</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">发作品</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">报价接单</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">交付</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">结算</span>
            </div>
            <Link href="/guide">
              <button className="w-full h-9 rounded-xl text-xs font-bold border border-gray-200 bg-white hover:bg-gray-50 transition-colors">
                查看完整接单流程
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ⑨ 开服共创轻入口 */}
      <section className="container mx-auto px-4 pb-8 max-w-5xl">
        <div className="bg-white rounded-2xl p-4 border flex items-center gap-4" style={{ borderColor: "#D6E8FF" }}>
          <div className="flex-1 min-w-0">
            <div className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded mb-1.5"
              style={{ background: "#F0F7FF", color: "#1677FF", border: "1px solid #D6E8FF" }}>
              共创激励
            </div>
            <div className="text-sm font-bold leading-snug">开服共创计划</div>
            <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
              发抖音 / 小红书 / 快手内容，前 5 名达 5000 赞每人 <span className="text-[#FF7A00] font-bold">318 元</span>
            </div>
          </div>
          <Link href="/creator-boost">
            <Button className="text-white border-none font-bold shrink-0" style={{ background: "#1677FF" }}>
              去投稿
            </Button>
          </Link>
        </div>
      </section>

    </div>
  );
}
