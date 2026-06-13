import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { MobileHeader } from "@/components/MobileHeader";
import { Mail, FileText, ShieldAlert, Users, Briefcase } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

const CONTACT_SCENARIOS = [
  { icon: FileText, label: "订单问题", desc: "付款未到账、退款申请、交付争议" },
  { icon: ShieldAlert, label: "举报问题", desc: "提交举报后需要补充说明" },
  { icon: Users, label: "账号问题", desc: "注册异常、封号申诉、找回账号" },
  { icon: Briefcase, label: "商务合作", desc: "渠道合作、定制开发、媒体采访" },
];

export default function Contact() {
  return (
    <div className="min-h-[100dvh] bg-[#FFF9D6]/20 pb-16">
      <PageMeta
        title="联系我们"
        description="联系欧雷猫客服：订单问题、举报问题、账号问题、商务合作。通过站内反馈提交问题，3 个工作日内回复。"
        canonicalPath="/contact"
      />
      <MobileHeader title="联系我们" back="/" />
      <div className="container mx-auto px-4 py-6 max-w-md space-y-5">

        <h1 className="text-2xl font-bold text-center">联系我们</h1>

        <div className="bg-white rounded-2xl border p-5 flex flex-col items-center text-center gap-3"
          style={{ borderColor: "#EEE7C8" }}>
          <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: "#FFF9D6" }}>
            <Mail className="h-6 w-6 text-[#FF7A00]" />
          </div>
          <div>
            <div className="font-bold text-base mb-1">官方邮箱</div>
            <a href="mailto:1766058797@qq.com"
              className="text-[#1677FF] font-semibold text-lg hover:underline">
              1766058797@qq.com
            </a>
            <div className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              工作日 10:00–20:00 处理邮件，通常 1 个工作日内回复
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border p-4" style={{ borderColor: "#EEE7C8" }}>
          <h2 className="text-sm font-semibold mb-3">适合通过邮件联系的情况</h2>
          <div className="space-y-3">
            {CONTACT_SCENARIOS.map(s => (
              <div key={s.label} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: "#F0F7FF" }}>
                  <s.icon className="h-4 w-4 text-[#1677FF]" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">{s.label}</h3>
                  <p className="text-[11px] text-muted-foreground leading-tight">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border p-4 text-xs text-muted-foreground leading-relaxed"
          style={{ borderColor: "#EEE7C8" }}>
          💡 <span className="font-medium text-foreground">日常问题建议先提工单</span>，处理进度可追踪，比邮件更快。
          <div className="mt-3">
            <Link href="/support/contact">
              <Button variant="outline" className="w-full text-sm font-medium border-[#1677FF]/30 text-[#1677FF] hover:bg-blue-50">
                提交客服工单
              </Button>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
