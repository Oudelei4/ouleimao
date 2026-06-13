import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MobileHeader } from "@/components/MobileHeader";
import { USE_CASES, OFFICIAL_SERVICES, findOfficialService } from "@/lib/services-catalog";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";

export default function UseCaseDetail() {
  const { topic } = useParams<{ topic: string }>();
  const uc = USE_CASES[topic || ""];

  if (!uc) {
    return (
      <>
        <PageMeta noindex title="专题不存在" canonicalPath="/services" />
        <MobileHeader title="痛点专题" back="/" />
        <div className="container mx-auto py-16 text-center">
          <div className="text-sm text-muted-foreground mb-4">该专题不存在</div>
          <Link href="/services"><Button variant="outline">看全部服务包</Button></Link>
        </div>
      </>
    );
  }

  const services = uc.serviceSlugs.map(findOfficialService).filter(Boolean) as typeof OFFICIAL_SERVICES;

  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh] pb-16">
      <PageMeta
        title={uc.title}
        description={uc.hero?.slice(0, 150) ?? `${uc.badge}专题 — 欧雷猫 AI 服务`}
        canonicalPath={`/use-cases/${topic}`}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              "itemListElement": [
                { "@type": "ListItem", "position": 1, "name": "首页", "item": "https://ouleimao.top" },
                { "@type": "ListItem", "position": 2, "name": "服务包", "item": "https://ouleimao.top/services" },
                { "@type": "ListItem", "position": 3, "name": uc.title, "item": `https://ouleimao.top/use-cases/${topic}` }
              ]
            },
            {
              "@type": "WebPage",
              "@id": `https://ouleimao.top/use-cases/${topic}`,
              "url": `https://ouleimao.top/use-cases/${topic}`,
              "name": uc.title,
              "description": uc.hero?.slice(0, 200) ?? uc.badge,
              "isPartOf": { "@id": "https://ouleimao.top/#website" },
              "about": {
                "@type": "Service",
                "name": uc.title,
                "serviceType": uc.badge
              }
            }
          ]
        })}</script>
      </Helmet>
      <MobileHeader title={uc.badge} subtitle={uc.title} back="/" />
      <div className="container mx-auto px-4 py-5 max-w-3xl">
        {/* hero */}
        <section className="rounded-2xl p-6 mb-4 border border-gray-200 bg-white">
          <Badge className="text-[10px] mb-2" style={{ background: "#1677FF", color: "#fff" }}>{uc.badge}</Badge>
          <h1 className="text-xl md:text-2xl font-bold leading-snug mb-2">{uc.title}</h1>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">{uc.hero}</p>
          <p className="text-xs text-muted-foreground leading-relaxed mb-4">{uc.intro}</p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/publish?tpl=${uc.publishTpl}`}>
              <Button className="text-white border-none px-5" style={{ background: "#1677FF" }}>{uc.publishLabel}</Button>
            </Link>
            <Link href="/services"><Button variant="outline">看全部服务包</Button></Link>
          </div>
        </section>

        {/* pains */}
        <section className="bg-white rounded-2xl border p-5 mb-4">
          <div className="text-sm font-bold mb-3">你是不是也有这些情况？</div>
          <ul className="space-y-2">
            {uc.pains.map((p, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 text-[#52C41A] mt-0.5 shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* recommended services */}
        <section className="mb-4">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div className="text-sm font-bold">为你匹配的服务包</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">官方教学示例 · 可一键发需求 · 价格双方沟通后确认</div>
            </div>
            <Link href="/services" className="text-xs text-muted-foreground hover:underline">更多 ›</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {services.map(s => (
              <Link key={s.slug} href={`/services/${s.slug}`}>
                <div className="bg-white rounded-2xl border p-4 hover:border-[#FFD21E] hover:shadow-sm transition-all cursor-pointer h-full">
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <Badge className="text-[10px]" style={{ background: "#F0F0F0", color: "#555" }}>{s.tag}</Badge>
                    <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>官方示例</Badge>
                    <span className="ml-auto text-xs font-bold text-[#FF7A00]">沟通后报价</span>
                  </div>
                  <div className="font-bold text-sm mb-1 leading-snug">{s.title}</div>
                  <div className="text-[11px] text-muted-foreground leading-snug line-clamp-2">{s.summary}</div>
                  <div className="flex items-center gap-1 mt-2 text-[11px] text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-[#FF7A00]" />周期 {s.period}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* footnote */}
        <div className="text-[11px] text-muted-foreground leading-relaxed bg-gray-50 border border-gray-200 rounded-xl p-3">
          所有沟通、报价、确认都在站内进行，由平台协助促成；
          <span className="text-[#FF4D4F] font-medium">禁止伪造数据 / 私下加微信 / 线下交易</span>。
          价格仅为参考，最终以双方在站内确认的方案为准。
        </div>
      </div>
    </div>
  );
}
