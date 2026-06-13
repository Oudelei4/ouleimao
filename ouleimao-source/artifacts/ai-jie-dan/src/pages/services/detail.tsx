import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MobileHeader } from "@/components/MobileHeader";
import { findOfficialService } from "@/lib/services-catalog";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";
import { quoteText, quoteModeLabel } from "@/lib/quote";
import { Sparkles, ChevronLeft, AlertCircle, BookOpen, Copy } from "lucide-react";
import { ContactButton } from "@/components/ContactButton";
import { MediaGallery, type MediaItem } from "@/components/MediaGallery";
import { FollowButton } from "@/components/FollowButton";
import { ReportDialog } from "@/components/ReportDialog";
import { OwnerActions } from "@/components/OwnerActions";
import { useAuth } from "@/lib/auth";

type DbService = {
  id: number; ownerId: number; ownerNickname: string; ownerAvatar: string | null;
  title: string; category: string; summary: string;
  priceMin: number | null; priceMax: number | null; period: string;
  quoteMode: string | null; startingPrice: number | null; fixedPrice: number | null; quoteNote: string | null;
  deliverables: string; needBuyerProvide: string; revisionCount: number; supportPhased: boolean;
  notIncluded?: string | null;
  commercialAllowed?: boolean | null;
  afterSaleNote?: string | null;
  isOfficialExample: boolean; isHomeRecommended: boolean; isHidden?: boolean;
  skills: string[]; workLinks: string[]; publishTpl: string | null;
  media?: MediaItem[];
};

