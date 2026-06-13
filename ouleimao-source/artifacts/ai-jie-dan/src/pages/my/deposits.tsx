import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Shield, Info, Clock, Lock, CheckCircle, XCircle } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

const TYPE_MAP: Record<string, string> = {
  base: "基础保证金",
  task: "任务履约保证金",
};

function formatCountdown(ms: number): string {
  if (ms <= 0) return "0分钟";
  const h = Math.floor(ms / (1000 * 3600));
  const m = Math.floor((ms % (1000 * 3600)) / (1000 * 60));
  if (h > 0) return `${h}小时${m}分`;
  return `${m}分钟`;
}

function DepositCard({ d }: { d: any }) {
  const [now, setNow] = useState(Date.now());

  const isTaskDeposit = d.depositType === "task";
  const hasDeadline = isTaskDeposit && d.status === "not_paid" && d.payDeadlineAt;
  const deadlineMs = hasDeadline ? new Date(d.payDeadlineAt).getTime() : 0;
  const isOverdue = hasDeadline && now > deadlineMs;
  const remainingMs = hasDeadline ? deadlineMs - now : 0;

  useEffect(() => {
    if (!hasDeadline || isOverdue) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [hasDeadline, isOverdue]);

  const statusDisplay = (() => {
    if (d.status === "not_paid") {
      if (isTaskDeposit && hasDeadline) {
        return isOverdue
          ? { label: "已超时未缴", cls: "badge-danger" }
          : { label: "待缴纳", cls: "badge-warning" };
      }
      return { label: "未缴纳", cls: "badge-default" };
    }
    if (d.status === "pending") return { label: "缴纳中", cls: "badge-warning" };
    if (d.status === "held") return { label: "履约保障中", cls: "badge-info" };
    if (d.status === "released") return { label: "已退还", cls: "badge-success" };
    if (d.status === "forfeited") return { label: "已扣除", cls: "badge-danger" };
    return { label: d.status, cls: "badge-default" };
  })();

  return (
    <div className="p-4 space-y-2.5">
      {/* 头部：类型 + 状态 + 金额 */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium">{TYPE_MAP[d.depositType] ?? d.depositType}</span>
          <Badge className={statusDisplay.cls}>{statusDisplay.label}</Badge>
        </div>
        <div className="font-semibold text-base shrink-0">
          ¥{(d.amountCents / 100).toFixed(2)}
        </div>
      </div>

      {/* 任务保证金：待缴纳详情 */}
      {isTaskDeposit && d.status === "not_paid" && hasDeadline && (
        <div className={`p-3 rounded-lg border text-xs space-y-1 ${isOverdue ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"}`}>
          <div className={`flex items-center gap-1.5 font-medium ${isOverdue ? "text-[#FF4D4F]" : "text-[#FF7A00]"}`}>
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {isOverdue ? "已超时未缴" : `剩余缴纳时间：${formatCountdown(remainingMs)}`}
          </div>
          <div className="text-muted-foreground">
            截止时间：{new Date(d.payDeadlineAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          </div>
          {isOverdue ? (
            <div className="text-red-700">超时未缴将影响账号信用。后续版本将支持订单意向失效与申诉处理。</div>
          ) : (
            <div className="text-amber-800">保证金当前处于待缴状态，后续版本将开放真实缴纳入口。</div>
          )}
        </div>
      )}

      {/* 已缴纳（held/released/forfeited）说明 */}
      {d.status === "held" && (
        <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs flex items-center gap-1.5 text-[#1677FF]">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          已缴纳，订单完成后退还
        </div>
      )}
      {d.status === "released" && (
        <div className="p-2.5 rounded-lg bg-green-50 border border-green-200 text-xs flex items-center gap-1.5 text-[#52C41A]">
          <CheckCircle className="h-3.5 w-3.5 shrink-0" />
          保证金已退还，感谢完成订单
        </div>
      )}
      {d.status === "forfeited" && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs space-y-0.5">
          <div className="flex items-center gap-1.5 text-[#FF4D4F] font-medium">
            <XCircle className="h-3.5 w-3.5 shrink-0" />
            已扣除
          </div>
          {d.forfeitReason && <div className="text-red-700">原因：{d.forfeitReason}</div>}
        </div>
      )}

      {/* 关联链接 */}
      {d.orderIntentId && (
        <div className="flex gap-2 flex-wrap">
          <Link href={`/order-intents/${d.orderIntentId}`}>
            <span className="text-xs text-[#1677FF] hover:underline cursor-pointer">查看订单意向</span>
          </Link>
        </div>
      )}

      {/* 缴纳按钮（disabled，后续开放） */}
      {d.status === "not_paid" && isTaskDeposit && !isOverdue && (
        <Button disabled size="sm" className="w-full bg-[#FF7A00]/40 text-white border-none text-xs cursor-not-allowed">
          缴纳保证金（后续版本开放）
        </Button>
      )}

      {/* 注意 + 时间 */}
      {d.note && !isTaskDeposit && (
        <div className="text-xs text-muted-foreground">{d.note}</div>
      )}
      <div className="text-xs text-muted-foreground">
        创建时间：{new Date(d.createdAt).toLocaleDateString("zh-CN")}
      </div>
    </div>
  );
}

export default function MyDeposits() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/deposits");
  }, [user, loading, navigate]);

  const { data: deposits = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/my/deposits"],
    queryFn: async () => {
      const r = await fetch("/api/my/deposits", { credentials: "include" });
      return r.ok ? r.json() : [];
    },
    enabled: !!user,
  });

  const pendingDeposits = deposits.filter(
    (d: any) => d.depositType === "task" && d.status === "not_paid" && d.payDeadlineAt && new Date(d.payDeadlineAt).getTime() > Date.now()
  );

  return (
    <>
      <MobileHeader title="保证金记录" back="/my/wallet" />
      <div className="min-h-screen bg-gray-50 pb-10">
        <div className="hidden md:block bg-white border-b sticky top-0 z-10">
          <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
            <Link href="/my/wallet">
              <button className="p-1.5 -ml-1.5 hover:bg-muted/40 rounded-md transition-colors">
                <ArrowLeft className="h-5 w-5" />
              </button>
            </Link>
            <span className="font-semibold text-base">保证金记录</span>
            {pendingDeposits.length > 0 && (
              <Badge className="badge-warning ml-auto">{pendingDeposits.length} 笔待缴</Badge>
            )}
          </div>
        </div>

        <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
          {/* 说明 */}
          <div className="bg-[#F6FFED] border border-[#B7EB8F] rounded-lg p-3 flex gap-2.5">
            <Info className="h-4 w-4 text-[#52C41A] mt-0.5 shrink-0" />
            <div className="text-xs text-[#1a6d1a] space-y-1">
              <div className="font-medium">保证金说明</div>
              <div>· 服务方履约保证金是平台对接单方履约能力的信用背书，与买家订单款严格分开。</div>
              <div>· 当前版本仅生成待缴记录，真实缴纳入口将在后续版本开放。</div>
              <div>· 任何情况下保证金不会"自动到账"，仅在订单完成后按规则退还。</div>
            </div>
          </div>

          {/* 待缴提醒 */}
          {pendingDeposits.length > 0 && (
            <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-800 flex items-start gap-2">
              <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-medium">你有 {pendingDeposits.length} 笔服务方履约保证金待缴纳</span>
                <span className="ml-1">，请在截止时间前查看订单意向。</span>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="text-center py-16 text-muted-foreground text-sm">加载中…</div>
          ) : deposits.length === 0 ? (
            <Card>
              <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
                <Shield className="h-10 w-10 text-muted-foreground/30" />
                <div>
                  <div className="font-medium text-sm text-muted-foreground">暂无保证金记录</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    当接单并被买家选中时，如需求方要求保证金，将在此显示
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0 divide-y">
                {deposits.map((d: any) => (
                  <DepositCard key={d.id} d={d} />
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
