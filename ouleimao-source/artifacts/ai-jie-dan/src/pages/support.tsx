import { useState } from "react";
import { Link } from "wouter";
import { Helmet } from "react-helmet-async";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, ChevronUp, MessageSquare, BookOpen, FileText } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

const FAQ_CATEGORIES = [
  {
    label: "新手必看",
    faqs: [
      { q: "欧雷猫是什么？", a: "一个让「有 AI 需求的人」和「会 AI 的创作者」互相找到对方的撮合平台。买家发需求，创作者投方案，平台保障交易。" },
      { q: "欧雷猫需要付费吗？", a: "发布需求、申请接单、私信沟通全部免费。付款环节通过支付宝向服务方付款，订单完成后服务方收益生成结算记录，平台按结算规则处理打款。详见 /beta。" },
      { q: "我没注册可以浏览吗？", a: "可以浏览首页、广场、圈子、创作者目录。但发布需求、申请接单、私信、点赞收藏等操作需要登录。" },
    ],
  },
  {
    label: "交易流程",
    faqs: [
      { q: "如何确认接单者？", a: "在任务详情页查看每个方案的报价、作品集和评价，选择后点击「选择此方案」，系统会生成订单意向并开通双方私信。" },
      { q: "买家可以取消订单吗？", a: "付款前可随时取消，已付款且制作中需双方协商。具体见 /rules/refund。" },
      { q: "什么是订单意向？", a: "买家选定方案后生成的中间状态。双方在意向阶段确认细节，确认无误后买家通过支付宝付款，进入正式订单流程。" },
    ],
  },
  {
    label: "私信 & 风控",
    faqs: [
      { q: "为什么我发的私信被拦截了？", a: "平台对私信内容做风险词检测。包含微信号、手机号、引导脱离平台交易的内容会被拦截。所有沟通、报价、确认请留在平台内，这样在出现问题时才有完整记录可调取。详见 /rules/private-deal。" },
      { q: "怎么开始私信？", a: "买家选定方案后会自动开通和接单者的私信。也可以通过创作者主页的私信入口发起咨询。" },
    ],
  },
  {
    label: "账号 & 结算",
    faqs: [
      { q: "服务方如何收款？", a: "欧雷猫不设账户余额功能。订单支付通过支付宝或微信支付通道完成，支付安全由支付服务商保障。订单完成后，服务方收益生成结算记录，平台按结算规则处理打款至绑定的支付宝或微信收款账户。服务方收益结算通过已核验的收款账户进行，核验通过后方可投方案/接单。" },
      { q: "如何修改头像 / 昵称？", a: "「我的」→ 点击头像即可上传；昵称在「编辑资料」修改。" },
      { q: "怎么注销账号？", a: "请通过 /feedback 提交注销申请，我们会在 3 个工作日内处理。" },
    ],
  },
  {
    label: "AI 视频 / 工具",
    faqs: [
      { q: "AI视频专区在哪？", a: "首页或「需求大厅」选「AI视频/短剧」分类即可进入，包含数字人、短剧、梦境成片等子方向。" },
      { q: "AI视频版权怎么算？", a: "AI 生成内容若用于商业，请在需求中明确版权归属。涉及真实人物的脸/声音必须有授权。详见 /rules/content。" },
      { q: "我的 AI 工具装不上怎么办？", a: "在 /publish?tpl=tool-install 用工具救援模板发布需求，会优先推给「自动化」类创作者。" },
    ],
  },
];

function FAQItem({ q, a, id }: { q: string; a: string; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b last:border-b-0 py-4 cursor-pointer" onClick={() => setOpen(!open)}>
      <button
        type="button"
        className="w-full flex items-start justify-between gap-3 text-left"
        aria-expanded={open}
        id={`faq-btn-${id}`}
        aria-controls={`faq-${id}`}
      >
        <span className="font-medium text-sm flex-1">{q}</span>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}
      </button>
      {/* Answer stays in DOM for crawlers; only hidden visually/from accessibility when closed */}
      <div
        id={`faq-${id}`}
        role="region"
        aria-labelledby={`faq-btn-${id}`}
        hidden={!open}
      >
        <p className="text-sm text-muted-foreground mt-3 leading-relaxed whitespace-pre-line">{a}</p>
      </div>
    </div>
  );
}

export default function Support() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("全部");

  const allFaqs = FAQ_CATEGORIES.flatMap(c => c.faqs.map(f => ({ ...f, category: c.label })));
  const filtered = allFaqs.filter(f =>
    (activeCategory === "全部" || f.category === activeCategory) &&
    (!search || f.q.includes(search) || f.a.includes(search))
  );

  const allFaqsForSchema = FAQ_CATEGORIES.flatMap(c => c.faqs);
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: allFaqsForSchema.map(f => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
      <PageMeta
        title="帮助中心 — 常见问题"
        description="欧雷猫帮助中心：新手入门、交易流程、创作者接单、支付退款等常见问题解答。找不到答案可提交反馈。"
        canonicalPath="/support"
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <div className="text-center mb-8">
        <Badge className="badge-info mb-3">帮助中心</Badge>
        <h1 className="text-3xl font-bold mb-3">常见问题</h1>
        <p className="text-muted-foreground text-sm">找不到答案？<Link href="/feedback" className="text-primary">提交反馈</Link>，3 个工作日内回复</p>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <Link href="/guide">
          <Card className="cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-4 text-center">
              <BookOpen className="h-5 w-5 mx-auto mb-1.5 text-primary" />
              <div className="text-xs font-medium">新手指南</div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/rules">
          <Card className="cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-4 text-center">
              <FileText className="h-5 w-5 mx-auto mb-1.5 text-[#FF7A00]" />
              <div className="text-xs font-medium">平台规则</div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/support/contact">
          <Card className="cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-4 text-center">
              <MessageSquare className="h-5 w-5 mx-auto mb-1.5 text-[#52C41A]" />
              <div className="text-xs font-medium">联系客服</div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* V7.0.2: 客服工单醒目入口 */}
      <Card className="mb-5 border-2" style={{ borderColor: "#FFD21E", background: "#FFF9D6" }}>
        <CardContent className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-foreground mb-1">找不到答案？联系官方客服</div>
            <div className="text-xs text-muted-foreground">账号 / 发布 / 投稿活动 / 上传 / 内容审核 / 举报补充等问题，工单处理</div>
          </div>
          <Link href="/support/contact">
            <Button className="text-white border-none shrink-0" style={{ background: "#FF7A00" }}>提交工单</Button>
          </Link>
        </CardContent>
      </Card>

      <div className="mb-5">
        <Link href="/my/support" className="text-xs text-muted-foreground underline">查看我的客服记录</Link>
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="搜索常见问题..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {["全部", ...FAQ_CATEGORIES.map(c => c.label)].map(cat => (
          <button key={cat} onClick={() => setActiveCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${activeCategory === cat ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground"}`}>
            {cat}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">
              没有找到相关问题，请<Link href="/feedback" className="text-primary">提交反馈</Link>
            </div>
          ) : filtered.map((faq, i) => <FAQItem key={i} id={String(i)} q={faq.q} a={faq.a} />)}
        </CardContent>
      </Card>
    </div>
  );
}