export default function ServiceDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { user } = useAuth();

  const dbId = id?.startsWith("db-") ? parseInt(id.slice(3), 10) : null;
  const official = !dbId ? findOfficialService(id || "") : null;

  const { data: dbService, isLoading } = useQuery<DbService | null>({
    queryKey: [`/api/services/${dbId}`],
    queryFn: async () => {
      if (!dbId) return null;
      const r = await fetch(`/api/services/${dbId}`);
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!dbId,
  });

  if (dbId && isLoading) return (
    <>
      <MobileHeader title="服务包详情" back="/services" />
      <div className="container mx-auto py-12 text-center text-sm text-muted-foreground">加载中...</div>
    </>
  );

  // ===== 官方教学示例渲染（不展示价格，不显示联系 TA，独立按钮组） =====
  if (official) {
    const copyTpl = async () => {
      const tpl = `【参考官方教学示例：${official.title}】\n\n交付物：${official.deliverables}\n需要先准备好：${official.needBuyerProvide}\n参考周期：${official.period}\n\n请创作者按上述方向报价 / 给方案。`;
      try { await navigator.clipboard.writeText(tpl); toast({ title: "已复制", description: "粘贴到「发布需求」描述里即可" }); }
      catch { toast({ title: "复制失败，请手动选择文字复制", variant: "destructive" }); }
    };
    return (
      <div className="bg-[#F0F7FF]/40 min-h-[100dvh] pb-32">
        <PageMeta
          title={`${official.title} — 官方教学示例`}
          description={official.summary?.slice(0, 150) ?? "欧雷猫官方教学示例服务包"}
          canonicalPath={`/services/${official.slug ?? id}`}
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
                  { "@type": "ListItem", "position": 3, "name": official.title, "item": `https://ouleimao.top/services/${official.slug ?? id}` }
                ]
              },
              {
                "@type": "Service",
                "@id": `https://ouleimao.top/services/${official.slug ?? id}`,
                "url": `https://ouleimao.top/services/${official.slug ?? id}`,
                "name": official.title,
                "description": official.summary ?? "",
                "serviceType": official.tag ?? "",
                "provider": {
                  "@type": "Organization",
                  "@id": "https://ouleimao.top/#organization",
                  "name": "欧雷猫"
                },
                "isPartOf": { "@id": "https://ouleimao.top/#website" }
              }
            ]
          })}</script>
        </Helmet>
        <MobileHeader title={official.title} subtitle="官方教学示例 · 不展示价格" back="/services" />
        <div className="container mx-auto px-4 py-5 max-w-3xl">
          <Link href="/services" className="hidden md:inline-flex items-center gap-1 text-xs text-muted-foreground mb-3 hover:text-foreground">
            <ChevronLeft className="h-3 w-3" />全部服务包
          </Link>

          <div className="bg-white border border-[#BAD8FF] border-dashed rounded-2xl p-5 mb-3">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>
                <BookOpen className="h-3 w-3 mr-1 inline" />官方教学示例
              </Badge>
              <Badge variant="outline" className="text-[10px]">{official.tag}</Badge>
            </div>
            <h1 className="text-xl font-bold leading-snug mb-2">{official.title}</h1>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">{official.summary}</p>
            <div className="text-xs text-muted-foreground">
              参考周期 {official.period} · 修改 2 次{official.supportPhased && " · 分阶段"}
            </div>
            <div className="mt-3 p-2.5 rounded-lg bg-blue-50 text-[11px] text-[#1677FF] border border-blue-100 leading-relaxed">
              这是平台编写的发布教学示例，不是真实在售服务，因此不展示价格，也不能联系作者。
              你可以参考它的结构去发布自己的服务包，或按这个思路去发需求。
            </div>
          </div>

          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">交付物结构示例</div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{official.deliverables}</p>
          </div>
          {official.needBuyerProvide && (
            <div className="bg-white rounded-2xl border p-5 mb-3">
              <div className="text-sm font-bold mb-2">买家通常需要准备</div>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{official.needBuyerProvide}</p>
            </div>
          )}
          {official.skills.length > 0 && (
            <div className="bg-white rounded-2xl border p-5 mb-3">
              <div className="text-sm font-bold mb-2 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />涉及的能力 / 工具
              </div>
              <div className="flex flex-wrap gap-1.5">
                {official.skills.map((s) => (
                  <span key={s} className="text-[11px] px-2 py-1 rounded-full bg-blue-50 border border-blue-100">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 官方示例独立 CTA：查看示例 / 复制思路 / 去发布 — 不显示联系 TA */}
        <div className="fixed bottom-14 md:bottom-0 left-0 right-0 bg-white border-t z-20" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <div className="flex items-center gap-2 px-4 py-3 max-w-3xl mx-auto">
            <Button variant="outline" className="h-11 gap-1" onClick={copyTpl}>
              <Copy className="h-3.5 w-3.5" />复制发布思路
            </Button>
            <Link href={`/publish?service=${official.slug}`} className="flex-1">
              <Button className="w-full h-11 text-white border-none font-bold bg-[#1677FF] hover:bg-[#1677FF]/90">
                去发布我的需求
              </Button>
            </Link>
            <Link href="/my/services" className="hidden md:inline-flex">
              <Button variant="outline" className="h-11">我也想上架</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ===== 真实创作者服务包渲染（按 quoteMode 显示价格 + 联系 TA） =====
  if (!dbService) return (
    <>
      <PageMeta noindex title="服务包不存在" canonicalPath="/services" />
      <MobileHeader title="服务包详情" back="/services" />
      <div className="container mx-auto py-16 text-center">
        <div className="text-sm text-muted-foreground mb-4">服务包不存在或未通过审核</div>
        <Link href="/services"><Button variant="outline">返回列表</Button></Link>
      </div>
    </>
  );

  // 兜底：后端旧数据可能 isOfficialExample=true 落到 dbService 路径，按官方示例处理
  const isOfficial = !!dbService.isOfficialExample;
  const priceText = quoteText(dbService.quoteMode, dbService.startingPrice, dbService.fixedPrice);
  const modeLabel = quoteModeLabel(dbService.quoteMode);

  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh] pb-32">
      <PageMeta
        title={`${dbService.title} — ${dbService.category}服务包`}
        description={`${dbService.summary?.slice(0, 120) ?? ""}${(dbService.summary?.length ?? 0) > 120 ? "…" : ""} 创作者：${dbService.ownerNickname}，欧雷猫 AI 服务包`}
        canonicalPath={`/services/db-${dbService.id}`}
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
                { "@type": "ListItem", "position": 3, "name": dbService.title, "item": `https://ouleimao.top/services/db-${dbService.id}` }
              ]
            },
            {
              "@type": "Service",
              "@id": `https://ouleimao.top/services/db-${dbService.id}`,
              "url": `https://ouleimao.top/services/db-${dbService.id}`,
              "name": dbService.title,
              "description": dbService.summary ?? "",
              "serviceType": dbService.category,
              "provider": {
                "@type": "Person",
                "name": dbService.ownerNickname
              },
              "offers": {
                "@type": "Offer",
                "priceCurrency": "CNY",
                ...(dbService.fixedPrice != null
                  ? { "price": dbService.fixedPrice }
                  : dbService.startingPrice != null
                    ? { "price": dbService.startingPrice }
                    : {}),
                "availability": "https://schema.org/InStock"
              },
              "isPartOf": { "@id": "https://ouleimao.top/#website" }
            }
          ]
        })}</script>
      </Helmet>
      <MobileHeader title={dbService.title} subtitle={isOfficial ? "官方教学示例" : priceText} back="/services" />
      <div className="container mx-auto px-4 py-5 max-w-3xl">
        <Link href="/services" className="hidden md:inline-flex items-center gap-1 text-xs text-muted-foreground mb-3 hover:text-foreground">
          <ChevronLeft className="h-3 w-3" />全部服务包
        </Link>

        {!isOfficial && user?.id === dbService.ownerId && (
          <OwnerActions
            kind="services"
            id={dbService.id}
            isHidden={dbService.isHidden}
            editHref={`/services/${dbService.id}/edit`}
            backHref="/services"
            invalidateKeys={[`/api/services/${dbService.id}`, "/api/services/mine/all"]}
          />
        )}

        <div className="bg-white rounded-2xl border p-5 mb-3">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <Badge className="badge-info text-[10px]">{dbService.category}</Badge>
            {isOfficial && <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>官方教学示例</Badge>}
            <span className="text-[11px] text-muted-foreground ml-auto">创作者 · {dbService.ownerNickname}</span>
            {!isOfficial && dbService.ownerId && (
              <FollowButton targetUserId={dbService.ownerId} size="sm" />
            )}
            {!isOfficial && (
              <ReportDialog targetType="service" targetId={dbService.id} buttonLabel="举报服务包" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
            )}
            {!isOfficial && dbService.ownerId && (
              <ReportDialog targetType="user" targetId={dbService.ownerId} buttonLabel="举报发布者" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
            )}
          </div>
          <h1 className="text-xl font-bold leading-snug mb-2">{dbService.title}</h1>
          <p className="text-sm text-muted-foreground leading-relaxed mb-3">{dbService.summary}</p>
          {!isOfficial && (
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <span className="font-bold text-[#FF7A00] text-base">{priceText}</span>
              <Badge variant="outline" className="text-[10px]">{modeLabel}</Badge>
              <span className="text-muted-foreground">· 周期 {dbService.period || "—"}</span>
              <span className="text-muted-foreground">· 修改 {dbService.revisionCount} 次</span>
              {dbService.supportPhased && <Badge className="badge-info text-[10px]">分阶段</Badge>}
            </div>
          )}
          {!isOfficial && dbService.quoteNote && (
            <p className="text-[11px] text-muted-foreground mt-2 p-2 bg-amber-50 rounded">{dbService.quoteNote}</p>
          )}
          {!isOfficial && (
            <p className="text-[11px] text-muted-foreground mt-2">报价方式由创作者自填，最终价以站内沟通确认为准</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border p-5 mb-3">
          <div className="text-sm font-bold mb-2">你会拿到什么</div>
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{dbService.deliverables}</p>
        </div>

        {dbService.needBuyerProvide && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">你需要先准备好</div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{dbService.needBuyerProvide}</p>
          </div>
        )}

        {dbService.skills.length > 0 && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />涉及的能力 / 工具
            </div>
            <div className="flex flex-wrap gap-1.5">
              {dbService.skills.map(s => (
                <span key={s} className="text-[11px] px-2 py-1 rounded-full bg-gray-100 border">{s}</span>
              ))}
            </div>
          </div>
        )}

        {dbService.media && dbService.media.length > 0 && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <MediaGallery items={dbService.media} label="服务包参考素材" />
          </div>
        )}

        {dbService.workLinks.length > 0 && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">参考作品</div>
            <ul className="space-y-1 text-xs">
              {dbService.workLinks.map((u, i) => (
                <li key={i}><a href={u} target="_blank" rel="noreferrer" className="text-[#1677FF] hover:underline break-all">{u}</a></li>
              ))}
            </ul>
          </div>
        )}

        {dbService.notIncluded && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">不包含的内容</div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{dbService.notIncluded}</p>
          </div>
        )}

        {dbService.commercialAllowed !== null && dbService.commercialAllowed !== undefined && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">是否支持商用</div>
            <p className="text-sm text-muted-foreground">
              {dbService.commercialAllowed
                ? "✅ 支持商用（含商业授权）"
                : "❌ 不含商用授权，如需商用请联系创作者另行约定"}
            </p>
          </div>
        )}

        {dbService.afterSaleNote && (
          <div className="bg-white rounded-2xl border p-5 mb-3">
            <div className="text-sm font-bold mb-2">售后说明</div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{dbService.afterSaleNote}</p>
          </div>
        )}

        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-xs text-[#1F1F1F] leading-relaxed flex items-start gap-2">
          <AlertCircle className="h-3.5 w-3.5 text-[#1677FF] mt-0.5 shrink-0" />
          <div>
            「按这个发需求」会帮你预填模板。所有沟通、确认请留痕在站内，
            实际成交价以双方在站内确认的方案为准；
            <span className="text-[#FF4D4F] font-medium">平台禁止伪造数据 / 私下加微信 / 线下交易</span>。
          </div>
        </div>
      </div>

      <div className="fixed bottom-14 md:bottom-0 left-0 right-0 bg-white border-t z-20" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center gap-2 px-4 py-3 max-w-3xl mx-auto">
          <Link href={dbService.publishTpl ? `/publish?tpl=${dbService.publishTpl}` : "/publish"} className="flex-1">
            <Button className="w-full h-11 text-white border-none font-bold bg-[#1677FF] hover:bg-[#1677FF]/90">
              按这个发需求
            </Button>
          </Link>
          {!isOfficial && dbService.ownerId && (
            <ContactButton
              targetUserId={dbService.ownerId}
              isOfficialExample={false}
              variant="outline"
              label="联系 TA"
              className="h-11"
            />
          )}
          <Link href="/services" className="hidden md:inline-flex">
            <Button variant="outline" className="h-11">看更多</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
