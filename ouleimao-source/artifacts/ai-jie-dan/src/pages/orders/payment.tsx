import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  ChevronLeft, Shield, AlertTriangle, CheckCircle2,
  Loader2, Lock, CreditCard, RefreshCw, Smartphone,
} from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { useToast } from "@/hooks/use-toast";

type ChannelStatus = {
  paymentEnabled: boolean;
  paymentMode: "disabled" | "sandbox" | "production";
  anyReady: boolean;
  notice: string;
  channels: { channel: string; label: string; configured: boolean; enabled?: boolean }[];
};

type CreatePaymentResp = {
  ok: boolean;
  code: string;
  message?: string;
  payUrl: string | null;
  qrCodeUrl: string | null;
  outTradeNo: string | null;
  paymentAttemptId: number | null;
  amountCents: number | null;
  mode: string | null;
};

type SyncResp = {
  ok: boolean;
  synced?: boolean;
  alreadyPaid?: boolean;
  paymentStatus?: string;
  escrowStatus?: string;
  tradeState?: string; // 微信查单状态：SUCCESS / NOTPAY / CLOSED / ...
  error?: string;
};

type QrState = "idle" | "loading" | "ready" | "polling" | "paid" | "closed" | "error";

function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  return (
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    "ontouchstart" in window ||
    window.innerWidth < 768
  );
}

const MAX_POLL = 45;
const POLL_INTERVAL_MS = 4000;

