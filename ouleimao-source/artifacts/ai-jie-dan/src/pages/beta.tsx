import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import {
  Bot, Users, FileText, Briefcase, ShieldCheck,
  ChevronRight, ArrowRight,
} from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

export default function PlatformInfo() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl pb-24 md:pb-10">
      <PageMeta
        title="关于欧雷猫 — AI 供需协作平台介绍"
        description="欧雷猫是连接 AI 需求方与服务方的协作平台。用一句话描述你的需求，平台帮你整理方向并匹配合适的 AI 创作者，安全交易、按时交付。"
        canonicalPath="/beta"
      />
      {/* 标题 */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F0F7FF] mb-4">
          <Bot className="h-7 w-7 text-[#1677FF]" />
        </div>
        <h1 className="text-2xl font-bold mb-2">关于欧雷猫</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          连接 AI 需求方与服务方的协作平台
        </p>
      </div>

      {/* 1. 欧雷猫是什么 */}
      <section className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Bot className="h-5 w-5 text-[#1677FF]" />
          <h2 className="text-base font-bold">欧雷猫是什么</h2>
        </div>
        <Card>
          <CardContent className="p-4 text-sm text-gray-700 leading-relaxed">
            欧雷猫是一个面向 AI 服务需求的协作平台。你可以用一句话描述想做的事，平台帮你整理需求方向，并匹配合适的服务方。
            <br /><br />
            无论是 AI 视频制作、文案生成、表格整理，还是自动化流程搭建，都可以在这里找到合适的合作对象。
          </CardContent>
        </Card>
      </section>

      {/* 2. 适合谁使用 */}
      <section className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Users className="h-5 w-5 text-[#FF7A00]" />
          <h2 className="text-base font-bold">适合谁使用</h2>
        </div>
        <div className="space-y-2">
          {[
            { title: "有 AI 需求的人", desc: "想做 AI 视频、文案、设计、表格工具、自动化流程，但自己不会或没时间" },
            { title: "有 AI 能力的人", desc: "有 AI 服务能力，想承接项目、展示作品、建立合作关系" },
            { title: "需要整理想法的人", desc: "有模糊想法但不知道怎么落地，需要有人帮你梳理成清晰方案" },
          ].map(item => (
            <Card key={item.title}>
              <CardContent className="p-3.5 flex items-start gap-3">
                <ChevronRight className="h-4 w-4 text-[#FF7A00] mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-sm mb-0.5">{item.title}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{item.desc}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 3. 怎么发布需求 */}
      <section className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="h-5 w-5 text-[#52C41A]" />
          <h2 className="text-base font-bold">怎么发布需求</h2>
        </div>
        <Card>
          <CardContent className="p-4">
            <ol className="space-y-3">
              {[
                "一句话描述你想做的事",
                "平台整理成标题、描述、标签和适合的服务方类型",
                "服务方看到需求后主动提交方案",
                "双方沟通确认后开始合作",
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="w-5 h-5 rounded-full bg-[#E6F4FF] text-[#1677FF] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-gray-700 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>

      {/* 4. 怎么承接服务 */}
      <section className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Briefcase className="h-5 w-5 text-[#1677FF]" />
          <h2 className="text-base font-bold">怎么承接服务</h2>
        </div>
        <Card>
          <CardContent className="p-4">
            <ol className="space-y-3">
              {[
                "完善个人资料和能力标签",
                "配置并完成收款账户核验",
                "浏览匹配的需求，选择感兴趣的任务",
                "提交方案并与需求方沟通确认交付",
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="w-5 h-5 rounded-full bg-[#F6FFED] text-[#52C41A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-gray-700 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>

      {/* 5. 平台如何帮助协作 */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-5 w-5 text-[#52C41A]" />
          <h2 className="text-base font-bold">平台如何帮助协作</h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { title: "需求和方案留痕", desc: "所有沟通和方案记录在平台内，有据可查" },
            { title: "报价卡清晰展示", desc: "服务报价、交付周期、包含内容一目了然" },
            { title: "交付过程可沟通", desc: "私信全程在站内，交付细节随时确认" },
            { title: "遇到问题可处理", desc: "遇到争议可发起处理，有记录有流程" },
          ].map(item => (
            <Card key={item.title}>
              <CardContent className="p-3">
                <div className="font-semibold text-sm mb-1">{item.title}</div>
                <div className="text-xs text-muted-foreground leading-relaxed">{item.desc}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 行动按钮 */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href="/publish"
          className="px-6 py-3 rounded-full text-white font-semibold text-center flex items-center justify-center gap-2"
          style={{ background: "#FF7A00" }}
        >
          发布需求 <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/tasks"
          className="px-6 py-3 rounded-full font-semibold text-center border flex items-center justify-center gap-2"
          style={{ color: "#1677FF", borderColor: "#D6E8FF", background: "#F0F7FF" }}
        >
          浏览需求大厅
        </Link>
      </div>

      {/* 底部链接 */}
      <div className="mt-8 pt-6 border-t flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/terms" className="hover:text-primary">用户协议</Link>
        <Link href="/privacy" className="hover:text-primary">隐私政策</Link>
        <Link href="/rules" className="hover:text-primary">平台规则</Link>
        <Link href="/feedback" className="hover:text-primary">意见反馈</Link>
      </div>
    </div>
  );
}
