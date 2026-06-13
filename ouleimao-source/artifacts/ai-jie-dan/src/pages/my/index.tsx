import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { useToast } from "@/hooks/use-toast";
import {
  ChevronRight, Package, Star, Settings, Shield,
  FileText, Bell, HelpCircle, MessageSquare, LogOut, AlertCircle, Camera,
  CreditCard, Banknote, BarChart2, Zap, Brain,
} from "lucide-react";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";

function MenuItem({ icon: Icon, label, href, badge, color, sub }: {
  icon: any; label: string; href: string; badge?: string; color?: string; sub?: string;
}) {
  return (
    <Link href={href}>
      <div className="flex items-center gap-3 py-3.5 -mx-4 px-4 border-b last:border-b-0 hover:bg-muted/30 transition-colors cursor-pointer">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${color ?? "bg-primary/10"}`}>
          <Icon className={`h-5 w-5 ${color ? "text-white" : "text-primary"}`} />
        </div>
        <div className="flex-1">
          <span className="text-sm font-medium">{label}</span>
          {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
        </div>
        {badge && <Badge className="badge-danger text-xs h-5 px-1.5">{badge}</Badge>}
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

export default function My() {
  const { user, loading, logout } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my");
  }, [user, loading, navigate]);

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["/api/users/me"],
    queryFn: async () => {
      const r = await fetch("/api/users/me", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!user,
  });

  const { data: notifs = [] } = useQuery({
    queryKey: ["/api/notifications"],
    queryFn: async () => {
      const r = await fetch("/api/notifications", { credentials: "include" });
      return r.ok ? r.json() : [];
    },
    enabled: !!user,
  });

  const { data: capData } = useQuery<{ capabilityTypes: string[] } | null>({
    queryKey: ["/api/my/capabilities"],
    queryFn: async () => {
      const r = await fetch("/api/my/capabilities", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });

  const { data: matchedTasks = [] } = useQuery<any[]>({
    queryKey: ["/api/my/matched-tasks"],
    queryFn: async () => {
      const r = await fetch("/api/my/matched-tasks", { credentials: "include" });
      return r.ok ? r.json() : [];
    },
    enabled: !!user,
  });

  const unreadNotifs = (notifs as any[]).filter((n: any) => !n.isRead).length;

  // V6.6.6: 已有接单名片 → 入口改"编辑"
  const { data: myCard } = useQuery<any>({
    queryKey: ["/api/my/card"],
    queryFn: async () => {
      const r = await fetch("/api/my/card", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });
  const hasCard = !!myCard;
  const cardHref = hasCard ? "/my/card" : "/works/post";

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch {
      toast({ title: "退出失败，请重试", variant: "destructive" });
    }
  };

  if (loading) return (
    <div className="container mx-auto px-4 py-6 max-w-xl space-y-4">
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );

  if (!user) return null;

  return (
    <div className="container mx-auto px-4 py-6 max-w-xl">
      {/* Profile header */}
      <Card className="mb-4">
        <CardContent className="p-5">
          {profileLoading ? (
            <div className="flex items-center gap-4">
              <Skeleton className="w-16 h-16 rounded-full" />
              <div className="space-y-2 flex-1"><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-24" /></div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <label className="relative cursor-pointer group shrink-0" title="点击更换头像">
                <UserAvatar src={profile?.avatar} size={64} />
                <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                  <Camera className="h-4 w-4 text-white" />
                </div>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f) return;
                    if (f.size > 2 * 1024 * 1024) { toast({ title: "图片需小于 2MB", variant: "destructive" }); return; }
                    const reader = new FileReader();
                    reader.onload = async () => {
                      const dataUrl = reader.result as string;
                      const r = await fetch("/api/users/me", {
                        method: "PATCH", credentials: "include",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ avatar: dataUrl }),
                      });
                      if (r.ok) {
                        qc.invalidateQueries({ queryKey: ["/api/users/me"] });
                        toast({ title: "头像已更新" });
                      } else {
                        toast({ title: "上传失败，请重试", variant: "destructive" });
                      }
                    };
                    reader.readAsDataURL(f);
                  }} />
              </label>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h2 className="font-bold text-lg truncate">{profile?.nickname ?? user.nickname}</h2>
                  {profile?.isVerified && <Badge className="badge-success text-xs">已认证</Badge>}
                </div>
                {profile?.bio ? (
                  <div className="text-xs text-muted-foreground line-clamp-1 mb-1">{profile.bio}</div>
                ) : (
                  <Link href="/my/edit">
                    <div className="text-xs text-primary hover:underline mb-1">+ 完善个人简介</div>
                  </Link>
                )}
                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <span>信用分 <strong className="text-foreground">{profile?.creditScore ?? 100}</strong></span>
                  {profile?.hasDeposit && (
                    <Badge className="badge-success text-[10px] px-1.5 h-4 gap-0.5"><Shield className="h-2.5 w-2.5" />已缴保证金</Badge>
                  )}
                </div>
                {profile?.skills && profile.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {profile.skills.slice(0, 3).map((s: string) => (
                      <Badge key={s} className="badge-default text-[10px] px-1.5 h-4">{s}</Badge>
                    ))}
                    {profile.skills.length > 3 && (
                      <Badge className="badge-default text-[10px] px-1.5 h-4">+{profile.skills.length - 3}</Badge>
                    )}
                  </div>
                )}
              </div>
              <Link href="/my/edit" className="shrink-0">
                <Button variant="outline" size="sm">编辑资料</Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Account quick */}
      <Link href="/my/wallet">
        <Card className="mb-4 cursor-pointer hover:shadow-md transition-all border-primary/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
              <BarChart2 className="h-5 w-5 text-[#1677FF]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm">我的账户</div>
              <div className="text-xs text-muted-foreground mt-0.5">结算记录 · 保证金 · 收款账户</div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </CardContent>
        </Card>
      </Link>

      {/* 买家 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">买家视角</h3>
          <MenuItem icon={FileText} label="我发布的需求" sub="查看需求状态、收到的方案" href="/my/submissions" color="bg-primary" />
          <MenuItem icon={Package} label="我的订单意向" sub="选定方案后生成的意向单" href="/my/intents?role=buyer" color="bg-blue-500" />
          <MenuItem icon={MessageSquare} label="我的私信" sub="与创作者的沟通记录" href="/messages" color="bg-purple-500" />
          <MenuItem icon={Star} label="我的关注 / 粉丝" sub="按接单号找人 · 查看我关注的人和粉丝" href="/my/follows" color="bg-[#1677FF]" />
          <MenuItem icon={AlertCircle} label="我的举报" sub="查看你提交的举报及处理结果" href="/my/reports" color="bg-[#FF4D4F]" />
        </CardContent>
      </Card>

      {/* V7.0-lite: 开服共创计划入口（高视觉权重） */}
      <Card className="mb-4 border border-gray-200 bg-white">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0 flex-1">
              <div className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded mb-1.5" style={{ background: "#1677FF", color: "#fff" }}>
                创作者激励
              </div>
              <div className="text-base font-bold text-foreground leading-snug">开服共创计划</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                发抖音 / 小红书 / 快手内容，5000 赞挑战，前 5 名最高奖励 <span className="text-[#FF7A00] font-bold">318 元</span>
              </div>
            </div>
          </div>
          <Link href="/creator-boost">
            <Button className="w-full text-white border-none font-bold" style={{ background: "#1677FF" }}>
              立即投稿
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* 接单指南 4 项轻入口 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex items-end justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">如何在欧雷猫接单</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">完成度越高，越容易被买家选中</p>
            </div>
            <Link href="/join"><span className="text-[11px] text-[#1F1F1F] hover:underline shrink-0">接单指南 ›</span></Link>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { step: "1", title: hasCard ? "编辑创作者主页" : "完善创作者主页", sub: hasCard ? "更新接单状态、擅长方向" : "贴擅长方向 + 代表作", href: cardHref },
              { step: "2", title: "上传作品", sub: "让买家看到你的水平", href: "/works/post" },
              { step: "3", title: "上传到资源库", sub: "模板 / 脚本 / 教程 · 展示专业度", href: "/resources" },
              { step: "4", title: "去需求大厅提交方案", sub: "跟进意向 / 与买家沟通", href: "/tasks" },
            ].map(s => (
              <Link key={s.step} href={s.href}>
                <div className="rounded-xl p-3 border bg-white hover:border-primary/30 cursor-pointer transition-all h-full" style={{ borderColor: "#E5E7EB" }}>
                  <div className="text-[11px] text-[#1677FF] font-bold">第 {s.step} 步</div>
                  <div className="font-bold text-sm leading-snug mt-0.5">{s.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{s.sub}</div>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 创作者 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">AI 创作者视角</h3>
          {/* 数据小仪表盘 */}
          {profile && (() => {
            const capCount = (capData?.capabilityTypes ?? []).length;
            const matchCount = matchedTasks.length;
            const pct = Math.min(100, [
              profile.avatar ? 20 : 0,
              profile.nickname ? 20 : 0,
              (profile.aiTools?.length ?? 0) > 0 ? 30 : 0,
              profile.location ? 15 : 0,
              profile.bio ? 15 : 0,
            ].reduce((a, b) => a + b, 0));
            return (
              <div className="grid grid-cols-3 gap-2 mb-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div className="text-center">
                  <div className="text-lg font-extrabold text-[#1677FF]">{capCount}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">能力方向</div>
                </div>
                <div className="text-center border-x border-gray-200">
                  <div className="text-lg font-extrabold text-[#FF7A00]">{matchCount}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">匹配需求</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-extrabold text-[#52C41A]">{pct}%</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">资料完整度</div>
                </div>
              </div>
            );
          })()}
          {/* V8.2-A1: 能力+匹配需求大卡片入口 */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            <Link href="/my/capabilities">
              <div className="rounded-xl border-2 border-blue-100 bg-blue-50/60 p-3 hover:border-primary/50 hover:shadow-sm cursor-pointer transition-all h-full">
                <div className="w-8 h-8 rounded-lg bg-[#1677FF] flex items-center justify-center mb-2 shadow-sm">
                  <Brain className="h-4 w-4 text-white" />
                </div>
                <div className="font-bold text-sm leading-snug">能力配置</div>
                <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">告诉平台你擅长什么</div>
                <div className="text-[10px] text-[#1677FF] font-semibold mt-1.5">
                  已配置 {(capData?.capabilityTypes ?? []).length} 个方向
                </div>
              </div>
            </Link>
            <Link href="/my/matched-tasks">
              <div className="rounded-xl border-2 border-orange-100 bg-orange-50/60 p-3 hover:border-orange-400/50 hover:shadow-sm cursor-pointer transition-all h-full">
                <div className="w-8 h-8 rounded-lg bg-[#FF7A00] flex items-center justify-center mb-2 shadow-sm">
                  <Zap className="h-4 w-4 text-white" />
                </div>
                <div className="font-bold text-sm leading-snug">匹配需求</div>
                <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">平台为你推荐的需求</div>
                <div className="text-[10px] text-[#FF7A00] font-semibold mt-1.5">
                  为你找到 {matchedTasks.length} 条需求
                </div>
              </div>
            </Link>
          </div>
          <MenuItem icon={FileText} label="我提交的方案 / 接单" sub="我投递的方案与被选中的单" href="/my/intents?role=creator" color="bg-[#52C41A]" />
          <MenuItem icon={Package} label="我的作品橱窗" sub="展示作品、吸引需求方" href="/works/post" color="bg-pink-500" />
          <MenuItem icon={FileText} label="我的内容" sub="管理我发布的需求/服务/作品/帖子" href="/my/content" color="bg-indigo-500" />
          {hasCard ? (
            <Link href="/my/card">
              <div className="flex items-center gap-3 py-3.5 -mx-4 px-4 border-b hover:bg-muted/30 transition-colors cursor-pointer">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-yellow-500">
                  <Star className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">编辑我的创作者主页</span>
                    <AcceptStatusBadge value={myCard.acceptStatus} />
                  </div>
                  <div className="text-xs text-muted-foreground">更新接单状态、擅长方向、作品</div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </Link>
          ) : (
            <MenuItem icon={Star} label="完善创作者主页" sub="发布作品 · 让买家找到你" href="/works/post" color="bg-yellow-500" />
          )}
          <MenuItem icon={Package} label="我的服务包" sub="打包常做的需求 · 沟通后报价" href="/my/services" color="bg-[#1677FF]" />
          <MenuItem icon={FileText} label="我的资料 / 模板" sub="发布过的教程、模板、提示词包" href="/my/resources" color="bg-emerald-500" />
          <MenuItem icon={CreditCard} label="我的收款账户" sub="绑定支付宝 / 微信，平台核验后参与结算" href="/my/payout-account" color="bg-[#52C41A]" />
          <MenuItem icon={Banknote} label="我的结算记录" sub="查看应结金额与结算进度" href="/my/settlements" color="bg-[#52C41A]" />
          <MenuItem icon={HelpCircle} label="我的创作者主页" sub="查看公开主页效果" href={`/profile/${user.id}`} color="bg-indigo-400" />
        </CardContent>
      </Card>

      {/* 账号 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">账号</h3>
          <MenuItem icon={Bell} label="消息通知" href="/notifications"
            badge={unreadNotifs > 0 ? String(unreadNotifs) : undefined} color="bg-purple-500" />
          <MenuItem icon={Shield} label="实名认证 & 保证金" sub="暂不需要预缴保证金" href="/my/settings" color="bg-[#52C41A]" />
          <MenuItem icon={Settings} label="账号设置" sub="通知、隐私、安全、退出登录" href="/my/settings" color="bg-gray-500" />
        </CardContent>
      </Card>

      {/* 帮助 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">帮助</h3>
          <MenuItem icon={HelpCircle} label="帮助中心" sub="常见问题 / 账号安全" href="/support" color="bg-blue-500" />
          <MenuItem icon={HelpCircle} label="新手指南" sub="怎么发需求 / 怎么接单" href="/guide" color="bg-[#1677FF]" />
          <MenuItem icon={MessageSquare} label="联系客服 / 我的客服记录" sub="账号 / 发布 / 投稿 / 上传问题，工单处理" href="/my/support" color="bg-blue-400" />
          <MenuItem icon={MessageSquare} label="我的互动 / 收藏" sub="我点赞、收藏、评论过的圈子帖子" href="/my/interactions" color="bg-pink-500" />
          <MenuItem icon={MessageSquare} label="意见反馈" href="/feedback" color="bg-indigo-500" />
          <MenuItem icon={FileText} label="平台规则" href="/rules" color="bg-gray-400" />
        </CardContent>
      </Card>

      {/* 关于 */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">关于</h3>
          <MenuItem icon={Shield} label="平台说明" sub="平台规则 / 版本说明" href="/rules" color="bg-emerald-500" />
          <MenuItem icon={FileText} label="用户协议" href="/terms" color="bg-gray-500" />
          <MenuItem icon={FileText} label="隐私政策" href="/privacy" color="bg-gray-400" />
          <MenuItem icon={Star} label="关于欧雷猫" sub="平台介绍 / 使用说明" href="/beta" color="bg-gray-400" />
        </CardContent>
      </Card>

      {/* 退出登录 */}
      {!showLogoutConfirm ? (
        <div className="mb-8 text-center">
          <button
            className="text-sm text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1.5 mx-auto py-2"
            onClick={() => setShowLogoutConfirm(true)}>
            <LogOut className="h-4 w-4" />退出登录
          </button>
        </div>
      ) : (
        <Card className="mb-8">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 border border-gray-200">
              <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              <div className="text-sm text-muted-foreground">确定要退出登录吗？退出后需重新输入账号密码。</div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowLogoutConfirm(false)}>取消</Button>
              <Button className="flex-1 bg-destructive hover:bg-destructive/90 text-white border-none" onClick={handleLogout}>
                确认退出
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
