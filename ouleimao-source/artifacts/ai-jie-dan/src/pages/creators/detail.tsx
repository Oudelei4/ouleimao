import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/UserAvatar";
import { Shield, MessageSquare, ChevronLeft, AlertCircle, Star, Flag } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";
import { FollowButton } from "@/components/FollowButton";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";

export default function CreatorDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { data: c, isLoading } = useQuery<any>({
    queryKey: [`/api/creators/${id}`],
    queryFn: async () => { const r = await fetch(`/api/creators/${id}`); return r.json(); },
    enabled: !!id,
  });

  const { data: works = [] } = useQuery<any[]>({
    queryKey: [`/api/works-showcase`, c?.userId],
    queryFn: async () => { const r = await fetch(`/api/works-showcase?userId=${c.userId}`); return r.ok ? r.json() : []; },
    enabled: !!c?.userId,
  });

  if (isLoading) return (
    <>
      <MobileHeader title="创作者主页" back="/creators" />
      <div className="container mx-auto px-4 py-6 max-w-4xl space-y-4">
        <Skeleton className="h-32 w-full" /><Skeleton className="h-40 w-full" />
      </div>
    </>
  );
  if (!c) return (
    <>
      <PageMeta noindex title="创作者不存在" canonicalPath="/creators" />
      <MobileHeader title="创作者主页" back="/creators" />
      <div className="text-center py-20 text-muted-foreground">创作者不存在</div>
    </>
  );

  return (
    <>
    <PageMeta
      title={`${c.nickname} — AI 创作者主页`}
      description={`${c.nickname} 的欧雷猫创作者主页。擅长：${(c.skills ?? []).slice(0, 3).join("、") || "AI 服务"}。已接单 ${c.selectedCount ?? 0} 次，信用分 ${c.creditScore ?? "-"}。`}
      canonicalPath={`/creators/${id}`}
    />
    <Helmet>
      <script type="application/ld+json">{JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "首页", "item": "https://ouleimao.top" },
              { "@type": "ListItem", "position": 2, "name": "创作者", "item": "https://ouleimao.top/creators" },
              { "@type": "ListItem", "position": 3, "name": c.nickname, "item": `https://ouleimao.top/creators/${id}` }
            ]
          },
          {
            "@type": "ProfilePage",
            "@id": `https://ouleimao.top/creators/${id}`,
            "url": `https://ouleimao.top/creators/${id}`,
            "name": `${c.nickname} — AI 创作者主页`,
            "description": `${c.nickname} 的欧雷猫创作者主页。擅长：${(c.skills ?? []).slice(0, 3).join("、") || "AI 服务"}`,
            "isPartOf": { "@id": "https://ouleimao.top/#website" },
            "mainEntity": {
              "@type": "Person",
              "name": c.nickname,
              "description": c.intro ?? "",
              "knowsAbout": c.skills ?? [],
              ...(c.avatar ? { "image": c.avatar } : {})
            }
          }
        ]
      })}</script>
    </Helmet>
    <MobileHeader title={c.nickname || "创作者主页"} subtitle="创作者主页" back="/creators" />
    <div className="container mx-auto px-4 py-5 max-w-4xl pb-24 md:pb-6">
      <Link href="/creators" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-4 w-fit">
        <ChevronLeft className="h-4 w-4" />返回创作者列表
      </Link>

      {!c.userId && (
        <div className="mb-3 p-3 rounded-xl border bg-[#E6F4FF] text-xs text-[#0958D9] leading-relaxed">
          <strong>示例资料，仅供参考</strong>：该创作者档案为示例，未绑定真实账号，无法直接私信。请到「创作者」列表选择已入驻的真实创作者沟通。
        </div>
      )}

      {/* Header */}
      <Card className="mb-4">
        <CardContent className="p-5">
          <div className="flex items-start gap-4 mb-4">
            <UserAvatar src={c.avatar} size={64} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h1 className="text-lg font-bold">{c.nickname}</h1>
                <AcceptStatusBadge value={c.acceptStatus} size="md" />
                {c.teamOrIndividual === "team" && <Badge className="badge-info text-xs">团队</Badge>}
                {c.willingDeposit && <Badge className="badge-success text-xs gap-0.5"><Shield className="h-3 w-3"/>愿缴保证金</Badge>}
                {c.isHomeRecommended && <Badge className="badge-warning text-xs">平台推荐</Badge>}
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div>已完善创作者主页 · 信用分 {c.creditScore}</div>
                <div>接单 {c.selectedCount > 0 ? `${c.selectedCount} 单` : "—"} · 提交方案 {c.proposalCount} 次 · 作品 {c.workCount}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[#FF7A00] font-bold text-lg">{c.priceMin ? `¥${c.priceMin}起` : "面议"}</div>
              {c.priceMax && <div className="text-[10px] text-muted-foreground">最高 ¥{c.priceMax}</div>}
            </div>
          </div>

          {c.selfIntro && (
            <div className="mb-3 p-3 rounded-lg bg-[#FFFDF4] text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {c.selfIntro}
            </div>
          )}

          <div className="flex gap-2 items-center">
            {c.userId ? (
              <Link href={`/messages?to=${c.userId}`} className="flex-1">
                <Button className="w-full bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"><MessageSquare className="h-4 w-4"/>私信聊聊</Button>
              </Link>
            ) : (
              <Button disabled className="flex-1">私信暂不可用</Button>
            )}
            <Link href="/publish" className="flex-1">
              <Button variant="outline" className="w-full border-[#FFD21E]">邀请报价</Button>
            </Link>
            <FollowButton targetUserId={c.userId} size="default" />
            <Link href={`/report?type=user&id=${c.id}`}>
              <Button variant="ghost" size="icon" className="text-muted-foreground"><Flag className="h-4 w-4"/></Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="info">
        <TabsList className="w-full">
          <TabsTrigger value="info" className="flex-1">名片信息</TabsTrigger>
          <TabsTrigger value="works" className="flex-1">作品橱窗 ({works.length})</TabsTrigger>
          <TabsTrigger value="reviews" className="flex-1">买家评价</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="space-y-3 mt-3">
          <Card><CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">擅长方向</h3>
            <div className="flex flex-wrap gap-1.5">
              {(c.expertise || []).map((e: string) => <Badge key={e} className="badge-default text-xs">{e}</Badge>)}
              {(c.expertise || []).length === 0 && <span className="text-xs text-muted-foreground">暂未填写</span>}
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">技能标签</h3>
            <div className="flex flex-wrap gap-1.5">
              {(c.skills || []).map((s: string) => <span key={s} className="text-[11px] px-2 py-1 rounded bg-[#FFF9D6] text-[#FF7A00]">{s}</span>)}
              {(c.skills || []).length === 0 && <span className="text-xs text-muted-foreground">暂未填写</span>}
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">常用工具</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{c.aiTools || "暂未填写"}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">可接任务类型</h3>
            <div className="flex flex-wrap gap-1.5">
              {(c.taskTypes || []).map((t: string) => <Badge key={t} className="badge-default text-xs">{t}</Badge>)}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {c.supportPhased && <Badge className="badge-info text-xs">支持分阶段</Badge>}
              {c.supportVideo && <Badge className="badge-info text-xs">AI 视频</Badge>}
              {c.supportLongVideo && <Badge className="badge-info text-xs">长视频</Badge>}
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">作品链接</h3>
            <p className="text-xs text-muted-foreground whitespace-pre-wrap break-all">{c.portfolioLinks || "暂未填写"}</p>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="works" className="mt-3">
          {works.length === 0 ? (
            <Card><CardContent className="text-center py-12 text-sm text-muted-foreground">该创作者暂未上传作品</CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {works.map((w: any) => (
                <Card key={w.id}><CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Badge className="badge-default text-xs">{w.category || w.workType}</Badge>
                    {w.isOriginal && <Badge className="badge-success text-xs">原创</Badge>}
                    {w.isCommercial && <Badge className="badge-warning text-xs">可商用</Badge>}
                  </div>
                  <h4 className="font-semibold text-sm mb-1">{w.title}</h4>
                  <p className="text-xs text-muted-foreground line-clamp-3 mb-2">{w.description}</p>
                  {w.workUrl && <a href={w.workUrl} target="_blank" rel="noreferrer" className="text-xs text-[#1677FF] hover:underline break-all">查看作品 →</a>}
                </CardContent></Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reviews" className="mt-3">
          <Card><CardContent className="text-center py-12">
            <Star className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">暂无评价</p>
            <p className="text-xs text-muted-foreground mt-1">完成首单交付并被买家评价后，将在此展示</p>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      <Card className="bg-muted/30 border-dashed mt-4">
        <CardContent className="p-4">
          <div className="flex items-center gap-1.5 mb-2 text-sm font-medium">
            <AlertCircle className="h-4 w-4 text-[#FF7A00]" />平台交易提醒
          </div>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• 请通过平台私信沟通，通过平台支付宝付款</li>
            <li>• 切勿走微信、支付宝、第三方付款，平台无法提供仲裁与售后</li>
            <li>• 信用保障逻辑接入中：当前显示"愿缴保证金"代表创作者承诺愿意缴纳，正式保证金通道开通后自动接入</li>
          </ul>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
