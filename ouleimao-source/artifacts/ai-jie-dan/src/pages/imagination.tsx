import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MobileHeader } from "@/components/MobileHeader";
import { IMAGINATION_ITEMS } from "@/lib/imagination-catalog";

// V6.6.1: 去除 emoji / Sparkles / ArrowRight 等小图标，统一闲鱼黄轻交易风
export default function ImaginationPage() {
  const [, navigate] = useLocation();

  return (
    <>
      <MobileHeader title="想象成片专区" back="/" />
      <div className="bg-[#FFF9D6]/30 min-h-[100dvh] pb-20 md:pb-10">
        {/* Hero */}
        <section className="px-4 pt-6 pb-6 border-b" style={{ background: "linear-gradient(180deg,#FFF9D6 0%,#FFFDF4 100%)" }}>
          <div className="container mx-auto max-w-4xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full mb-3 border"
              style={{ color: "#1F1F1F", borderColor: "#F0E29D", background: "#fff" }}>
              脑子里的画面 · 找人帮你做出来
            </div>
            <h1 className="text-xl md:text-3xl font-bold leading-snug mb-2 text-foreground">
              你的梦、故事、回忆，都能做成片
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              下面 10 个方向都是真实有人在找的需求。挑一个最像你想做的，一键发需求，平台会推荐能接的创作者。
            </p>
          </div>
        </section>

        {/* 10 cards */}
        <section className="container mx-auto px-4 py-6 max-w-5xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {IMAGINATION_ITEMS.map(it => (
              <Card key={it.slug} className="hover:shadow-md transition-all border" style={{ borderColor: "#EEE7C8" }}>
                <CardContent className="p-4">
                  <div className="mb-3">
                    <div className="font-bold text-base mb-0.5">{it.title}</div>
                    <div className="text-[11px] text-muted-foreground">{it.who}</div>
                  </div>
                  <div className="space-y-1.5 text-xs leading-relaxed">
                    <div><span className="text-muted-foreground">为什么值得付费：</span><span className="text-foreground">{it.whyPay}</span></div>
                    <div><span className="text-muted-foreground">交付物：</span><span className="text-foreground">{it.deliverables}</span></div>
                    <div><span className="text-muted-foreground">参考时长：</span><span className="text-foreground">{it.duration}</span></div>
                    <div><span className="text-muted-foreground">你需要准备：</span><span className="text-foreground">{it.prep}</span></div>
                  </div>
                  <Button
                    className="w-full mt-3 text-white border-none font-bold"
                    style={{ background: "#FF7A00" }}
                    onClick={() => navigate(`/publish?tpl=${it.publishTpl}`)}>
                    一键发这个需求
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 p-4 rounded-2xl bg-white border text-xs text-muted-foreground leading-relaxed" style={{ borderColor: "#EEE7C8" }}>
            <div className="font-bold text-foreground mb-1">提醒：</div>
            想象成片创作者均来自平台入驻的 AI 创作者，平台不自营、不代制作。所有沟通、报价、确认请留在站内，由平台人工协助跟进。请勿脱离平台私下交易。
          </div>
        </section>
      </div>
    </>
  );
}
