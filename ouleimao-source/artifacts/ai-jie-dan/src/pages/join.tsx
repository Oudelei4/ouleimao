import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MobileHeader } from "@/components/MobileHeader";
import { CheckCircle2, MessageSquare, Star, Wallet, Zap } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

const STEPS = [
  {
    step: "1",
    icon: Star,
    title: "完善创作者主页",
    desc: "设置接单状态、填写擅长方向（AI视频/图片/写作/工具等）、上传代表作品。买家在选人时会优先看主页完整度。",
    href: "/cards/post",
    cta: "编辑主页",
  },
  {
    step: "2",
    icon: Zap,
    title: "上传作品展示",
    desc: "在「作品橱窗」展示你做过的 AI 项目，让买家直观感受你的水平。真实案例比文字介绍更有说服力。",
    href: "/works/post",
    cta: "上传作品",
  },
  {
    step: "3",
    icon: MessageSquare,
    title: "去需求大厅接单",
    desc: "在需求大厅浏览买家发布的 AI 任务，选择匹配自己能力的需求，提交方案（含报价、周期、交付物说明）。",
    href: "/tasks",
    cta: "去大厅接单",
  },
  {
    step: "4",
    icon: Wallet,
    title: "绑定收款账户",
    desc: "在「我的收款账户」绑定支付宝账号，提交方案前必须完成绑定。平台核验通过后，订单完成后款项可申请结算。",
    href: "/my/payout-account",
    cta: "绑定收款",
  },
];

const FAQ = [
  { q: "接单需要申请审核吗？", a: "不需要。欧雷猫不设入驻申请，任何注册用户都可以直接去需求大厅投递方案、接单。" },
  { q: "接单前需要准备什么？", a: "建议先完善创作者主页和作品橱窗，让买家了解你。提交方案前必须绑定一个通过核验的收款账户。" },
  { q: "平台会收取服务费吗？", a: "平台会从每笔成功结算中收取一定比例的平台服务费，具体比例以系统公示为准。" },
  { q: "买家不选我的方案怎么办？", a: "可以继续投递其他需求。方案完整度越高（含详细报价、周期说明、案例）被选中概率越大。" },
  { q: "发生纠纷怎么处理？", a: "全程在平台内沟通，保留记录。出现纠纷可通过举报/申诉入口提交，平台根据聊天记录和证据处理。" },
  { q: "发布需求和接单可以用同一个账号吗？", a: "可以。欧雷猫同一账号既能发布需求，也能接单，两种身份自由切换，无需重新注册。" },
];

export default function Join() {
  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <PageMeta
        title="创作者接单指南 — 如何在欧雷猫接单"
        description="欧雷猫接单零门槛，注册即可投递方案。完善创作者主页、上传作品、绑定收款账户，开始承接 AI 视频、自动化、图文等需求。"
        canonicalPath="/join"
      />
      <MobileHeader title="接单指南" back="/" />

      <div className="container mx-auto px-4 py-6 max-w-2xl">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 bg-[#1677FF]/8 text-[#1677FF] text-xs font-medium px-3 py-1.5 rounded-full mb-3">
            <CheckCircle2 className="h-3.5 w-3.5" />
            人人都可接单，无需申请入驻
          </div>
          <h1 className="text-2xl font-bold mb-2">如何在欧雷猫接单</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            欧雷猫是一个 AI 供需撮合平台。注册即可发布需求，也可以作为创作者接单——同一个账号，两种身份自由切换。
          </p>
        </div>

        <div className="space-y-3 mb-6">
          {STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.step} className="border-0 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#1677FF]/10 flex items-center justify-center">
                      <Icon className="h-4 w-4 text-[#1677FF]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold text-[#FF7A00]">第 {s.step} 步</span>
                        <span className="font-bold text-sm">{s.title}</span>
                      </div>
                      <p className="text-[12px] text-muted-foreground leading-relaxed mb-2.5">{s.desc}</p>
                      <Link href={s.href}>
                        <Button size="sm" variant="outline" className="text-[#1677FF] border-[#1677FF]/30 h-7 text-xs px-3 hover:bg-[#1677FF]/5">
                          {s.cta} →
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border-0 shadow-sm mb-5">
          <CardContent className="p-4">
            <h2 className="font-bold text-sm mb-3">常见问题</h2>
            <div className="space-y-3">
              {FAQ.map((f, i) => (
                <div key={i} className="border-b last:border-0 pb-3 last:pb-0">
                  <div className="font-medium text-[13px] mb-1">Q：{f.q}</div>
                  <div className="text-[12px] text-muted-foreground leading-relaxed">A：{f.a}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Link href="/tasks" className="flex-1">
            <Button className="w-full bg-[#1677FF] hover:bg-[#1677FF]/90 text-white border-none">去需求大厅接单</Button>
          </Link>
          <Link href="/my/payout-account" className="flex-1">
            <Button variant="outline" className="w-full">绑定收款账户</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
