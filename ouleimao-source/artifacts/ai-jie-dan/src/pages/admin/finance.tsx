import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Wallet, AlertTriangle, Shield, FlaskConical, Settings } from "lucide-react";

const yuan = (cents: number) => `¥${(cents / 100).toFixed(2)}`;

function StatRow({ label, totalCents, count, color = "" }: { label: string; totalCents: number; count: number; color?: string }) {
  return (
    <div className="flex items-center justify-between py-2 px-3 border-b last:border-0 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="text-right">
        <div className={`font-bold ${color || "text-foreground"}`}>{yuan(totalCents)}</div>
        <div className="text-[10px] text-muted-foreground">{count} 单</div>
      </div>
    </div>
  );
}

export default function AdminFinance() {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/payment-stats"],
    queryFn: async () => (await fetch("/api/admin/payment-stats", { credentials: "include" })).json(),
  });
  const { data: cs } = useQuery<any>({
    queryKey: ["/api/admin/payment-settings"],
    queryFn: async () => (await fetch("/api/admin/payment-settings", { credentials: "include" })).json(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Wallet className="h-6 w-6 text-[#FF7A00]" />资金台账</h1>
        <p className="text-sm text-muted-foreground mt-1">{data?.notice ?? "支付订单 4 状态机汇总，真实交易与内测模拟严格分离。"}</p>
      </div>

      <Card className="border-[#FFD21E] bg-[#FFFBE6]">
        <CardContent className="p-4 flex items-start gap-2 text-sm">
          <AlertTriangle className="h-4 w-4 text-[#FF7A00] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold mb-1">真实支付通道未接入</div>
            「真实交易」全部为 0 元属于正常状态。「内测模拟」用于状态机演示，<b>未发生真实资金流动</b>。平台不允许真实扣款 / 打款 / 退款 / 提现 / 分账。
          </div>
        </CardContent>
      </Card>

      {/* V7.5-B1: 支付通道状态卡片 */}
      {cs && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Settings className="h-4 w-4 text-muted-foreground" />支付通道状态
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">支付模式</div>
              <Badge className={cs.paymentMode === "disabled" ? "badge-warning" : cs.paymentMode === "sandbox" ? "badge-info" : "badge-success"}>{cs.paymentMode}</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">真实支付</div>
              <Badge className={cs.paymentEnabled ? "badge-success" : "badge-default"}>{cs.paymentEnabled ? "已启用" : "未启用"}</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">微信支付</div>
              <Badge className={cs.wechat?.configured ? "badge-success" : "badge-default"}>{cs.wechat?.configured ? "完整" : "不完整"}</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">支付宝</div>
              <Badge className={cs.alipay?.configured ? "badge-success" : "badge-default"}>{cs.alipay?.configured ? "完整" : "不完整"}</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">小额打款</div>
              <Badge className="badge-default">待接入</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">分账</div>
              <Badge className="badge-default">待接入</Badge>
            </div>
            <div className="p-3 border rounded">
              <div className="text-xs text-muted-foreground">提现</div>
              <Badge className="badge-default">待接入</Badge>
            </div>
            <div className="p-3 border rounded text-xs text-muted-foreground">{cs.notice}</div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 真实交易 */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#1677FF]" />真实交易
                <Badge className="badge-info text-[10px]">实付</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <StatRow label="总订单金额" totalCents={data.real.total.totalCents} count={data.real.total.count} />
              <StatRow label="待付款" totalCents={data.real.unpaid.totalCents} count={data.real.unpaid.count} color="text-[#FF7A00]" />
              <StatRow label="已支付" totalCents={data.real.paid.totalCents} count={data.real.paid.count} color="text-[#52C41A]" />
              <StatRow label="托管中" totalCents={data.real.holding.totalCents} count={data.real.holding.count} color="text-[#1677FF]" />
              <StatRow label="已确认收货 / 放款" totalCents={data.real.released.totalCents} count={data.real.released.count} color="text-[#52C41A]" />
              <StatRow label="退款申请中" totalCents={data.real.refundRequested.totalCents} count={data.real.refundRequested.count} color="text-[#FF7A00]" />
              <StatRow label="已退款" totalCents={data.real.refunded.totalCents} count={data.real.refunded.count} />
              <StatRow label="服务方待结算" totalCents={data.real.pendingSettle.totalCents} count={data.real.pendingSettle.count} />
              <StatRow label="已结算" totalCents={data.real.settled.totalCents} count={data.real.settled.count} />
              <div className="px-3 py-2 border-t text-sm flex justify-between">
                <span className="text-muted-foreground">平台服务费（已结算）</span>
                <span className="font-bold text-[#1677FF]">{yuan(data.platformFeeCents)}</span>
              </div>
            </CardContent>
          </Card>

          {/* 内测模拟 */}
          <Card className="border-gray-300 bg-gray-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-muted-foreground" />内测模拟
                <Badge className="bg-gray-200 text-gray-700 text-[10px]">mock · 非真实资金</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <StatRow label="模拟订单总额" totalCents={data.mock.total.totalCents} count={data.mock.total.count} />
              <StatRow label="模拟已付款" totalCents={data.mock.paid.totalCents} count={data.mock.paid.count} />
              <StatRow label="模拟托管中" totalCents={data.mock.holding.totalCents} count={data.mock.holding.count} />
              <StatRow label="模拟已放款" totalCents={data.mock.released.totalCents} count={data.mock.released.count} />
              <StatRow label="模拟已退款" totalCents={data.mock.refunded.totalCents} count={data.mock.refunded.count} />
              <div className="p-3 text-xs text-muted-foreground text-center border-t">
                上方所有数据仅用于状态机验证，不计入平台实际营收。
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">100 元以内小额打款</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{data.smallTransfer.label}</span>
                <Badge className="badge-default">{data.smallTransfer.note}</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
