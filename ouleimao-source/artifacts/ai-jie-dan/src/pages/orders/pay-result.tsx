import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, AlertCircle, ChevronRight } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

export default function PayResultPage() {
  const [search] = useState(() => new URLSearchParams(window.location.search));
  const orderId = search.get("order_id");
  const outTradeNo = search.get("out_trade_no");
  const [, navigate] = useLocation();

  const MAX_POLL = 8;
  const [pollCount, setPollCount] = useState(0);
  const [isPaid, setIsPaid] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const { data: po, refetch } = useQuery<any>({
    queryKey: [`/api/payment-orders/${orderId}`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${orderId}`, { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!orderId,
    refetchOnWindowFocus: false,
  });

  // 检测 paid 状态（本地 or 查单同步后）
  useEffect(() => {
    if (po?.paymentStatus === "paid") setIsPaid(true);
  }, [po?.paymentStatus]);

  // V7.7-B4：页面进入立即主动查一次支付宝，不等 notify
  useEffect(() => {
    if (!orderId || isPaid) return;
    setIsSyncing(true);
    fetch(`/api/payment-orders/${orderId}/sync-payment`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
    })
      .then(r => r.json())
      .then(d => {
        if (d.paymentStatus === "paid") setIsPaid(true);
        refetch();
      })
      .catch(() => { /* 网络失败不阻断 */ })
      .finally(() => setIsSyncing(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // 轮询：每 4s 主动查一次，最多 8 次（32s）
  useEffect(() => {
    if (isPaid || pollCount >= MAX_POLL || !orderId) return;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/payment-orders/${orderId}/sync-payment`, {
          method: "POST", credentials: "include",
          headers: { "Content-Type": "application/json" },
        });
        const d = await r.json();
        if (d.paymentStatus === "paid") { setIsPaid(true); return; }
      } catch { /* ignore */ }
      setPollCount(n => n + 1);
      refetch();
    }, 4000);
    return () => clearTimeout(t);
  }, [isPaid, pollCount, orderId, refetch]);

  const isTimeout = !isPaid && pollCount >= MAX_POLL;

  return (
    <>
      <MobileHeader title="支付结果" back={orderId ? `/orders/${orderId}` : "/my/payment-orders"} />
      <div className="container mx-auto px-4 py-10 max-w-md text-center space-y-6">

        {/* 状态图标 */}
        {isPaid ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-20 h-20 rounded-full bg-[#F6FFED] flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-[#52C41A]" />
            </div>
            <h1 className="text-xl font-bold text-[#52C41A]">支付成功</h1>
            <p className="text-sm text-muted-foreground">已付款，等待服务方开始</p>
          </div>
        ) : isTimeout ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-20 h-20 rounded-full bg-[#FFFBE6] flex items-center justify-center">
              <AlertCircle className="h-10 w-10 text-[#FF7A00]" />
            </div>
            <h1 className="text-xl font-bold">支付结果确认中</h1>
            <p className="text-sm text-muted-foreground">
              支付结果处理中，请稍后在订单详情查看最新状态。
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-20 h-20 rounded-full bg-[#E6F4FF] flex items-center justify-center">
              <Clock className="h-10 w-10 text-[#1677FF] animate-pulse" />
            </div>
            <h1 className="text-xl font-bold">正在确认支付结果</h1>
            <p className="text-sm text-muted-foreground">
              支付宝通知处理中，请稍候…（{pollCount}/{MAX_POLL}）
            </p>
          </div>
        )}

        {/* 订单信息卡 */}
        {po && (
          <Card>
            <CardContent className="p-4 space-y-2 text-sm text-left">
              <div className="flex justify-between">
                <span className="text-muted-foreground">订单标题</span>
                <span className="font-medium text-right max-w-[60%]">{po.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">应付金额</span>
                <span className="font-bold text-[#FF7A00]">¥ {po.amountYuan}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">订单状态</span>
                <Badge className={isPaid ? "badge-success" : "badge-warning"}>
                  {isPaid ? "已付款，等待服务方开始" : "待确认"}
                </Badge>
              </div>
              {outTradeNo && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">商户单号</span>
                  <code className="text-xs text-muted-foreground">{outTradeNo}</code>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 操作按钮 */}
        <div className="space-y-3">
          {orderId && (
            <Button
              className="w-full"
              style={{ background: "#1677FF" }}
              onClick={() => navigate(`/orders/${orderId}`)}
            >
              查看订单详情 <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
          <Link href="/my/payment-orders">
            <Button variant="outline" className="w-full">查看全部订单</Button>
          </Link>
        </div>

        <p className="text-xs text-muted-foreground px-4">
          如有疑问请通过站内消息联系服务方，或前往订单详情申请退款。请勿在站外打款。
        </p>
      </div>
    </>
  );
}
