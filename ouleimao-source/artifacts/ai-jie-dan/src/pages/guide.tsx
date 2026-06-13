import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, Users, Package, Star, ChevronRight, CheckCircle2, Sparkles, Wrench } from "lucide-react";
import { Link } from "wouter";
import { PageMeta } from "@/components/PageMeta";

const ROLE_GUIDES = [
  {
    icon: Users, color: "bg-primary/10 text-primary",
    title: "我是需求方（买家）",
    sub: "想找会 AI 的人帮我做事",
    steps: [
      { title: "1. 发布需求", desc: "在「发布」按钮选「发 AI 需求」，写清楚要做什么、用途、预算、截止时间" },
      { title: "2. 看方案", desc: "在「我的 → 我发布的需求」查看接单者投递的方案，关注作品集、报价、交付周期" },
      { title: "3. 选定方案", desc: "选定后系统会生成订单意向并开通和接单者的私信，双方继续沟通细节" },
      { title: "4. 验收 & 评价", desc: "接单者交付后及时验收，验收通过资金自动结算给创作者并互评" },
    ],
    cta: { label: "去发布需求", href: "/publish" },
  },
  {
    icon: Package, color: "bg-[#FF7A00]/10 text-[#FF7A00]",
    title: "我是创作者（接单者）",
    sub: "会 AI 工具，想接单赚钱",
    steps: [
      { title: "1. 完善资料", desc: "上传头像、填擅长方向、上传作品橱窗，让需求方一眼看到你的实力" },
      { title: "2. 找到合适的需求", desc: "在「需求大厅」按品类、AI视频专区、首页推荐找到匹配你的需求" },
      { title: "3. 投递方案", desc: "认真写报价、交付周期、修改次数、需要买家提供的素材，避免群发模板" },
      { title: "4. 沟通与交付", desc: "被选中后开通私信，按约定交付源文件到平台，等待验收" },
    ],
    cta: { label: "去需求大厅看任务", href: "/tasks" },
  },
  {
    icon: Wrench, color: "bg-[#52C41A]/10 text-[#52C41A]",
    title: "我有 AI 工具问题想求助",
    sub: "OpenClaw / Dify / ComfyUI 装不上 / 用不顺",
    steps: [
      { title: "1. 用模板发布", desc: "在「发布」选「AI工具救援」模板，写出报错截图、操作系统、目的" },
      { title: "2. 等专家接单", desc: "平台会优先把这类需求推给「自动化/AI工具排错」标签的创作者" },
      { title: "3. 远程协助", desc: "通过私信约定时间，由对方远程或录屏教学（请在平台沟通，便于争议留证）" },
      { title: "4. 解决后评价", desc: "解决后给对方一个好评，沉淀对你/对工具有帮助的经验贴到圈子" },
    ],
    cta: { label: "找人帮我装工具", href: "/publish?tpl=tool-install" },
  },
  {
    icon: Sparkles, color: "bg-purple-500/10 text-purple-500",
    title: "我想分享 / 学习 AI 玩法",
    sub: "不一定要交易，先来圈子认识同好",
    steps: [
      { title: "1. 逛讨论圈", desc: "在「讨论圈」看大家都在做什么 AI 项目，点赞、评论、收藏感兴趣的" },
      { title: "2. 发自己的内容", desc: "用「发圈子帖子」分享你的 AI 作品、踩坑记录、好用的提示词" },
      { title: "3. 关注创作者", desc: "在「创作者」目录关注感兴趣的人，看他们的作品橱窗和服务包" },
      { title: "4. 慢慢变现", desc: "积累粉丝/作品后，发布作品 + 服务包，需求方会主动联系你" },
    ],
    cta: { label: "去 AI 圈子", href: "/circle" },
  },
];

const SAFETY_FEATURES = [
  { icon: Shield, title: "全程平台沟通", desc: "私信内置风控，禁止外泄微信电话" },
  { icon: CheckCircle2, title: "确认方案后支付", desc: "支付宝付款，验收完成后按约定结算给服务方" },
  { icon: Star, title: "信用 & 评价体系", desc: "好评 / 差评影响排序，刷评封号" },
  { icon: Users, title: "人工仲裁", desc: "争议进入冷静期 + 仲裁员介入" },
];

export default function Guide() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl pb-24 md:pb-10">
      <PageMeta
        title="新手指南 — 如何发需求和接单"
        description="欧雷猫使用指南：买家如何发布 AI 需求、选定方案、付款验收；创作者如何接单投递方案、交付、完成结算。平台保障安全交易。"
        canonicalPath="/guide"
      />
      <div className="text-center mb-10">
        <Badge className="badge-info mb-3">新手指南</Badge>
        <h1 className="text-3xl font-bold mb-3">怎么用 欧雷猫？</h1>
        <p className="text-muted-foreground text-sm">不管你是想找人做事、想接单赚钱、想求助 AI 问题，还是单纯想看看 AI 玩法，这里都有适合你的入口</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-12">
        {ROLE_GUIDES.map(g => (
          <Card key={g.title}>
            <CardContent className="p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${g.color}`}>
                  <g.icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold leading-tight">{g.title}</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">{g.sub}</p>
                </div>
              </div>
              <div className="space-y-3 mb-4">
                {g.steps.map((s, i) => (
                  <div key={i} className="flex gap-2.5">
                    <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{i + 1}</div>
                    <div>
                      <div className="font-medium text-sm">{s.title}</div>
                      <div className="text-xs text-muted-foreground leading-relaxed">{s.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
              <Link href={g.cta.href}>
                <button className="w-full text-sm font-semibold py-2.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/15 transition-colors">
                  {g.cta.label} <ChevronRight className="inline h-3.5 w-3.5" />
                </button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="text-xl font-bold text-center mb-6">平台基础保障</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
        {SAFETY_FEATURES.map(f => (
          <Card key={f.title}>
            <CardContent className="p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <div className="font-medium text-sm mb-1">{f.title}</div>
              <div className="text-xs text-muted-foreground leading-relaxed">{f.desc}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="text-center text-xs text-muted-foreground">
        进一步：<Link href="/rules" className="text-primary">平台规则</Link> · <Link href="/support" className="text-primary">常见问题</Link> · <Link href="/contact" className="text-primary">联系我们</Link>
      </div>
    </div>
  );
}
