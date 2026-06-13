import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MobileHeader } from "@/components/MobileHeader";
import { OFFICIAL_SERVICES } from "@/lib/services-catalog";
import { quoteText } from "@/lib/quote";
import { Sparkles, Package, Plus, BookOpen } from "lucide-react";
import { MediaThumb } from "@/components/MediaThumb";
import { PageMeta } from "@/components/PageMeta";

type DbService = {
  media?: Array<{ id: number; mediaUrl: string; kind: string }>;
  id: number; ownerId: number; ownerNickname: string; ownerAvatar: string | null;
  title: string; category: string; summary: string;
  priceMin: number | null; priceMax: number | null; period: string;
  quoteMode: string | null; startingPrice: number | null; fixedPrice: number | null;
  isOfficialExample: boolean; isHomeRecommended: boolean;
  skills: string[]; status: string;
};

const TABS = ["全部", "工具急救", "本地商家", "学习", "自媒体", "AI 视频", "小工具", "自动化"] as const;

export default function ServicesIndex() {
  const [tab, setTab] = useState<typeof TABS[number]>("全部");
  const { data: dbServices = [] } = useQuery<DbService[]>({
    queryKey: ["/api/services"],
    queryFn: async () => { const r = await fetch("/api/services"); return r.ok ? r.json() : []; },
  });

  // 真实创作者服务包（去掉官方示例与隐藏数据，后端已过滤 isHidden）
  const realServices = useMemo(
    () => dbServices.filter((s) => !s.isOfficialExample),
    [dbServices],
  );
  const filteredReal = useMemo(() => {
    if (tab === "全部") return realServices;
    return realServices.filter(
      (s) => s.category.includes(tab) || s.title.includes(tab),
    );
  }, [tab, realServices]);

  const officials = useMemo(() => {
    if (tab === "全部") return OFFICIAL_SERVICES;
    return OFFICIAL_SERVICES.filter(
      (s) => s.tag.includes(tab) || s.category.includes(tab) || s.title.includes(tab),
    );
  }, [tab]);

  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh] pb-16 md:pb-8">
      <PageMeta
        title="服务包 — AI 创作者服务目录"
        description="浏览 AI 创作者打包好的服务：AI视频、自动化工作流、本地商家宣传、小工具开发等。创作者自报价，选定方案直接下单。"
        canonicalPath="/services"
      />
      <MobileHeader title="服务包" subtitle="创作者自报价 · 平台不替定价" back="/" />
      <div className="container mx-auto px-4 py-5 max-w-5xl">
        {/* hero */}
        <div className="bg-white rounded-2xl border p-5 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: "#1677FF" }}>
              <Package className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold mb-1">服务包：看创作者能交付什么</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                这里只展示创作者打包好的能力。<b>报价方式由创作者自己选</b>：面议 / 起步价 / 固定价 / 按阶段。
                平台不替任何创作者定价，最终成交以双方在站内沟通后确认为准。
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            <Link href="/publish"><Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">免费发需求</Button></Link>
            <Link href="/my/services"><Button size="sm" variant="outline" className="gap-1"><Plus className="h-3 w-3" /> 我也想上架服务包</Button></Link>
          </div>
        </div>

        {/* tabs */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                tab === t ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white text-[#1F1F1F] border-gray-200"
              }`}>{t}</button>
          ))}
        </div>

        {/* 真实创作者服务包 */}
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold">真实创作者服务包</h2>
          <span className="text-[11px] text-muted-foreground">共 {filteredReal.length} 个</span>
        </div>
        {filteredReal.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed p-8 text-center mb-6">
            <div className="text-sm font-medium mb-1">暂无真实创作者服务包</div>
            <p className="text-xs text-muted-foreground mb-4">成为首批创作者，发布你的服务包，让买家能直接找到你。</p>
            <Link href="/my/services">
              <Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">发布我的服务包</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
            {filteredReal.map((s) => (
              <Link key={s.id} href={`/services/db-${s.id}`}>
                <div className="bg-white rounded-2xl border p-4 hover:border-[#1677FF] hover:shadow-sm transition-all cursor-pointer h-full">
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <Badge className="badge-info text-[10px]">{s.category}</Badge>
                    <span className="ml-auto text-xs font-bold text-[#FF7A00]">
                      {quoteText(s.quoteMode, s.startingPrice, s.fixedPrice)}
                    </span>
                  </div>
                  <div className="font-bold text-sm mb-1 leading-snug">{s.title}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-2">{s.summary}</div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1"><Sparkles className="h-3 w-3 text-[#FF7A00]" />周期 {s.period || "—"}</span>
                    <span>by {s.ownerNickname}</span>
                  </div>
                  {s.media && s.media.length > 0 && <MediaThumb items={s.media} />}
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* 官方教学示例 — 视觉硬分离 */}
        {officials.length > 0 && (
          <>
            <div className="flex items-center justify-between mb-2 mt-2">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-[#1677FF]" />
                官方教学示例
                <span className="text-[11px] text-muted-foreground font-normal">（不显示价格、不可联系，仅供学习参考）</span>
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {officials.map((s) => (
                <div key={s.slug} className="bg-[#F0F7FF] rounded-2xl border border-[#BAD8FF] border-dashed p-4 h-full">
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>官方教学示例</Badge>
                    <Badge variant="outline" className="text-[10px]">{s.tag}</Badge>
                  </div>
                  <div className="font-bold text-sm mb-1 leading-snug">{s.title}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-2">{s.summary}</div>
                  <div className="text-[11px] text-muted-foreground mb-3">
                    周期参考 {s.period} · 不展示价格
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Link href={`/services/${s.slug}`}>
                      <Button size="sm" variant="outline" className="h-7 text-[11px]">查看示例</Button>
                    </Link>
                    <Link href={`/publish?service=${s.slug}`}>
                      <Button size="sm" className="h-7 text-[11px] bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">去发布我的服务包</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-6 p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-[#1F1F1F] leading-relaxed">
          服务包仅展示创作者能交付什么；平台不替创作者定价，也不展示官方示例的价格。
          <span className="text-[#FF4D4F] font-medium"> 平台禁止伪造数据 / 私下加微信 / 线下交易</span>。
        </div>
      </div>
    </div>
  );
}
