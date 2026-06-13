import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { Shield, MessageSquare, ChevronLeft, AlertCircle } from "lucide-react";
import { ContactButton } from "@/components/ContactButton";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaGallery } from "@/components/MediaGallery";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";
import { FollowButton } from "@/components/FollowButton";
import { ReportDialog } from "@/components/ReportDialog";
import { useQuery as useQ2 } from "@tanstack/react-query";

export default function CardDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { data: c, isLoading } = useQuery<any>({
    queryKey: [`/api/cards/${id}`],
    queryFn: async () => { const r = await fetch(`/api/cards/${id}`); return r.json(); },
    enabled: !!id,
  });
  const { data: followStat } = useQ2<{ followerCount: number; followingCount: number; isSelf: boolean }>({
    queryKey: [`/api/users/${c?.userId}/follow-status`],
    queryFn: async () => { const r = await fetch(`/api/users/${c.userId}/follow-status`, { credentials: "include" }); return r.json(); },
    enabled: !!c?.userId,
  });
  if (isLoading) return (
    <>
      <MobileHeader title="创作者主页" back="/cards" />
      <div className="container mx-auto px-4 py-6 max-w-3xl"><Skeleton className="h-64 w-full" /></div>
    </>
  );
  if (!c) return (
    <>
      <MobileHeader title="创作者主页" back="/cards" />
      <div className="text-center py-20 text-muted-foreground">创作者不存在</div>
    </>
  );

  return (
    <>
    <MobileHeader title={c.nickname || "创作者主页"} subtitle="创作者主页" back="/cards" />
    <div className="container mx-auto px-4 py-5 max-w-3xl pb-24 md:pb-6">
      <Link href="/cards" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-4 w-fit">
        <ChevronLeft className="h-4 w-4" />返回创作者大厅
      </Link>

      <Card className="mb-4">
        <CardContent className="p-5">
          <div className="flex items-start gap-4 mb-4">
            <UserAvatar src={c.avatar} size={56} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h1 className="text-lg font-bold">{c.nickname}</h1>
                <AcceptStatusBadge value={c.acceptStatus} size="md" />
                {c.teamOrIndividual === "team" && <Badge className="badge-info text-xs">团队</Badge>}
                {c.willingDeposit && <Badge className="badge-success text-xs gap-0.5"><Shield className="h-3 w-3"/>愿缴保证金</Badge>}
              </div>
              {c.handle && <div className="text-[11px] text-[#1677FF] font-mono mb-0.5">接单号：{c.handle}</div>}
              <div className="text-[11px] text-muted-foreground">入驻审核通过 · 信用分 {c.creditScore}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                关注 <strong className="text-foreground">{followStat?.followingCount ?? 0}</strong> · 粉丝 <strong className="text-foreground">{followStat?.followerCount ?? 0}</strong>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[#FF7A00] font-bold">{c.priceMin ? `¥${c.priceMin}-${c.priceMax ?? ""}` : "面议"}</div>
              <div className="text-[10px] text-muted-foreground">报价范围</div>
              <div className="mt-2"><FollowButton targetUserId={c.userId} /></div>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">可接任务类型</div>
              <div className="flex flex-wrap gap-1.5">
                {(c.taskTypes || []).map((t: string) => <Badge key={t} className="badge-default text-xs">{t}</Badge>)}
                {(c.taskTypes || []).length === 0 && <span className="text-xs text-muted-foreground">暂未填写</span>}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">技能标签</div>
              <div className="flex flex-wrap gap-1.5">
                {(c.skills || []).map((t: string) => <span key={t} className="text-[11px] px-2 py-1 rounded bg-[#FFF9D6] text-[#FF7A00]">{t}</span>)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">擅长方向</div>
              <div className="flex flex-wrap gap-1.5">
                {(c.expertise || []).map((t: string) => <Badge key={t} className="badge-default text-xs">{t}</Badge>)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">常用工具</div>
              <p className="text-sm whitespace-pre-wrap">{c.aiTools}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {c.supportPhased && <Badge className="badge-info text-xs">支持分阶段</Badge>}
              {c.supportVideo && <Badge className="badge-info text-xs">AI 视频</Badge>}
              {c.supportLongVideo && <Badge className="badge-info text-xs">长视频</Badge>}
            </div>
            {c.media && c.media.length > 0 && (
              <div>
                <MediaGallery items={c.media} label="作品/案例素材" />
              </div>
            )}
            {c.portfolioLinks && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">作品链接</div>
                <p className="text-xs whitespace-pre-wrap break-all">{c.portfolioLinks}</p>
              </div>
            )}
            {c.selfIntro && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">自我介绍</div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{c.selfIntro}</p>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-4">
            {c.userId && (
              <div className="flex-1">
                <ContactButton targetUserId={c.userId} fullWidth label="私信聊聊" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90" />
              </div>
            )}
            <Link href="/publish" className="flex-1">
              <Button variant="outline" className="w-full border-[#FFD21E]">邀请报价</Button>
            </Link>
            {c.userId && <Link href={`/creators/${c.id}`} className="flex-1">
              <Button variant="outline" className="w-full">查看主页</Button>
            </Link>}
          </div>
          <div className="flex justify-end gap-2 mt-3 pt-3 border-t">
            <ReportDialog targetType="other" targetId={c.id} targetLabel={`创作者主页 #${c.id}`} buttonLabel="举报名片" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
            {c.userId && <ReportDialog targetType="user" targetId={c.userId} buttonLabel="举报发布者" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-muted/30 border-dashed">
        <CardContent className="p-4">
          <div className="flex items-center gap-1.5 mb-2 text-sm font-medium">
            <AlertCircle className="h-4 w-4 text-[#FF7A00]" />交易提醒
          </div>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• 请通过平台私信沟通需求与报价，并保留聊天记录</li>
            <li>• 请通过平台支付宝付款，禁止私下加微信、绕平台走账</li>
            <li>• 平台外交易无法获得资金保障与争议仲裁支持</li>
          </ul>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
