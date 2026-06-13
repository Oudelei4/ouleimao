import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileHeader } from "@/components/MobileHeader";
import { Receipt, CreditCard, RefreshCw, ArrowRight, Star } from "lucide-react";
import { getOrderNextAction } from "@/lib/orderNextAction";

type PaymentOrder = {
  id: number;
  title: string;
  paymentStatus: string;
  escrowStatus: string;
  amountYuan: string;
  providerNickname: string;
  buyerNickname?: string;
  buyerId?: number;
  createdAt: string;
  hasReview?: boolean;
};

type TabKey = "all" | "unpaid" | "pending" | "paid" | "in_progress" | "done" | "closed" | "dispute";

const TABS: { key: TabKey; label: string; filter: (po: PaymentOrder) => boolean }[] = [
  { key: "all",         label: "全部",       filter: () => true },
  { key: "unpaid",      label: "待付款",     filter: po => po.paymentStatus === "unpaid" },
  { key: "pending",     label: "支付中",     filter: po => po.paymentStatus === "pending" },
  { key: "paid",        label: "已付款",     filter: po => po.paymentStatus === "paid" && po.escrowStatus === "not_started" },
  { key: "in_progress", label: "进行中",     filter: po => po.paymentStatus === "paid" && ["holding", "working", "delivered"].includes(po.escrowStatus) },
  { key: "done",        label: "已完成",     filter: po => po.paymentStatus === "paid" && po.escrowStatus === "released" },
  { key: "closed",      label: "已关闭",     filter: po => ["failed", "cancelled"].includes(po.paymentStatus) || po.escrowStatus === "cancelled" },
  { key: "dispute",     label: "退款/纠纷",  filter: po => po.paymentStatus === "refunded" || po.escrowStatus === "disputed" },
];

function getStatusBadge(po: PaymentOrder): { cls: string; label: string } {
  if (po.paymentStatus === "unpaid")  return { cls: "badge-warning",  label: "待付款" };
  if (po.paymentStatus === "pending") return { cls: "badge-info",     label: "支付中" };
  if (po.paymentStatus === "paid") {
    const e = po.escrowStatus;
    if (e === "not_started") return { cls: "badge-success", label: "已付款·等待开始" };
    if (e === "holding")     return { cls: "badge-info",    label: "服务进行中" };
    if (e === "working")     return { cls: "badge-info",    label: "制作中" };
    if (e === "delivered")   return { cls: "badge-warning", label: "待确认收货" };
    if (e === "released")    return { cls: "badge-success", label: "已完成" };
    if (e === "disputed")    return { cls: "badge-danger",  label: "纠纷中" };
    if (e === "refunded")    return { cls: "badge-default", label: "已退款" };
  }
  if (po.paymentStatus === "refunded")  return { cls: "badge-default", label: "已退款" };
  if (po.paymentStatus === "failed")    return { cls: "badge-danger",  label: "支付失败" };
  if (po.paymentStatus === "cancelled") return { cls: "badge-default", label: "已取消" };
  return { cls: "badge-default", label: "—" };
}

type ActionDef = { href: string; label: string; primary: boolean };

function getActions(po: PaymentOrder): ActionDef[] {
  if (po.paymentStatus === "unpaid") {
    return [{ href: `/orders/${po.id}/pay`, label: "立即支付", primary: true }];
  }
  if (po.paymentStatus === "pending") {
    // V7.7-B4: pending 时不允许"继续支付"（防重复扣款），改为主动查结果
    return [
      { href: `/orders/pay-result?order_id=${po.id}`, label: "我已支付，查看结果", primary: true },
    ];
  }
  if (po.paymentStatus === "paid") {
    const e = po.escrowStatus;
    if (e === "not_started") {
      return [{ href: `/orders/${po.id}`, label: "查看订单", primary: false }];
    }
    if (e === "holding") {
      return [{ href: `/orders/${po.id}`, label: "查看订单", primary: false }];
    }
    if (e === "working") {
      return [{ href: `/orders/${po.id}`, label: "查看订单", primary: false }];
    }
    if (e === "delivered") {
      return [{ href: `/orders/${po.id}`, label: "查看交付 / 确认收货", primary: true }];
    }
    if (e === "released") {
      if (po.hasReview === false) {
        return [
          { href: `/orders/${po.id}`, label: "去评价", primary: true },
        ];
      }
      return [{ href: `/orders/${po.id}`, label: "查看详情", primary: false }];
    }
    if (e === "disputed") {
      return [{ href: `/orders/${po.id}`, label: "查看处理进度", primary: false }];
    }
  }
  if (po.paymentStatus === "refunded" || po.escrowStatus === "disputed") {
    return [{ href: `/orders/${po.id}`, label: "查看处理进度", primary: false }];
  }
  return [{ href: `/orders/${po.id}`, label: "查看详情", primary: false }];
}

