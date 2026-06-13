import { Link, useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import {
  Star, Shield, CheckCircle2, Clock, ChevronLeft, Briefcase,
  BadgeCheck, CalendarDays, Package, CheckSquare, MapPin,
} from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { FollowButton } from "@/components/FollowButton";
import { ContactButton } from "@/components/ContactButton";
import { ReportDialog } from "@/components/ReportDialog";
import { useQuery as useQ2 } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";

function StatBox({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="text-center">
      <div className={`text-2xl font-bold ${color ?? "text-foreground"}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

export default function Profile() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const search = useSearch();
  const tabParam = new URLSearchParams(search).get("tab");
  const { user: me } = useAuth();

  const { data: profile, isLoading } = useQuery({
    queryKey: [`/api/users/${id}`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}`); return r.json(); },
    enabled: !!id,
  });

  const { data: works = [] } = useQuery({
    queryKey: [`/api/users/${id}/works`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}/works`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });

  const { data: reviews = [] } = useQuery({
    queryKey: [`/api/users/${id}/reviews`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}/reviews`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });

  const { data: services = [] } = useQuery({
    queryKey: [`/api/users/${id}/services`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}/services`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });

  const { data: casesData } = useQ2<{ cases: any[] }>({
    queryKey: [`/api/users/${id}/completed-cases`],
    queryFn: async () => {
      const r = await fetch(`/api/users/${id}/completed-cases`);
      if (!r.ok) return { cases: [] };
      return r.json();
    },
    enabled: !!id,
  });
  const completedCases = casesData?.cases ?? [];

  const { data: followStatus } = useQ2<{ followerCount: number; followingCount: number; isSelf: boolean }>({
    queryKey: [`/api/users/${id}/follow-status`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}/follow-status`, { credentials: "include" }); return r.json(); },
    enabled: !!id,
  });

  const { data: capData } = useQ2<any>({
    queryKey: [`/api/users/${id}/capabilities`],
    queryFn: async () => { const r = await fetch(`/api/users/${id}/capabilities`); if (!r.ok) return null; return r.json(); },
    enabled: !!id,
  });

  const isSelf = !!me && !!profile && me.id === profile.id;

  if (isLoading) return (
    <>
      <MobileHeader title="用户主页" />
      <div className="container mx-auto px-4 py-8 max-w-3xl space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </>
  );

  if (!profile) return (
    <>
      <MobileHeader title="用户主页" />
      <div className="text-center py-20 text-muted-foreground">用户不存在</div>
    </>
  );

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum: number, r: any) => sum + (r.rating ?? 0), 0) / reviews.length).toFixed(1)
    : null;

  return (
    <>
    <MobileHeader title={profile.nickname || "用户主页"} subtitle="主页" />
    <div className="container mx-auto px-4 py-6 max-w-3xl pb-24 md:pb-6">
      <Link href="/tasks" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
        <ChevronLeft className="h-4 w-4" />返回
      </Link>

      {/* Profile card */}
      <Card className="mb-4 overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-blue-50 to-indigo-100" />
        <CardContent className="px-6 pb-6 -mt-12">
          {/* 头像 + 昵称 + 操作 */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="border-4 border-background rounded-full">
                <UserAvatar src={profile.avatar} size={80} />
              </div>
              <div className="mb-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h1 className="text-xl font-bold">{profile.nickname}</h1>
                  {profile.isVerified && (
                    <span title="已实名认证">
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    </span>
                  )}
                  {profile.hasDeposit && (
                    <span title="已缴保证金">
                      <Shield className="h-5 w-5 text-[#52C41A]" />
                    </span>
                  )}
                </div>
                {/* 身份说明（文字，不作为 chip） */}
                {(() => {
                  const intentMap: Record<string, string> = {
                    "需求方": "主要发布需求",
                    "服务方": "主要承接服务",
                    "两者都是": "可发布需求，也可承接服务",
                  };
                  const desc = intentMap[profile.userRoleIntent ?? ""];
                  return desc ? (
                    <div className="text-[11px] text-muted-foreground mb-1">{desc}</div>
                  ) : null;
                })()}
                <div className="flex flex-wrap gap-1.5">
                  {(profile.aiTools ?? [])
                    .filter((t: string) => !["需求方", "服务方", "两者都是"].includes(t))
                    .map((tool: string) => (
                      <Badge key={tool} className="badge-info text-xs">{tool}</Badge>
                    ))}
                </div>
              </div>
            </div>

            {/* 操作按钮 */}
            <div className="flex flex-wrap gap-2 shrink-0 items-center">
              <FollowButton targetUserId={profile.id} isOfficial={profile.role === "official"} size="sm" />
              <ContactButton
                targetUserId={profile.id}
                ownerNickname={profile.nickname}
                variant="default"
                size="sm"
                label="私聊TA"
                sourceType="card"
              />
              {!isSelf && (
                <ReportDialog
                  targetType="user"
                  targetId={profile.id}
                  trigger={
                    <Button variant="ghost" size="sm" className="text-muted-foreground text-xs px-2">
                      举报
                    </Button>
                  }
                />
              )}
            </div>
          </div>

          {/* 接单号 */}
          {profile.handle && (
            <div className="text-[11px] text-[#1677FF] font-mono mt-2">接单号：{profile.handle}</div>
          )}

          {/* 简介 */}
          {profile.bio && (
            <p className="text-sm text-muted-foreground mt-4 leading-relaxed">{profile.bio}</p>
          )}

          {/* 收款账户核验 + 状态徽章 */}
          <div className="flex flex-wrap gap-2 mt-4">
            {profile.isPayoutVerified && (
              <Badge className="badge-success flex items-center gap-1">
                <BadgeCheck className="h-3.5 w-3.5" />
                收款账户已核验
              </Badge>
            )}
            <Badge className={profile.acceptStatus === "open" ? "badge-success" : "badge-default"}>
              {profile.acceptStatus === "open" ? "🟢 接单中" : "⏸ 暂停接单"}
            </Badge>
            {profile.supportPhased && <Badge className="badge-info">支持分阶段</Badge>}
            {profile.supportLongVideo && <Badge className="badge-info">接受长视频</Badge>}
            <Badge className={`${profile.creditScore >= 95 ? 'badge-success' : profile.creditScore >= 80 ? 'badge-warning' : 'badge-danger'}`}>
              信用分 {profile.creditScore}
            </Badge>
          </div>

          {/* 所在地 + 性别 */}
          {(profile.location || (profile.gender && profile.gender !== "undisclosed")) && (
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
              {profile.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {profile.location}
                </span>
              )}
              {profile.gender && profile.gender !== "undisclosed" && (
                <span className="flex items-center gap-1">
                  {profile.gender === "男" ? "♂ 男" : "♀ 女"}
                </span>
              )}
            </div>
          )}

          {/* 注册时间 */}
          <div className="flex items-center gap-1 mt-3 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>加入于 {formatDate(profile.createdAt)}</span>
          </div>
        </CardContent>
      </Card>

      {/* V8.2-A: TA 的服务能力 */}
      {capData && (capData.capabilityTypes as string[])?.length > 0 && (
        <Card className="mb-4 border-blue-100">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-3 text-sm flex items-center gap-1.5">
              <span>⚡</span> TA 的服务能力
            </h3>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {(capData.capabilityTypes as string[]).map((c: string) => (
                <span key={c} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 font-medium">{c}</span>
              ))}
            </div>
            {capData.intro && <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{capData.intro}</p>}
            <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
              {capData.priceHint && <div><span className="font-medium text-foreground">参考价格：</span>{capData.priceHint}</div>}
              {capData.deliveryTime && <div><span className="font-medium text-foreground">最快交付：</span>{capData.deliveryTime}</div>}
            </div>
            {capData.caseUrl && (
              <div className="mt-3">
                <a href={capData.caseUrl} target="_blank" rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline break-all">
                  📎 查看案例 / 作品说明
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 数据统计区 */}
      <Card className="mb-4">
        <CardContent className="py-4 px-6">
          <div className="grid grid-cols-3 gap-4">
            <StatBox
              label="完成订单"
              value={profile.completedOrderCount ?? 0}
              color="text-primary"
            />
            <StatBox label="关注" value={followStatus?.followingCount ?? 0} />
            <StatBox label="粉丝" value={followStatus?.followerCount ?? 0} color="text-[#FF7A00]" />
          </div>
          <div className="grid grid-cols-3 gap-4 mt-3 pt-3 border-t">
            <div className="text-center">
              {avgRating ? (
                <>
                  <div className="flex items-center justify-center gap-0.5">
                    <span className="text-2xl font-bold text-yellow-500">{avgRating}</span>
                    <Star className="h-4 w-4 text-yellow-400 fill-yellow-400 mb-0.5" />
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">评分（{reviews.length}条）</div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold text-muted-foreground/60">-</div>
                  <div className="text-xs text-muted-foreground mt-0.5">暂无评价</div>
                </>
              )}
            </div>
            <StatBox
              label="按时完成"
              value={profile.onTimeRate > 0 ? `${profile.onTimeRate}%` : "-"}
              color="text-[#FF7A00]"
            />
            <StatBox label="平均响应" value={profile.avgResponseTime ?? "-"} />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue={tabParam === "services" || tabParam === "cases" || tabParam === "reviews" || tabParam === "skills" ? tabParam : "works"}>
        <TabsList className="w-full flex-wrap h-auto gap-px">
          <TabsTrigger value="works" className="flex-1 min-w-[60px]">作品集 ({works.length})</TabsTrigger>
          <TabsTrigger value="services" className="flex-1 min-w-[60px]">服务包 ({services.length})</TabsTrigger>
          <TabsTrigger value="cases" className="flex-1 min-w-[60px]">案例 ({completedCases.length})</TabsTrigger>
          <TabsTrigger value="reviews" className="flex-1 min-w-[60px]">评价 ({reviews.length})</TabsTrigger>
          <TabsTrigger value="skills" className="flex-1 min-w-[60px]">技能</TabsTrigger>
        </TabsList>

        {/* 作品集 */}
        <TabsContent value="works" className="mt-4">
          {works.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />
              暂无公开作品
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {works.map((work: any) => (
                <Card key={work.id} className="overflow-hidden hover:shadow-md transition-all">
                  <div className="h-32 bg-gradient-to-br from-blue-50 to-purple-100 flex items-center justify-center text-muted-foreground text-sm">
                    {work.workType ?? work.category}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-medium text-sm mb-1 line-clamp-1">{work.title}</h3>
                    <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{work.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {work.tags?.map((tag: string) => (
                        <Badge key={tag} className="badge-default text-[10px] px-1.5">{tag}</Badge>
                      ))}
                    </div>
                    {typeof work.likeCount === "number" && (
                      <div className="text-xs text-muted-foreground mt-2">❤️ {work.likeCount}</div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 服务包 */}
        <TabsContent value="services" className="mt-4">
          {services.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <Briefcase className="h-8 w-8 mx-auto mb-2 opacity-30" />
              暂无公开服务包
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((svc: any) => (
                <Link key={svc.id} href={`/services/${svc.id}`}>
                  <Card className="hover:shadow-md transition-all cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-sm mb-1 line-clamp-1">{svc.title}</h3>
                          <p className="text-xs text-muted-foreground line-clamp-2">{svc.summary}</p>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {svc.skills?.slice(0, 4).map((sk: string) => (
                              <Badge key={sk} className="badge-default text-[10px] px-1.5">{sk}</Badge>
                            ))}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {svc.quoteMode === "fixed" && svc.fixedPrice != null ? (
                            <div className="text-sm font-bold text-[#FF7A00]">¥{svc.fixedPrice}</div>
                          ) : svc.quoteMode === "starting" && svc.startingPrice != null ? (
                            <div className="text-sm font-bold text-[#FF7A00]">起 ¥{svc.startingPrice}</div>
                          ) : (
                            <div className="text-xs text-muted-foreground">面议</div>
                          )}
                          {svc.period && (
                            <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground mt-0.5 justify-end">
                              <Clock className="h-3 w-3" />{svc.period}
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 已完成案例 */}
        <TabsContent value="cases" className="mt-4">
          {completedCases.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <CheckSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <div>暂无公开完成案例</div>
              <div className="text-xs mt-1">完成订单结算后将在此展示</div>
            </div>
          ) : (
            <div className="space-y-3">
              {completedCases.map((c: any) => (
                <Card key={c.paymentOrderId} className="hover:shadow-sm transition">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm line-clamp-1">
                          {c.taskTitle}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {c.taskCategory && (
                            <Badge className="badge-info text-[10px] px-1.5">{c.taskCategory}</Badge>
                          )}
                          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3" />
                            {new Date(c.completedAt).toLocaleDateString("zh-CN", { year: "numeric", month: "long" })}完成
                          </span>
                        </div>
                        {c.reviewSnippet && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2 italic">"{c.reviewSnippet}"</p>
                        )}
                      </div>
                      {c.rating != null && (
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`h-3.5 w-3.5 ${i < c.rating ? "fill-yellow-400 text-yellow-400" : "text-muted"}`} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 评价 */}
        <TabsContent value="reviews" className="mt-4 space-y-3">
          {reviews.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <Star className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <div>暂无评价</div>
              <div className="text-xs mt-1">完成订单后买家可进行评价</div>
            </div>
          ) : reviews.map((review: any) => (
            <Card key={review.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs">
                      {review.reviewerNickname?.[0]}
                    </div>
                    <span className="text-sm font-medium">{review.reviewerNickname}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < review.rating ? "text-yellow-400 fill-yellow-400" : "text-muted"}`} />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-2">{review.content}</p>
                <div className="flex flex-wrap gap-1">
                  {review.tags?.map((tag: string) => (
                    <Badge key={tag} className="badge-success text-[10px] px-1.5">{tag}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* 能力标签 */}
        <TabsContent value="skills" className="mt-4">
          <Card>
            <CardContent className="p-5">
              <h3 className="font-medium mb-3 text-sm">能力标签</h3>
              {(() => {
                const ROLE_TAGS = ["需求方", "服务方", "两者都是"];
                const allTags = [
                  ...(profile.aiTools ?? []),
                  ...(profile.skills ?? []),
                ].filter((t: string) => !ROLE_TAGS.includes(t));
                const unique = Array.from(new Set(allTags));
                const visible = unique.slice(0, 8);
                const overflow = unique.length - 8;
                return unique.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {visible.map((tag: string) => (
                      <Badge key={tag} variant="outline" className="text-sm px-3 py-1">{tag}</Badge>
                    ))}
                    {overflow > 0 && (
                      <Badge variant="outline" className="text-sm px-3 py-1 text-muted-foreground">+{overflow}</Badge>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">暂未设置能力标签</div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </>
  );
}