export default function OrderPayPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const [isMobile] = useState<boolean>(detectMobile);
  const [qrState, setQrState] = useState<QrState>("idle");
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [outTradeNo, setOutTradeNo] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);

  const stopPoll = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);

  useEffect(() => () => stopPoll(), [stopPoll]);

  const { data: po, isLoading, refetch: refetchOrder } = useQuery<any>({
    queryKey: [`/api/payment-orders/${id}`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}`, { credentials: "include" });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    enabled: !!id,
  });

  const { data: cs, isLoading: csLoading } = useQuery<ChannelStatus>({
    queryKey: ["/api/payment/channel-status"],
    queryFn: async () => (await fetch("/api/payment/channel-status", { credentials: "include" })).json(),
  });

  const { data: tradePolicy } = useQuery<{ deliveryDays: number; confirmWindowDays: number }>({
    queryKey: ["/api/system/trade-policy"],
    queryFn: async () => (await fetch("/api/system/trade-policy")).json(),
  });

  const syncPay = useCallback(async (silent = true): Promise<SyncResp | null> => {
    try {
      // V8.3-I: 微信 Native 主动查单（GET sync-wechat），与 notify 共用同一套「成功→paid」逻辑
      const r = await fetch(`/api/payment-orders/${id}/sync-wechat`, {
        method: "GET", credentials: "include",
      });
      const j: SyncResp = await r.json();
      const closed = j.tradeState === "CLOSED" || j.tradeState === "REVOKED" || j.tradeState === "PAYERROR";
      if (j.paymentStatus === "paid" || j.alreadyPaid) {
        stopPoll();
        setQrState("paid");
        refetchOrder();
        setTimeout(() => navigate(`/orders/pay-result?order_id=${id}`), 1200);
      } else if (closed) {
        stopPoll();
        setQrState("closed");
        if (!silent) toast({ title: "支付已关闭", description: "此次支付已超时关闭，请重新获取二维码", variant: "destructive" });
      }
      return j;
    } catch { return null; }
  }, [id, navigate, stopPoll, refetchOrder, toast]);

  const startPoll = useCallback(() => {
    stopPoll();
    pollCountRef.current = 0;
    setQrState("polling");
    pollRef.current = setInterval(async () => {
      pollCountRef.current += 1;
      if (pollCountRef.current > MAX_POLL) {
        stopPoll();
        setQrState("ready");
        return;
      }
      await syncPay(true);
    }, POLL_INTERVAL_MS);
  }, [stopPoll, syncPay]);

  const createPayment = useMutation({
    mutationFn: async (): Promise<CreatePaymentResp> => {
      // V8.3-I: 微信 Native 扫码下单，返回 code_url（qrCodeUrl）
      const r = await fetch(`/api/payment-orders/${id}/create-payment`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "wechat" }),
      });
      return r.json();
    },
    onSuccess: (j: CreatePaymentResp) => {
      if (!j.ok) {
        setQrState("error");
        toast({ title: "获取支付二维码失败", description: j.message ?? j.code, variant: "destructive" });
        return;
      }
      // 微信 Native：二维码内容在 qrCodeUrl（code_url），payUrl 为兼容兜底
      const qr = j.qrCodeUrl ?? j.payUrl;
      if (!qr) {
        setQrState("error");
        toast({ title: "未获取到支付二维码", description: "请稍后重试", variant: "destructive" });
        return;
      }
      setPayUrl(qr);
      setOutTradeNo(j.outTradeNo);
      // 微信 Native 桌面端与移动端均展示二维码（不跳转，不实现 JSAPI/H5）
      setQrState("ready");
      startPoll();
    },
    onError: () => {
      setQrState("error");
      toast({ title: "请求失败", description: "网络错误，请刷新后重试", variant: "destructive" });
    },
  });

  const handleWechatClick = () => {
    setQrState("loading");
    createPayment.mutate();
  };

  const handleCheckResult = async () => {
    const r = await syncPay(false);
    if (r && r.paymentStatus !== "paid" && !r.alreadyPaid) {
      toast({ title: "尚未检测到付款", description: "请确认已在微信完成付款后再试", variant: "default" });
    }
  };

  const handleRefreshQr = () => {
    stopPoll();
    setQrState("loading");
    setPayUrl(null);
    setOutTradeNo(null);
    createPayment.mutate();
  };

  if (isLoading) return (
    <>
      <MobileHeader title="确认付款" back={`/orders/${id}`} />
      <div className="container mx-auto px-4 py-8 max-w-2xl space-y-4">
        <Skeleton className="h-44 w-full" /><Skeleton className="h-64 w-full" />
      </div>
    </>
  );

  if (!po) return (
    <>
      <MobileHeader title="确认付款" back="/my/payment-orders" />
      <div className="text-center py-20 text-muted-foreground">订单不存在</div>
    </>
  );

  // V8.3-I: 主线渠道改为微信支付。configured=密钥齐，enabled=渠道独立开关已开。
  const wechatChannel = cs?.channels?.find(c => c.channel === "wechat");
  const wechatReady = !!(wechatChannel?.configured && wechatChannel?.enabled);
  const globalDisabled = !cs?.paymentEnabled || cs?.paymentMode === "disabled";
  const isProduction = cs?.paymentMode === "production";
  const paymentReady = !globalDisabled && wechatReady && isProduction;
  const alreadyPaid = po.paymentStatus === "paid" || qrState === "paid";

  const modeBanner = (() => {
    if (!cs || csLoading) return null;
    if (globalDisabled) return { color: "bg-amber-50 border-amber-200", text: "真实支付通道尚未启用，当前不可付款。请勿在站外打款。" };
    // V8.3-I: 微信为主线，就绪判定以微信渠道（已开启且已配置）为准，避免支付宝已配置但暂停时出现「似死按钮」。
    if (!wechatReady) return { color: "bg-red-50 border-red-200", text: "微信支付通道暂未就绪，请稍后再试或联系平台客服。" };
    if (cs.paymentMode === "sandbox") return { color: "bg-blue-50 border-blue-200", text: "沙箱 / 测试模式：本次操作仅记录尝试，不会发起真实扣款。" };
    return null;
  })();

  const guaranteeLabel = (() => {
    const g = po.taskGuaranteeRequirement ?? "none";
    if (g === "required") return { text: "要求履约保障", color: "text-[#FF7A00]" };
    if (g === "suggested") return { text: "建议履约保障", color: "text-[#1677FF]" };
    return null;
  })();

  return (
    <>
      <MobileHeader title="确认付款" back={`/orders/${po.id}`} />
      <div className="container mx-auto px-4 py-6 max-w-3xl pb-24 md:pb-8">
        <Link href={`/orders/${po.id}`} className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
          <ChevronLeft className="h-4 w-4" />返回订单详情
        </Link>

        {/* 已付款提示 */}
        {alreadyPaid && (
          <Card className="mb-4 border-[#52C41A]/40 bg-green-50">
            <CardContent className="p-5 flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-[#52C41A] shrink-0" />
              <div>
                <div className="font-semibold text-[#52C41A]">已付款</div>
                <div className="text-sm text-muted-foreground mt-0.5">订单已完成付款，等待服务方开始制作。</div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 警告横幅 */}
        {modeBanner && (
          <Card className={`mb-4 ${modeBanner.color} border`}>
            <CardContent className="p-4 flex items-start gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <span className="text-muted-foreground">{modeBanner.text}</span>
            </CardContent>
          </Card>
        )}

        {/* ── 主体区域：桌面端两栏 / 手机端单栏 ── */}
        <div className={`${!alreadyPaid && !isMobile ? "md:grid md:grid-cols-[1fr_300px] md:gap-6" : ""}`}>

          {/* 左栏：订单信息 */}
          <div className="space-y-4">
            <Card>
              <CardContent className="p-6">
                <div className="text-center pb-4 border-b">
                  <div className="text-xs text-muted-foreground mb-1">应付金额</div>
                  <div className="text-4xl font-bold text-[#FF7A00] tracking-tight">¥{po.amountYuan}</div>
                </div>
                <div className="pt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">订单标题</span>
                    <span className="font-medium text-right max-w-[60%] leading-tight">{po.title}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">买家</span>
                    <span className="font-medium">{po.buyerNickname ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">服务方</span>
                    <span className="font-medium">{po.providerNickname}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">支付方式</span>
                    <span className="font-medium">微信支付</span>
                  </div>
                  {po.deliverables && (
                    <div className="flex justify-between items-start gap-3">
                      <span className="text-muted-foreground shrink-0">交付内容</span>
                      <span className="text-right text-xs leading-relaxed whitespace-pre-wrap">{po.deliverables}</span>
                    </div>
                  )}
                  {po.deadlineNote && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">交付周期</span>
                      <span>{po.deadlineNote}</span>
                    </div>
                  )}
                  {po.revisionsNote && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">修改次数</span>
                      <span>{po.revisionsNote}</span>
                    </div>
                  )}
                  {guaranteeLabel && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">履约保障</span>
                      <span className={`text-xs font-medium ${guaranteeLabel.color}`}>{guaranteeLabel.text}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 付款前须知 */}
            {!alreadyPaid && (
              <Card className="border-[#1677FF]/25 bg-blue-50/30">
                <CardContent className="p-4">
                  <div className="text-xs font-semibold text-[#1677FF] mb-3 flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 shrink-0" />
                    付款前须知
                  </div>
                  <div className="space-y-2.5 text-xs text-muted-foreground leading-relaxed">
                    <div className="flex gap-2">
                      <span className="text-[#1677FF] font-bold shrink-0">①</span>
                      <span>买家付款后，订单进入制作流程，服务方将按约定开始制作。</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-[#1677FF] font-bold shrink-0">②</span>
                      <span>
                        制作周期约 <strong className="text-foreground">{tradePolicy?.deliveryDays ?? 7} 天</strong>，从付款成功时开始计算。
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-[#1677FF] font-bold shrink-0">③</span>
                      <span>
                        服务方交付后，买家有 <strong className="text-foreground">{tradePolicy?.confirmWindowDays ?? 3} 天</strong> 确认完成或通过「报告订单问题」入口反馈。
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-[#52C41A] font-bold shrink-0">④</span>
                      <span>如确认期内未处理且订单无纠纷，系统将自动确认完成。</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-[#FF4D4F] font-bold shrink-0">⑤</span>
                      <span>如出现争议，可通过订单问题入口提交，平台将介入处理，暂缓自动确认和结算。</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground/50 font-bold shrink-0">⑥</span>
                      <span>订单完成后，平台将按订单记录处理服务方结算。</span>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#1677FF]/15 text-[10px] text-muted-foreground flex flex-wrap gap-x-2 gap-y-1">
                    <Link href="/rules/payment" className="text-[#1677FF] hover:underline">支付与订单说明</Link>
                    <span>·</span>
                    <Link href="/rules/dispute" className="text-[#1677FF] hover:underline">退款与纠纷说明</Link>
                    <span>·</span>
                    <Link href="/contact" className="text-[#1677FF] hover:underline">联系客服</Link>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 手机端：支付方式（微信主线 / 支付宝暂时维护），扫码操作在下方二维码区 */}
            {isMobile && !alreadyPaid && (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="text-xs text-muted-foreground mb-1">支付方式</div>
                  <div className="w-full flex items-center gap-4 p-4 border-2 border-[#09BB07] rounded-xl bg-green-50/40">
                    <div className="w-12 h-12 rounded-xl bg-[#09BB07] flex items-center justify-center shrink-0">
                      <CreditCard className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm">微信支付</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {paymentReady ? "微信扫码支付，安全便捷" : csLoading ? "加载中…" : "暂不可用"}
                      </div>
                    </div>
                    <Badge className="badge-success text-xs">推荐</Badge>
                  </div>

                  <Separator />
                  <div className="w-full flex items-center gap-4 p-4 border rounded-xl opacity-40 cursor-not-allowed">
                    <div className="w-12 h-12 rounded-xl bg-[#1677FF] flex items-center justify-center shrink-0">
                      <CreditCard className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm">支付宝</div>
                      <div className="text-xs text-muted-foreground mt-0.5">暂时维护</div>
                    </div>
                    <Badge className="badge-default text-xs">维护中</Badge>
                  </div>
                </CardContent>
              </Card>
            )}

            {alreadyPaid && (
              <Button
                className="w-full py-6 text-base font-semibold border-[#1677FF] text-[#1677FF]"
                variant="outline"
                onClick={() => navigate(`/orders/${po.id}`)}
              >
                查看订单进度
              </Button>
            )}
          </div>

          {/* 扫码区（桌面 + 手机均展示微信 Native 二维码，不跳转、不实现 JSAPI/H5） */}
          {!alreadyPaid && (
            <div className="mt-4 md:mt-0">
              <Card className="border-[#09BB07]/25">
                <CardContent className="p-5 flex flex-col items-center">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-5 h-5 rounded bg-[#09BB07] flex items-center justify-center shrink-0">
                      <CreditCard className="h-3 w-3 text-white" />
                    </div>
                    <span className="font-semibold text-sm text-[#09BB07]">微信扫码支付</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4 text-center">
                    请使用手机微信「扫一扫」完成付款
                  </p>

                  {/* QR 区域 */}
                  <div className="relative w-[200px] h-[200px] rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center bg-gray-50 mb-4">
                    {qrState === "idle" && (
                      <div className="text-center px-4">
                        <Smartphone className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">点击下方按钮获取二维码</p>
                      </div>
                    )}
                    {qrState === "loading" && (
                      <div className="text-center">
                        <Loader2 className="h-8 w-8 text-[#1677FF] animate-spin mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">生成中…</p>
                      </div>
                    )}
                    {(qrState === "ready" || qrState === "polling") && payUrl && (
                      <div className="relative">
                        <QRCodeSVG value={payUrl} size={184} level="M" />
                        {qrState === "polling" && (
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#52C41A] rounded-full flex items-center justify-center">
                            <Loader2 className="h-3 w-3 text-white animate-spin" />
                          </div>
                        )}
                      </div>
                    )}
                    {qrState === "closed" && (
                      <div className="text-center px-4">
                        <AlertTriangle className="h-8 w-8 text-amber-400 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">二维码已过期</p>
                      </div>
                    )}
                    {qrState === "error" && (
                      <div className="text-center px-4">
                        <AlertTriangle className="h-8 w-8 text-red-400 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">获取失败，请重试</p>
                      </div>
                    )}
                  </div>

                  {/* 状态文字 */}
                  <div className={`text-xs mb-3 font-medium text-center ${
                    qrState === "polling" ? "text-[#52C41A]" :
                    qrState === "closed" || qrState === "error" ? "text-red-500" :
                    "text-muted-foreground"
                  }`}>
                    {qrState === "idle" && "—"}
                    {qrState === "loading" && "正在生成支付链接…"}
                    {qrState === "ready" && "等待扫码付款"}
                    {qrState === "polling" && "等待付款确认中…"}
                    {qrState === "closed" && "二维码已过期，请重新获取"}
                    {qrState === "error" && "获取失败，请重试"}
                  </div>

                  {/* outTradeNo 小字 */}
                  {outTradeNo && (qrState === "ready" || qrState === "polling") && (
                    <p className="text-[10px] text-muted-foreground mb-3 font-mono truncate max-w-[200px]">
                      订单号 {outTradeNo}
                    </p>
                  )}

                  {/* 按钮区（主 CTA 橙色 #FF7A00） */}
                  {qrState === "idle" && (
                    <Button
                      className="w-full bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white text-sm border-none"
                      disabled={!paymentReady || csLoading}
                      onClick={handleWechatClick}
                    >
                      {csLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "获取支付二维码"}
                    </Button>
                  )}
                  {(qrState === "ready" || qrState === "polling") && (
                    <div className="w-full space-y-2">
                      <Button
                        className="w-full bg-[#52C41A] hover:bg-[#52C41A]/90 text-white text-sm"
                        onClick={handleCheckResult}
                      >
                        我已付款，查看结果
                      </Button>
                      <Button
                        variant="ghost"
                        className="w-full text-xs text-muted-foreground"
                        onClick={handleRefreshQr}
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />重新获取二维码
                      </Button>
                    </div>
                  )}
                  {(qrState === "closed" || qrState === "error") && (
                    <Button
                      className="w-full bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-sm"
                      onClick={handleRefreshQr}
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />重新获取二维码
                    </Button>
                  )}

                  <Separator className="my-4" />
                  <p className="text-[10px] text-muted-foreground text-center leading-relaxed">
                    二维码有效期约 2 小时<br />
                    超时后点击"重新获取"即可
                  </p>
                </CardContent>
              </Card>

              {/* 支付宝入口：暂时维护（灰态，不可进入真实支付，回调仍保留） */}
              <div className="mt-3 flex items-center gap-3 p-3 border rounded-xl opacity-40 cursor-not-allowed">
                <div className="w-8 h-8 rounded-lg bg-[#1677FF] flex items-center justify-center shrink-0">
                  <CreditCard className="h-4 w-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="font-medium text-sm">支付宝</div>
                  <div className="text-xs text-muted-foreground">暂时维护</div>
                </div>
                <Badge className="badge-default text-xs">维护中</Badge>
              </div>
            </div>
          )}
        </div>

        {/* 安全提示 */}
        <div className="mt-4 rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-muted-foreground space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium text-foreground/80">
            <Shield className="h-3.5 w-3.5 text-[#52C41A] shrink-0" />
            支付安全说明
          </div>
          <div>· 本平台订单支付通过支付宝或微信支付通道完成，支付安全由支付服务商保障。</div>
          <div>· 平台不设账户余额功能，不会主动索要额外付款。</div>
          <div>· 不要在站外打款，如有疑问请通过站内工单联系客服。</div>
        </div>
      </div>
    </>
  );
}
