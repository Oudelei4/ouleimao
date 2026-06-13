import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CreditCard, RefreshCw, Info } from "lucide-react";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  not_ready:  { label: "暂未达到结算条件", cls: "badge-default"  },
  pending:    { label: "待结算",           cls: "badge-info"    },
  processing: { label: "结算处理中",       cls: "badge-warning" },
  paid:       { label: "已结算",           cls: "badge-success" },
  failed:     { label: "结算失败",         cls: "badge-danger"  },
  held:       { label: "暂缓结算",         cls: "badge-warning" },
  cancelled:  { label: "已取消",           cls: "badge-default" },
};

function SettlementCard({
  item,
  onRecheck,
  rechecking,
}: {
  item: any;
  onRecheck: (id: number) => void;
  rechecking: boolean;
}) {
  const sb = STATUS_BADGE[item.status] ?? STATUS_BADGE["not_ready"];

  return (
    <Card>
      <CardContent className="pt-4 pb-3 space-y-3">
        {/* 标题 + 状态 */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium line-clamp-2">
              {item.orderTitle || `订单 #${item.orderId}`}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              买家：{item.buyerNickname || `用户${item.buyerId}`}
            </div>
          </div>
          <Badge className={`${sb.cls} shrink-0`}>{sb.label}</Badge>
        </div>

        {/* 金额明细 */}
        <div className="bg-gray-50 rounded-lg p-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">订单金额</span>
            <span>{item.grossAmountYuan}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">平台服务费</span>
            <span className="text-[#FF4D4F]">－{item.platformFeeYuan}</span>
          </div>
          <div className="flex justify-between font-semibold border-t border-gray-200 pt-1.5 mt-1">
            <span>应结金额</span>
            <span className="text-[#52C41A]">{item.payoutAmountYuan}</span>
          </div>
        </div>

        {/* 收款方式 */}
        {item.payoutType && (
          <div className="text-xs text-muted-foreground">
            收款方式：{item.payoutType === "alipay" ? "支付宝" : "微信"}
          </div>
        )}

        {/* 时间信息 */}
        <div className="space-y-0.5">
          {item.scheduledAt && item.status !== "paid" && (
            <div className="text-xs text-muted-foreground">
              预计可结算：{new Date(item.scheduledAt).toLocaleDateString("zh-CN")}
            </div>
          )}
          {item.paidAt && (
            <div className="text-xs text-[#52C41A]">
              结算完成：{new Date(item.paidAt).toLocaleDateString("zh-CN")}
            </div>
          )}
          <div className="text-xs text-muted-foreground">
            生成于：{new Date(item.createdAt).toLocaleDateString("zh-CN")}
          </div>
        </div>

        {/* 说明 */}
        {item.failReason && (
          <div className="flex gap-2 bg-[#FFF7E6] rounded-md p-2.5">
            <Info className="h-3.5 w-3.5 text-[#FF7A00] mt-0.5 shrink-0" />
            <p className="text-xs text-[#8B5E00]">{item.failReason}</p>
          </div>
        )}

        {/* 重新检查按钮（仅 not_ready） */}
        {item.status === "not_ready" && (
          <Button
            size="sm"
            variant="outline"
            className="w-full text-xs h-8 border-[#1677FF]/40 text-[#1677FF] hover:bg-[#E6F0FF]"
            onClick={() => onRecheck(item.id)}
            disabled={rechecking}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${rechecking ? "animate-spin" : ""}`} />
            重新检查结算条件
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function MySettlements() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/settlements");
  }, [user, loading, navigate]);

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/my/settlements"],
    queryFn: async () => {
      const r = await fetch("/api/my/settlements", { credentials: "include" });
      return r.ok ? r.json() : [];
    },
    enabled: !!user,
  });

  const { data: account } = useQuery<any | null>({
    queryKey: ["/api/my/payout-account"],
    queryFn: async () => {
      const r = await fetch("/api/my/payout-account", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });

  const recheck = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/my/settlements/${id}/recheck`, {
        method: "POST",
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "操作失败");
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/my/settlements"] });
      if (data.upgraded) {
        toast({ title: "已进入待结算", description: "结算条件已满足，平台将处理结算。" });
      } else {
        toast({ title: "检查完成", description: data.reason ?? "当前暂不满足结算条件。" });
      }
    },
    onError: (e: Error) =>
      toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  if (loading) return null;

  const noAccount   = !account;
  const notVerified = account && account.status !== "verified";

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      {/* 顶栏 */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => navigate("/my")}
            className="p-1.5 -ml-1.5 hover:bg-muted/40 rounded-md transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="font-semibold text-base">我的结算记录</span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* 收款账户提示 */}
        {(noAccount || notVerified) && (
          <div className={`rounded-lg border p-3 flex gap-2.5 ${
            noAccount
              ? "bg-[#FFF1F0] border-[#FFB3B3]"
              : "bg-[#FFF7E6] border-[#FFD591]"
          }`}>
            <Info className={`h-4 w-4 mt-0.5 shrink-0 ${noAccount ? "text-[#FF4D4F]" : "text-[#FF7A00]"}`} />
            <div className="flex-1">
              <p className={`text-xs font-medium ${noAccount ? "text-[#CF1322]" : "text-[#8B5E00]"}`}>
                {noAccount ? "尚未绑定收款账户" : "收款账户待平台核验"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {noAccount
                  ? "绑定并通过核验后，订单完成时系统才能生成结算记录。"
                  : "核验通过后，结算将正常推进。"}
              </p>
              <Link href="/my/payout-account">
                <span className="text-xs text-[#1677FF] mt-1 cursor-pointer hover:underline underline-offset-2 inline-block">
                  {noAccount ? "去绑定收款账户 →" : "查看收款账户 →"}
                </span>
              </Link>
            </div>
          </div>
        )}

        {/* 加载骨架 */}
        {isLoading && (
          <div className="space-y-3">
            {[1, 2].map(i => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
          </div>
        )}

        {/* 空状态 */}
        {!isLoading && items.length === 0 && (
          <div className="text-center py-16">
            <CreditCard className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
            <p className="text-sm text-muted-foreground">暂无结算记录</p>
            <p className="text-xs text-muted-foreground mt-1.5">买家确认完成订单后，系统自动生成结算记录</p>
          </div>
        )}

        {/* 结算卡片列表 */}
        {!isLoading && items.map((item: any) => (
          <SettlementCard
            key={item.id}
            item={item}
            onRecheck={(id) => recheck.mutate(id)}
            rechecking={recheck.isPending}
          />
        ))}
      </div>
    </div>
  );
}