function OrderCard({ po, role }: { po: PaymentOrder; role: "buyer" | "provider" }) {
  const badge = getStatusBadge(po);
  const actions = getActions(po);
  const na = getOrderNextAction({
    role,
    paymentStatus: po.paymentStatus,
    escrowStatus: po.escrowStatus,
    orderId: po.id,
  });
  const hintColors: Record<string, string> = {
    warning: "text-[#FF7A00] bg-orange-50 border-orange-100",
    danger: "text-[#FF4D4F] bg-red-50 border-red-100",
    success: "text-[#52C41A] bg-green-50 border-green-100",
    info: "text-[#1677FF] bg-blue-50 border-blue-100",
  };
  return (
    <Card className="hover:shadow-md transition">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2 gap-2">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">
              #{po.id} · {new Date(po.createdAt).toLocaleDateString("zh-CN")}
            </div>
            <div className="font-medium truncate mt-0.5 text-sm">{po.title}</div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <Badge className={`${badge.cls} text-[10px]`}>{badge.label}</Badge>
            {po.escrowStatus === "released" && role === "buyer" && (
              po.hasReview
                ? <span className="flex items-center gap-0.5 text-[10px] text-yellow-600 font-medium"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />已评价</span>
                : <span className="text-[10px] text-muted-foreground">待评价</span>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-muted-foreground">服务方 {po.providerNickname}</span>
          <span className="font-bold text-[#FF7A00] text-base">¥{po.amountYuan}</span>
        </div>
        {na && (
          <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border mb-2 ${hintColors[na.tone] ?? hintColors.info}`}>
            <ArrowRight className="h-3 w-3 shrink-0" />
            <span className="font-medium">{na.title}</span>
          </div>
        )}
        <div className="flex gap-2">
          {actions.map((a, i) => (
            <Link key={i} href={a.href} className="flex-1">
              {a.primary ? (
                <Button className="w-full bg-[#FF7A00] hover:bg-[#FF7A00]/90 border-none text-white gap-1.5 h-8 text-sm">
                  {a.label.includes("支付") && <CreditCard className="h-3.5 w-3.5" />}
                  {a.label}
                </Button>
              ) : (
                <Button variant="outline" className="w-full gap-1.5 h-8 text-sm">{a.label}</Button>
              )}
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MyPaymentOrders() {
  const [activeTab, setActiveTab] = useState<TabKey>("all");

  const { data = [], isLoading, refetch } = useQuery<PaymentOrder[]>({
    queryKey: ["/api/payment-orders/my"],
    queryFn: async () => {
      const r = await fetch("/api/payment-orders/my", { credentials: "include" });
      if (!r.ok) return [];
      const d = await r.json();
      return Array.isArray(d) ? d : [];
    },
  });

  const activeDef = TABS.find(t => t.key === activeTab)!;
  const filtered = data.filter(activeDef.filter);

  const tabsWithCount = TABS.map(t => ({
    ...t,
    count: data.filter(t.filter).length,
  }));

  return (
    <>
      <MobileHeader title="我的支付订单" back="/my" />
      <div className="container mx-auto px-4 py-4 max-w-2xl pb-24 md:pb-6">
        <div className="hidden md:flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">我的支付订单</h1>
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="text-muted-foreground gap-1.5">
            <RefreshCw className="h-4 w-4" />刷新
          </Button>
        </div>

        {/* Tab 导航 */}
        <div className="flex gap-1 overflow-x-auto pb-2 mb-4 scrollbar-hide">
          {tabsWithCount.filter(t => t.key === "all" || t.count > 0).map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                activeTab === t.key
                  ? "bg-[#1677FF] text-white shadow-sm"
                  : "bg-gray-100 text-muted-foreground hover:bg-gray-200"
              }`}
            >
              {t.label}
              {t.key !== "all" && t.count > 0 && (
                <span className={`ml-1 ${activeTab === t.key ? "text-white/80" : "text-muted-foreground"}`}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* 内容区 */}
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
        ) : data.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-muted-foreground">
              <Receipt className="mx-auto h-10 w-10 mb-3 opacity-30" />
              <div className="font-medium">暂无支付订单</div>
              <div className="text-xs mt-1">确认方案后将在此看到待付款订单</div>
            </CardContent>
          </Card>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">该分类暂无订单</div>
        ) : (
          <div className="space-y-3">
            {filtered.map(po => <OrderCard key={po.id} po={po} role="buyer" />)}
          </div>
        )}
      </div>
    </>
  );
}
