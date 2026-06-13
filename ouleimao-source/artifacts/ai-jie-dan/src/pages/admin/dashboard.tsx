import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, Package, ShoppingBag, Wallet, AlertTriangle, Bell, MessageCircle,
  Inbox, Activity, Database, Server, BarChart3, Eye, ArrowRight, FileText,
  BookOpen, Image as ImageIcon, MessageSquare, ShieldCheck, Layers, DollarSign,
  ClipboardList, Clock, TrendingUp, CreditCard, ReceiptText, UserPlus,
  ListChecks, Zap,
} from "lucide-react";

// ── 通用 StatCard ─────────────────────────────────────────────────────────────
function StatCard({ title, value, sub, icon: Icon, color, href }: {
  title: string; value: any; sub?: string; icon: any; color: string; href?: string;
}) {
  const inner = (
    <Card className={href ? "hover:shadow-md transition-all cursor-pointer h-full" : "h-full"}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground mb-1">{title}</p>
            <p className="text-xl font-bold">{value ?? "-"}</p>
            {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
            <Icon className="h-4 w-4 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

// ── 待处理卡片 ─────────────────────────────────────────────────────────────────
function PendingCard({ label, value, href }: { label: string; value: number; href: string }) {
  const urgent = (value ?? 0) > 0;
  return (
    <Link href={href}>
      <div className={`p-3 rounded-lg border ${urgent ? "border-[#FF4D4F]/40 bg-[#FFF1F0]" : "bg-muted/40"} hover:shadow-sm transition`}>
        <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
          <span>{label}</span>
          <ArrowRight className="h-3 w-3" />
        </div>
        <div className={`text-xl font-bold ${urgent ? "text-[#FF4D4F]" : ""}`}>{value ?? 0}</div>
      </div>
    </Link>
  );
}

// ── 风险卡片 ───────────────────────────────────────────────────────────────────
function RiskCard({ label, value, href, warn }: { label: string; value: number; href: string; warn?: boolean }) {
  const hot = (value ?? 0) > 0;
  const borderColor = warn ? "border-[#FF4D4F]/40" : "border-[#FF7A00]/40";
  const bgColor = warn ? "bg-[#FFF1F0]" : "bg-[#FFF7E6]";
  const textColor = warn ? "text-[#FF4D4F]" : "text-[#FF7A00]";
  return (
    <Link href={href}>
      <div className={`p-3 rounded-lg border ${hot ? `${borderColor} ${bgColor}` : "bg-muted/40"} hover:shadow-sm transition`}>
        <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
          <span>{label}</span>
          <ArrowRight className="h-3 w-3" />
        </div>
        <div className={`text-xl font-bold ${hot ? textColor : ""}`}>{value ?? 0}</div>
      </div>
    </Link>
  );
}

function PlaceholderCard({ label }: { label: string }) {
  return (
    <div className="p-3 rounded-lg border border-dashed bg-muted/20">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-sm font-semibold text-muted-foreground">待接入支付</p>
    </div>
  );
}

function StatusRow({ label, ok, note }: { label: string; ok: boolean; note?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`flex items-center gap-1 font-medium ${ok ? "text-[#52C41A]" : "text-[#FF4D4F]"}`}>
        {ok ? "✓" : "✗"} {note ?? (ok ? "已配置" : "未配置")}
      </span>
    </div>
  );
}

// ── 运营工作台 ─────────────────────────────────────────────────────────────────
function OpsWorkbench() {
  const { data: ops, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/ops-dashboard"],
    queryFn: async () => {
      const r = await fetch("/api/admin/ops-dashboard", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
    );
  }
  if (!ops) return <div className="text-sm text-muted-foreground">工作台数据加载失败</div>;

  const { todo, orderRisks, today, recentAuditLogs } = ops;

  const todayAmountYuan = (today.paidAmountCents / 100).toFixed(2);
  const todaySettleYuan = (today.settlementAmountCents / 100).toFixed(2);

  return (
    <div className="space-y-5">
      {/* 工作台标题 */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold mb-0.5">欧雷猫运营工作台</h1>
          <p className="text-muted-foreground text-sm">今日 {new Date().toLocaleDateString("zh-CN")} · 所有数据来自实时 DB</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href="~/admin/payment-orders">
            <Badge className="badge-warning cursor-pointer">💰 支付订单</Badge>
          </Link>
          <Link href="~/admin/settlements">
            <Badge className="badge-info cursor-pointer">🏦 结算管理</Badge>
          </Link>
          <Link href="~/admin/audit-logs">
            <Badge className="badge-default cursor-pointer">📋 操作审计</Badge>
          </Link>
        </div>
      </div>

      {/* 第一组：待处理事项 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#FF4D4F]" />
          一、待处理事项
          {(todo.payoutAccountsPending + todo.reportsPending + todo.settlementsReady + todo.settlementsHeld + todo.depositsPending + todo.mediaReviewsPending) > 0 && (
            <Badge className="badge-danger text-xs">
              {todo.payoutAccountsPending + todo.reportsPending + todo.settlementsReady + todo.settlementsHeld + todo.depositsPending + todo.mediaReviewsPending} 项
            </Badge>
          )}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <PendingCard label="收款账户待审核" value={todo.payoutAccountsPending} href="~/admin/payout-accounts" />
          <PendingCard label="纠纷/举报待处理" value={todo.reportsPending} href="~/admin/reports?status=pending" />
          <PendingCard label="结算待处理" value={todo.settlementsReady} href="~/admin/settlements?status=pending" />
          <PendingCard label="异常/暂缓结算" value={todo.settlementsHeld} href="~/admin/settlements?status=held" />
          <PendingCard label="保证金待确认" value={todo.depositsPending} href="~/admin/deposits" />
          <PendingCard label="媒体待审核" value={todo.mediaReviewsPending} href="~/admin/media-reviews?modStatus=pending" />
        </div>
      </section>

      {/* 第二组：订单风险提醒 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-[#FF7A00]" />
          二、订单风险提醒
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <RiskCard label="交付即将超时（24h 内）" value={orderRisks.deliveryDueSoon} href="~/admin/payment-orders?escrowStatus=working" />
          <RiskCard label="买家确认即将超时（24h 内）" value={orderRisks.confirmDueSoon} href="~/admin/payment-orders?escrowStatus=delivered" />
          <RiskCard label="争议中订单" value={orderRisks.disputedOrders} href="~/admin/payment-orders?escrowStatus=disputed" warn />
          <RiskCard label="待付款即将过期（>20h）" value={orderRisks.paymentDueSoon} href="~/admin/payment-orders?paymentStatus=unpaid" />
        </div>
      </section>

      {/* 第三组：今日数据 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#52C41A]" />
          三、今日数据
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard title="今日新增用户" value={today.newUsers} icon={UserPlus} color="bg-primary" href="~/admin/users" />
          <StatCard title="今日新增需求" value={today.newTasks} icon={FileText} color="bg-[#FF7A00]" href="~/admin/tasks" />
          <StatCard title="今日新增报价" value={today.newApplications} icon={ClipboardList} color="bg-indigo-500" href="~/admin/providers" />
          <StatCard title="今日成交订单" value={today.paidOrders} icon={ShoppingBag} color="bg-[#52C41A]" href="~/admin/payment-orders" />
          <StatCard title="今日支付金额" value={`¥${todayAmountYuan}`} icon={CreditCard} color="bg-amber-500" href="~/admin/payment-orders" />
          <StatCard title="今日结算金额" value={`¥${todaySettleYuan}`} icon={ReceiptText} color="bg-teal-500" href="~/admin/settlements" />
        </div>
      </section>

      {/* 第四组：最近操作日志 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#1677FF]" />
          四、最近操作日志（最近 10 条）
          <Link href="~/admin/audit-logs">
            <Badge className="badge-default cursor-pointer text-xs">全部 →</Badge>
          </Link>
        </h2>
        <Card>
          <CardContent className="p-0">
            {recentAuditLogs?.length > 0 ? (
              <div className="divide-y">
                {recentAuditLogs.map((log: any) => (
                  <div key={log.id} className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-muted/30 transition">
                    <span className="text-muted-foreground shrink-0 w-20 truncate">
                      {new Date(log.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span className="font-medium shrink-0">
                      <Badge className="badge-info text-[10px] px-1.5">{log.action}</Badge>
                    </span>
                    <span className="text-muted-foreground shrink-0">
                      {log.targetType}{log.targetId ? `#${log.targetId}` : ""}
                    </span>
                    <span className="truncate flex-1 text-muted-foreground">{log.note ?? ""}</span>
                    <span className="text-muted-foreground shrink-0">管理员#{log.adminId}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-muted-foreground">暂无操作日志</div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

// ── 主 Dashboard 页面 ──────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/founder-summary"],
    queryFn: async () => {
      const r = await fetch("/api/admin/founder-summary", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  }
  if (!data) return <div className="text-muted-foreground text-sm">数据加载失败</div>;

  const o = data.overview, p = data.pending, f = data.finance, c = data.contentSources, s = data.system, a = data.analytics;

  return (
    <div className="space-y-8">
      {/* ── 运营工作台（第一屏） ───────────────────────────────────────── */}
      <OpsWorkbench />

      <div className="border-t pt-6">
        <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
          <div>
            <h1 className="text-xl font-bold mb-1">创始人数据总览</h1>
            <p className="text-muted-foreground text-sm">版本 {s.version} · 环境 {s.nodeEnv}</p>
          </div>
          <div className="flex gap-2">
            <Link href="~/admin/inbox"><Badge className="badge-info cursor-pointer">📥 运营收件箱</Badge></Link>
            <Link href="~/admin/data-governance"><Badge className="badge-warning cursor-pointer">🧹 数据治理</Badge></Link>
            <Link href="~/admin/guide"><Badge className="badge-default cursor-pointer">📖 使用说明</Badge></Link>
          </div>
        </div>
      </div>

      {/* 区域 1：实时概览 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-primary" />一、平台实时概览（真实数据）</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard title="总用户数" value={o.totalUsers} sub={`今日 +${o.newUsersToday}`} icon={Users} color="bg-primary" href="~/admin/users" />
          <StatCard title="AI需求" value={o.totalTasks} sub={`今日 +${o.newTasksToday}`} icon={FileText} color="bg-[#FF7A00]" href="~/admin/tasks" />
          <StatCard title="接单名片" value={o.totalCards} sub={`今日 +${o.newCardsToday}`} icon={ShieldCheck} color="bg-[#52C41A]" href="~/admin/providers" />
          <StatCard title="1元内容" value={o.totalResources} sub={`今日 +${o.newResourcesToday}`} icon={BookOpen} color="bg-purple-500" href="~/admin/resources" />
          <StatCard title="服务包" value={o.totalServices} sub={`今日 +${o.newServicesToday}`} icon={Package} color="bg-indigo-500" href="~/admin/services" />
          <StatCard title="上传媒体" value={o.totalMedia} sub={`今日 +${o.newMediaToday}`} icon={ImageIcon} color="bg-teal-500" href="~/admin/media" />
          <StatCard title="私信总数" value={o.totalMessages} sub={`今日 +${o.newMessagesToday}`} icon={MessageSquare} color="bg-pink-500" />
          <StatCard title="订单意向" value={o.totalIntents} sub={`今日 +${o.newIntentsToday}`} icon={ShoppingBag} color="bg-amber-500" href="~/admin/orders" />
        </div>
      </section>

      {/* 区域 2：待处理 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2"><Inbox className="h-4 w-4 text-[#FF7A00]" />二、待处理事项</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <PendingCard label="待处理客服工单" value={p.support} href="~/admin/support-tickets" />
          <PendingCard label="待审核开服共创投稿" value={p.creatorBoost} href="~/admin/creator-boost" />
          <PendingCard label="待处理举报" value={p.reports} href="~/admin/reports" />
          <PendingCard label="待查看反馈" value={p.feedbacks} href="~/admin/feedbacks" />
          <PendingCard label="待审核需求" value={p.submissions} href="~/admin/submissions" />
          <PendingCard label="待审核1元内容" value={p.resources} href="~/admin/resources" />
          <PendingCard label="待审核服务包" value={p.services} href="~/admin/services" />
          <PendingCard label="今日新增需求" value={o.newTasksToday} href="~/admin/tasks" />
        </div>
      </section>

      {/* 区域 3：资金风险总览（真实数据） */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-[#FF7A00]" />三、资金风险总览（真实数据）
          <Link href="~/admin/payment-orders"><Badge className="badge-info cursor-pointer text-xs">支付订单 →</Badge></Link>
          <Link href="~/admin/settlements"><Badge className="badge-default cursor-pointer text-xs">结算管理 →</Badge></Link>
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          <StatCard
            title="今日真实付款笔数"
            value={f.todayPaidCount ?? 0}
            sub={`¥${f.todayPaidYuan ?? "0.00"}`}
            icon={Wallet}
            color="bg-[#52C41A]"
            href="~/admin/payment-orders"
          />
          <StatCard
            title="待服务（已付未开始）"
            value={f.paidNotStartedCount ?? 0}
            sub="需尽快联系卖家开始"
            icon={AlertTriangle}
            color={(f.paidNotStartedCount ?? 0) > 0 ? "bg-[#FF7A00]" : "bg-muted-foreground"}
            href="~/admin/payment-orders"
          />
          <StatCard
            title="退款申请待处理"
            value={f.refundRequestedCount ?? 0}
            sub="需人工审核"
            icon={AlertTriangle}
            color={(f.refundRequestedCount ?? 0) > 0 ? "bg-[#FF4D4F]" : "bg-muted-foreground"}
            href="~/admin/payment-orders"
          />
          <StatCard
            title="结算失败"
            value={f.settleFailedCount ?? 0}
            sub="需排查原因"
            icon={AlertTriangle}
            color={(f.settleFailedCount ?? 0) > 0 ? "bg-[#FF4D4F]" : "bg-muted-foreground"}
            href="~/admin/settlements"
          />
          <StatCard title="今日支付尝试次数" value={f.paymentAttemptsTodayCount ?? 0} sub="含失败尝试" icon={BarChart3} color="bg-primary" href="~/admin/payment-orders" />
          <StatCard title="服务进行中" value={f.workingCount ?? 0} sub="卖家已接单" icon={Package} color="bg-indigo-500" href="~/admin/payment-orders" />
          <StatCard title="待确认完成" value={f.deliveredCount ?? 0} sub="卖家已交付" icon={ShieldCheck} color="bg-teal-500" href="~/admin/payment-orders" />
          <StatCard title="待结算订单数" value={f.completedPendingSettle ?? 0} sub="完成未打款" icon={Wallet} color="bg-amber-500" href="~/admin/settlements" />
        </div>
        {f.riskLogs?.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-[#FF7A00]" />最近 20 条风险记录（付款/退款/纠纷）</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {f.riskLogs.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-2 text-xs gap-2">
                    <span className="text-muted-foreground shrink-0">#{r.id}</span>
                    <span className="truncate flex-1 font-medium">{r.title}</span>
                    <span className={`shrink-0 ${r.isMockPayment ? "text-muted-foreground" : "text-[#FF7A00] font-bold"}`}>
                      {r.isMockPayment ? "[模拟]" : `¥${r.amountYuan}`}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{r.paymentStatus}</span>
                    {r.refundStatus && r.refundStatus !== "none" && (
                      <Badge className="badge-danger shrink-0">{r.refundStatus}</Badge>
                    )}
                    {r.escrowStatus === "disputed" && (
                      <Badge className="badge-danger shrink-0">纠纷中</Badge>
                    )}
                    <Link href={`~/admin/payment-orders`} className="text-primary shrink-0">→</Link>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </section>

      {/* 区域 3.5：运营快捷入口（全部走绝对路径） */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2"><Zap className="h-4 w-4 text-[#1677FF]" />三.5、运营快捷入口</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <PendingCard label="访客统计" value={a.todayPv ?? 0} href="~/admin/analytics" />
          <PendingCard label="数据治理" value={(c.tasks?.["[内测演示]"] ?? 0) + 0} href="~/admin/data-governance" />
          <PendingCard label="资金后台（占位）" value={0} href="~/admin/finance" />
          <PendingCard label="操作审计 audit_logs" value={0} href="~/admin/audit-logs" />
        </div>
      </section>

      {/* 区域 4：内容来源统计 */}
      <section>
        <h2 className="text-base font-bold mb-3 flex items-center gap-2"><Layers className="h-4 w-4 text-purple-500" />四、内容来源统计</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { name: "AI需求 tasks", d: c.tasks, items: ["真实", "官方示例", "[内测演示]", "已隐藏"] },
            { name: "需求草稿 submissions", d: c.submissions, items: ["真实", "官方示例", "已隐藏"] },
            { name: "1元内容 resources", d: c.resources, items: ["真实", "官方示例"] },
            { name: "服务包 services", d: c.services, items: ["真实", "官方示例"] },
            { name: "圈子帖子 circle_posts", d: c.circlePosts, items: ["真实", "官方", "已隐藏"] },
            { name: "接单名片", d: c.providerApplications, items: ["总数", "首页推荐"] },
            { name: "作品橱窗", d: c.worksShowcase, items: ["总数", "已隐藏"] },
            { name: "开服共创投稿", d: c.creatorBoostSubmissions, items: ["总数"] },
          ].map(s => (
            <Card key={s.name}>
              <CardContent className="p-3">
                <p className="text-xs font-medium mb-2">{s.name}</p>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  {Object.entries(s.d ?? {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-muted-foreground">{k}</span>
                      <span className="font-bold">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          上线前可在 <Link href="~/admin/data-governance" className="text-primary hover:underline">数据治理</Link> 一键隐藏 [内测演示] 数据。官方示例不会被删除。
        </p>
      </section>

      {/* 区域 5 + 6：访客 + 系统状态 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Eye className="h-4 w-4 text-[#1677FF]" />五、访客统计（最近 7 天）</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div><p className="text-[11px] text-muted-foreground">今日 PV</p><p className="text-lg font-bold">{a.todayPv}</p></div>
              <div><p className="text-[11px] text-muted-foreground">今日 UV</p><p className="text-lg font-bold">{a.todayUv}</p></div>
              <div><p className="text-[11px] text-muted-foreground">总 PV</p><p className="text-lg font-bold">{a.totalPv}</p></div>
              <div><p className="text-[11px] text-muted-foreground">总 UV</p><p className="text-lg font-bold">{a.totalUv}</p></div>
            </div>
            <p className="text-[11px] text-muted-foreground">登录用户访问占比：{a.loggedInRatio}%（{a.loggedInTodayPv} / {a.todayPv}）</p>
            <div>
              <p className="text-xs font-medium mb-1 mt-2">热门页面 Top 10</p>
              {a.topPaths?.length ? a.topPaths.map((it: any) => (
                <div key={it.path} className="flex justify-between text-[11px] py-0.5">
                  <span className="truncate max-w-[70%] text-muted-foreground">{it.path}</span>
                  <span className="font-mono">{it.c}</span>
                </div>
              )) : <p className="text-xs text-muted-foreground">暂无数据，等待用户访问累计</p>}
            </div>
            <div>
              <p className="text-xs font-medium mb-1 mt-2">来源 referrer Top 10</p>
              {a.topReferrers?.length ? a.topReferrers.map((it: any) => (
                <div key={it.referrer} className="flex justify-between text-[11px] py-0.5">
                  <span className="truncate max-w-[70%] text-muted-foreground">{it.referrer}</span>
                  <span className="font-mono">{it.c}</span>
                </div>
              )) : <p className="text-xs text-muted-foreground">暂无外部来源</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Server className="h-4 w-4 text-[#52C41A]" />六、系统状态</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusRow label="版本号" ok note={s.version} />
            <StatusRow label="NODE_ENV" ok={s.isProduction} note={s.nodeEnv} />
            <StatusRow label="DATABASE_URL" ok={s.databaseConfigured} />
            <StatusRow label="SESSION_SECRET" ok={s.sessionSecretConfigured} />
            <StatusRow label="Object Storage 三件套" ok={s.objectStorageConfigured} />
            <StatusRow label="BOOTSTRAP_TOKEN（首次部署用）" ok={s.bootstrapTokenConfigured} note={s.bootstrapTokenConfigured ? "已配置" : "未配置（如已有超级管理员可忽略）"} />
            <StatusRow label="Cookie secure" ok={s.cookieSecure} />
            <StatusRow label="限流" ok={s.rateLimitEnabled} />
            <div className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
              <Database className="inline h-3 w-3 mr-1" />备份：{s.backupNote}
              <br />
              <Activity className="inline h-3 w-3 mr-1" />当前建议：<strong>{s.recommendation}</strong>
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-center text-xs text-muted-foreground border-t pt-4">
        <Bell className="inline h-3 w-3 mr-1" />区域三「资金风险总览」已切换为真实数据。详见 <Link href="~/admin/guide" className="text-primary">/admin/guide</Link>
      </p>
    </div>
  );
}
