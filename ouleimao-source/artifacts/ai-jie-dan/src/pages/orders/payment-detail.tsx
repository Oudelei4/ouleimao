import { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronLeft, Shield, CheckCircle2, AlertTriangle, MessageSquare, PlayCircle, PackageCheck, Clock, CalendarClock, Star } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { useAuth } from "@/lib/auth";
import { settleBadge } from "@/lib/statusLabels";
import { getOrderNextAction, getToneStyle } from "@/lib/orderNextAction";
import { ReportDialog } from "@/components/ReportDialog";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const PAY_BADGE: Record<string, { cls: string; label: string }> = {
  unpaid: { cls: "badge-warning", label: "待付款" },
  pending: { cls: "badge-info", label: "支付处理中" },
  paid: { cls: "badge-success", label: "已付款" },
  failed: { cls: "badge-danger", label: "支付失败" },
  cancelled: { cls: "badge-default", label: "已取消" },
  refunded: { cls: "badge-default", label: "已退款" },
};
const ESCROW_BADGE: Record<string, { cls: string; label: string }> = {
  not_started: { cls: "badge-default",  label: "等待服务方" },
  holding:     { cls: "badge-info",     label: "服务进行中" },
  working:     { cls: "badge-info",     label: "制作中" },
  delivered:   { cls: "badge-warning",  label: "待确认收货" },
  released:    { cls: "badge-success",  label: "交付完成" },
  disputed:    { cls: "badge-danger",   label: "争议中" },
  refunded:    { cls: "badge-default",  label: "已退款" },
};

/** 综合状态：用闲鱼心智的单句文案描述订单当前阶段（用户侧，不出现"托管"词） */
function getOrderSummary(po: any): { label: string; cls: string } {
  const ps = po?.paymentStatus;
  const es = po?.escrowStatus;
  if (ps === "unpaid")    return { label: "待付款", cls: "badge-warning" };
  if (ps === "pending")   return { label: "支付处理中，请稍候", cls: "badge-info" };
  if (ps === "failed")    return { label: "支付失败", cls: "badge-danger" };
  if (ps === "cancelled") return { label: "已取消", cls: "badge-default" };
  if (ps === "refunded")  return { label: "已退款", cls: "badge-default" };
  // paid
  if (es === "disputed")    return { label: "退款 / 纠纷处理中", cls: "badge-danger" };
  if (es === "refunded")    return { label: "已退款", cls: "badge-default" };
  if (es === "released")    return { label: "已完成", cls: "badge-success" };
  if (es === "not_started") return { label: "已付款，等待服务方开始", cls: "badge-success" };
  if (es === "working")     return { label: "制作中", cls: "badge-info" };
  if (es === "delivered")   return { label: "待确认收货", cls: "badge-warning" };
  return { label: "服务进行中", cls: "badge-info" }; // holding（兼容旧 mock 数据）
}
/** 解析 deadlineNote 为天数（取最大值）：1天→1, 3-5天→5, 5个工作日→7, 1周→7 */
function parseDeadlineDays(note: string): number | null {
  if (!note) return null;
  const rangeMatch = note.match(/(\d+)\s*[-~至到]\s*(\d+)\s*天/);
  if (rangeMatch) return parseInt(rangeMatch[2], 10);
  const dayMatch = note.match(/(\d+)\s*天/);
  if (dayMatch) return parseInt(dayMatch[1], 10);
  const workMatch = note.match(/(\d+)\s*个?工作日/);
  if (workMatch) return Math.ceil(parseInt(workMatch[1], 10) * 7 / 5);
  const weekMatch = note.match(/(\d+)\s*周/);
  if (weekMatch) return parseInt(weekMatch[1], 10) * 7;
  return null;
}

function fmtDeadline(paidAt: string, days: number): string {
  const d = new Date(new Date(paidAt).getTime() + days * 24 * 3600 * 1000);
  return d.toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function getRemainingText(paidAt: string, days: number): { text: string; isOverdue: boolean } {
  const deadline = new Date(new Date(paidAt).getTime() + days * 24 * 3600 * 1000);
  const diffMs = deadline.getTime() - Date.now();
  if (diffMs <= 0) return { text: "已超出约定周期", isOverdue: true };
  const diffDays = Math.floor(diffMs / (1000 * 3600 * 24));
  const diffHours = Math.floor((diffMs % (1000 * 3600 * 24)) / (1000 * 3600));
  return { text: diffDays > 0 ? `剩余 ${diffDays} 天 ${diffHours} 小时` : `剩余 ${diffHours} 小时`, isOverdue: false };
}

function getElapsedHours(paidAt: string): number {
  return (Date.now() - new Date(paidAt).getTime()) / (1000 * 3600);
}

const REFUND_BADGE: Record<string, { cls: string; label: string }> = {
  none: { cls: "", label: "" },
  requested: { cls: "badge-warning", label: "退款申请中" },
  approved: { cls: "badge-success", label: "退款已批准" },
  rejected: { cls: "badge-danger", label: "退款被驳回" },
  refunded: { cls: "badge-default", label: "已退款" },
};

const ISSUE_CATEGORIES_BUYER = ["服务方未开始制作", "服务方逾期未交付", "交付内容不符合要求", "要求取消退款", "其他问题"] as const;
const ISSUE_CATEGORIES_PROVIDER = ["买家长期不确认", "买家要求不合理修改", "买家恶意拒收", "买家申请退款但我不同意", "其他问题"] as const;

function countdownFromTs(ts: string): { text: string; isOverdue: boolean } {
  const diffMs = new Date(ts).getTime() - Date.now();
  if (diffMs <= 0) return { text: "0小时", isOverdue: true };
  const d = Math.floor(diffMs / (1000 * 3600 * 24));
  const h = Math.floor((diffMs % (1000 * 3600 * 24)) / (1000 * 3600));
  return { text: d > 0 ? `${d} 天 ${h} 小时` : `${h} 小时`, isOverdue: false };
}

function fmtTs(ts: string): string {
  return new Date(ts).toLocaleString("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

export default function PaymentOrderDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueCategory, setIssueCategory] = useState("");
  const [issueDetail, setIssueDetail] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState("");

  const { data: po, isLoading } = useQuery<any>({
    queryKey: [`/api/payment-orders/${id}`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}`, { credentials: "include" });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    enabled: !!id,
  });

  const { data: myReview, refetch: refetchReview } = useQuery<any>({
    queryKey: [`/api/payment-orders/${id}/review`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}/review`, { credentials: "include" });
      if (!r.ok) return { hasReview: false };
      return r.json();
    },
    enabled: !!id,
  });

  const submitReview = useMutation({
    mutationFn: async () => {
      if (reviewContent.trim().length < 5) throw new Error("评价内容不能少于 5 字");
      const r = await fetch(`/api/payment-orders/${id}/review`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: reviewRating, content: reviewContent }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "提交失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "评价已提交", description: "感谢你的反馈，已展示在服务方主页" });
      setReviewOpen(false);
      setReviewContent("");
      setReviewRating(5);
      refetchReview();
    },
    onError: (e: Error) => toast({ title: "提交失败", description: e.message, variant: "destructive" }),
  });

  const confirmReceived = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}/confirm-received`, {
        method: "POST", credentials: "include",
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "确认失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已确认收货", description: "进入结算流程" });
      qc.invalidateQueries({ queryKey: [`/api/payment-orders/${id}`] });
      setConfirmStep(0);
    },
    onError: (e: Error) => { toast({ title: "确认失败", description: e.message, variant: "destructive" }); setConfirmStep(0); },
  });

  const startWork = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}/start-work`, {
        method: "POST", credentials: "include",
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已开始制作", description: "买家已收到通知" });
      qc.invalidateQueries({ queryKey: [`/api/payment-orders/${id}`] });
    },
    onError: (e: Error) => { toast({ title: "操作失败", description: e.message, variant: "destructive" }); },
  });

  const deliver = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}/deliver`, {
        method: "POST", credentials: "include",
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已提交交付", description: "买家已收到验收通知" });
      qc.invalidateQueries({ queryKey: [`/api/payment-orders/${id}`] });
    },
    onError: (e: Error) => { toast({ title: "操作失败", description: e.message, variant: "destructive" }); },
  });

  const reportIssue = useMutation({
    mutationFn: async () => {
      if (!issueCategory || issueDetail.trim().length < 5) throw new Error("请选择问题类型并填写描述（≥5字）");
      const r = await fetch(`/api/payment-orders/${id}/report-issue`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: issueCategory, detail: issueDetail }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已提交订单问题", description: "对方和平台已收到通知，请等待处理" });
      qc.invalidateQueries({ queryKey: [`/api/payment-orders/${id}`] });
      setIssueOpen(false); setIssueCategory(""); setIssueDetail("");
    },
    onError: (e: Error) => toast({ title: "提交失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading) return (
    <>
      <MobileHeader title="支付订单" back="/my/payment-orders" />
      <div className="container mx-auto px-4 py-8 max-w-2xl space-y-4">
        <Skeleton className="h-8 w-32" /><Skeleton className="h-40 w-full" /><Skeleton className="h-64 w-full" />
      </div>
    </>
  );
  if (!po) return <div className="text-center py-20 text-muted-foreground">订单不存在</div>;

  const isBuyer = !!user && po.buyerId === user.id;
  const isProvider = !!user && po.providerId === user.id;
  const pay = PAY_BADGE[po.paymentStatus] ?? { cls: "badge-default", label: "—" };
  const escrow = ESCROW_BADGE[po.escrowStatus] ?? { cls: "badge-default", label: "—" };
  const refund = REFUND_BADGE[po.refundStatus] ?? { cls: "", label: "" };
  const settle = settleBadge(po.settlementStatus);
  const summary = getOrderSummary(po);

  return (
    <>
      <MobileHeader title={`支付订单 #${po.id}`} subtitle={summary.label} back="/my/payment-orders" />
      <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-6">
        <Link href="/my/payment-orders" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
          <ChevronLeft className="h-4 w-4" />返回订单列表
        </Link>

        {/* 头部 */}
        <Card className="mb-4">
          <CardContent className="p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground mb-1">订单 #{po.id}</div>
                <h1 className="font-bold text-lg leading-tight truncate">{po.title}</h1>
              </div>
              <div className="flex flex-col gap-1 items-end shrink-0 ml-2">
                <Badge className={summary.cls}>{summary.label}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y">
              <div className="text-center">
                <div className="text-2xl font-bold text-[#FF7A00]">¥ {po.amountYuan}</div>
                <div className="text-xs text-muted-foreground mt-0.5">订单金额</div>
              </div>
              <div className="text-center">
                <div className="text-sm font-medium">{po.providerNickname}</div>
                <div className="text-xs text-muted-foreground mt-0.5">服务方</div>
              </div>
            </div>

            {/* 4 状态机标签 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4 text-xs">
              <div className="p-2 rounded border bg-card">
                <div className="text-[10px] text-muted-foreground mb-1">支付</div>
                <Badge className={pay.cls + " text-[10px]"}>{pay.label}</Badge>
              </div>
              <div className="p-2 rounded border bg-card">
                <div className="text-[10px] text-muted-foreground mb-1">服务状态</div>
                <Badge className={escrow.cls + " text-[10px]"}>{escrow.label}</Badge>
              </div>
              <div className="p-2 rounded border bg-card">
                <div className="text-[10px] text-muted-foreground mb-1">结算</div>
                <Badge className={settle.cls + " text-[10px]"}>{settle.label}</Badge>
              </div>
              <div className="p-2 rounded border bg-card">
                <div className="text-[10px] text-muted-foreground mb-1">退款</div>
                {refund.label ? <Badge className={refund.cls + " text-[10px]"}>{refund.label}</Badge> : <span className="text-[10px] text-muted-foreground">无</span>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 详情 */}
        <Card className="mb-4">
          <CardContent className="p-5 space-y-3 text-sm">
            <h3 className="font-semibold mb-2">订单详情</h3>
            {po.deliverables && <div><span className="text-muted-foreground">交付内容：</span><div className="whitespace-pre-wrap mt-1">{po.deliverables}</div></div>}
            <div><span className="text-muted-foreground">周期：</span>{po.deadlineNote || "—"}</div>
            <div><span className="text-muted-foreground">修改：</span>{po.revisionsNote || "—"}</div>
            <div><span className="text-muted-foreground">支付方式：</span>{po.paymentChannel === "none" ? "未选择" : po.paymentChannel}</div>
            {po.tradeNo && <div><span className="text-muted-foreground">单号：</span><code className="text-xs">{po.tradeNo}</code></div>}
            {/* V7.8-D1.1: 履约保障要求展示 */}
            {po.taskGuaranteeRequirement && po.taskGuaranteeRequirement !== "none" && (
              <div className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${po.taskGuaranteeRequirement === "required" ? "border-orange-200 bg-orange-50" : "border-blue-200 bg-blue-50"}`}>
                <Shield className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${po.taskGuaranteeRequirement === "required" ? "text-orange-600" : "text-[#1677FF]"}`}/>
                <span className={po.taskGuaranteeRequirement === "required" ? "text-orange-700" : "text-[#1677FF]"}>
                  <b>履约保障要求：</b>{po.taskGuaranteeRequirement === "required" ? "买家要求方案中说明履约保障方式" : "买家建议说明履约保障方式"}
                  <span className="text-muted-foreground ml-1">（仅约定，不触发真实扣款）</span>
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 交付截止时间（付款后才显示） */}
        {po.paymentStatus === "paid" && (() => {
          if (po.deliveryDeadlineAt) {
            const r = countdownFromTs(po.deliveryDeadlineAt);
            const elapsed = po.paidAt ? getElapsedHours(po.paidAt) : 0;
            return (
              <Card className={`mb-4 ${r.isOverdue ? "border-red-300 bg-red-50" : "border-blue-100 bg-blue-50"}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <CalendarClock className={`h-4 w-4 ${r.isOverdue ? "text-red-500" : "text-[#1677FF]"}`} />
                    <span className="text-sm font-medium">交付截止时间</span>
                  </div>
                  <div className="text-xs space-y-1">
                    <div className="text-muted-foreground"><span className="text-foreground font-medium">截止：</span>{fmtTs(po.deliveryDeadlineAt)}</div>
                    <div className={`font-medium ${r.isOverdue ? "text-red-600" : "text-[#1677FF]"}`}>
                      <Clock className="inline h-3 w-3 mr-1" />
                      {r.isOverdue ? "已超出约定交付时间" : `距截止还有 ${r.text}`}
                    </div>
                    <div className="text-[10px] text-muted-foreground">⚠ 周期从付款成功时刻开始计算</div>
                  </div>
                  {isBuyer && po.escrowStatus === "not_started" && elapsed >= 2 && elapsed < 24 && (
                    <div className="mt-3 p-2 rounded bg-yellow-50 border border-yellow-200 text-xs text-yellow-800">
                      ⏳ 服务方尚未开始制作，平台已提醒对方。可通过私信联系服务方。
                    </div>
                  )}
                  {isBuyer && po.escrowStatus === "not_started" && elapsed >= 24 && (
                    <div className="mt-3 p-2 rounded bg-orange-50 border border-orange-300 text-xs text-orange-800">
                      ⚠️ 服务方超过 24 小时未开始制作，可联系服务方或向平台客服反映。
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          }
          if (!po.paidAt) return null;
          const days = parseDeadlineDays(po.deadlineNote || "");
          if (!days) return null;
          const deadline = fmtDeadline(po.paidAt, days);
          const remaining = getRemainingText(po.paidAt, days);
          const elapsed = getElapsedHours(po.paidAt);
          return (
            <Card className={`mb-4 ${remaining.isOverdue ? "border-red-300 bg-red-50" : "border-blue-100 bg-blue-50"}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CalendarClock className={`h-4 w-4 ${remaining.isOverdue ? "text-red-500" : "text-[#1677FF]"}`} />
                  <span className="text-sm font-medium">交付时间</span>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div><span className="text-foreground font-medium">截止时间：</span>{deadline}</div>
                  <div className={`font-medium ${remaining.isOverdue ? "text-red-600" : "text-[#1677FF]"}`}>
                    <Clock className="inline h-3 w-3 mr-1" />{remaining.text}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    ⚠ 周期从付款成功时刻开始计算，「开始制作」不会重置交付截止时间
                  </div>
                </div>
                {isBuyer && po.escrowStatus === "not_started" && elapsed >= 2 && elapsed < 24 && (
                  <div className="mt-3 p-2 rounded bg-yellow-50 border border-yellow-200 text-xs text-yellow-800">
                    ⏳ 服务方尚未开始制作，平台已提醒对方。可通过私信联系服务方。
                  </div>
                )}
                {isBuyer && po.escrowStatus === "not_started" && elapsed >= 24 && (
                  <div className="mt-3 p-2 rounded bg-orange-50 border border-orange-300 text-xs text-orange-800">
                    ⚠️ 服务方超过 24 小时未开始制作，可联系服务方或向平台客服反映。
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })()}

        {/* 确认收货倒计时（服务方交付后显示） */}
        {po.paymentStatus === "paid" && po.escrowStatus === "delivered" && (
          <Card className="mb-4 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-4 w-4 text-[#FF7A00]" />
                <span className="text-sm font-medium">确认收货倒计时</span>
              </div>
              {po.confirmDeadlineAt ? (() => {
                const r = countdownFromTs(po.confirmDeadlineAt);
                return (
                  <div className="text-xs space-y-1.5">
                    <div className="text-muted-foreground"><span className="text-foreground font-medium">系统自动确认：</span>{fmtTs(po.confirmDeadlineAt)}</div>
                    <div className={`font-medium ${r.isOverdue ? "text-red-600" : "text-[#FF7A00]"}`}>
                      {r.isOverdue ? "⚠️ 已过确认期，系统即将自动确认完成" : `距自动确认还有 ${r.text}`}
                    </div>
                    {isBuyer && !r.isOverdue && <div className="text-muted-foreground">请验收后确认收货，或发现问题及时报告，超时将自动确认完成。</div>}
                    {isProvider && <div className="text-muted-foreground">买家超时未处理，系统将自动确认完成。</div>}
                  </div>
                );
              })() : (
                <div className="text-xs text-muted-foreground">服务方已提交交付，请买家验收。超时系统将自动确认完成（通常 3 天内）。</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── 下一步行动提示 ── */}
        {(() => {
          const na = getOrderNextAction({
            role: isBuyer ? "buyer" : isProvider ? "provider" : "unknown",
            paymentStatus: po.paymentStatus,
            escrowStatus: po.escrowStatus,
            settlementStatus: po.settlementStatus,
            refundStatus: po.refundStatus,
            orderId: po.id,
            conversationId: po.conversationId,
            deliveryDeadlineAt: po.deliveryDeadlineAt,
            confirmDeadlineAt: po.confirmDeadlineAt,
          });
          if (!na) return null;
          const st = getToneStyle(na.tone);
          return (
            <Card className={`mb-4 border ${st.container}`}>
              <CardContent className="p-4">
                <div className={`font-semibold text-sm mb-1 ${st.title}`}>💡 {na.title}</div>
                <div className={`text-xs leading-relaxed ${st.desc}`}>{na.description}</div>
                {(na.primaryActionLabel || na.secondaryActionLabel) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {na.primaryActionLabel && na.primaryActionHref && (
                      <Link href={na.primaryActionHref}>
                        <Button size="sm" className={`h-8 text-xs border-none text-white ${na.tone === "warning" ? "bg-[#FF7A00] hover:bg-orange-600" : na.tone === "danger" ? "bg-[#FF4D4F] hover:bg-red-600" : na.tone === "success" ? "bg-[#52C41A] hover:bg-green-600" : "bg-[#1677FF] hover:bg-blue-600"}`}>
                          {na.primaryActionLabel}
                        </Button>
                      </Link>
                    )}
                    {na.secondaryActionLabel && na.secondaryActionHref && (
                      <Link href={na.secondaryActionHref}>
                        <Button size="sm" variant="outline" className="h-8 text-xs">{na.secondaryActionLabel}</Button>
                      </Link>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })()}

        {/* 操作按钮区 */}
        <div className="space-y-3">
          {/* 买家：立即支付 / 继续支付 */}
          {(po.paymentStatus === "unpaid" || po.paymentStatus === "pending") && isBuyer && (
            <Button asChild className="w-full py-5 text-base btn-orange border-none">
              <Link href={`/orders/${po.id}/pay`}>
                <Shield className="h-5 w-5 mr-2" />
                {po.paymentStatus === "pending" ? "继续支付" : "立即支付"}
              </Link>
            </Button>
          )}

          {/* 服务方：开始制作（not_started → working） */}
          {po.paymentStatus === "paid" && po.escrowStatus === "not_started" && isProvider && (
            <Button
              onClick={() => startWork.mutate()}
              disabled={startWork.isPending}
              className="w-full py-5 bg-[#1677FF] hover:bg-blue-600 text-white border-none"
            >
              <PlayCircle className="h-5 w-5 mr-2" />
              {startWork.isPending ? "处理中…" : "开始制作"}
            </Button>
          )}

          {/* 服务方：已完成交付（working → delivered） */}
          {po.paymentStatus === "paid" && po.escrowStatus === "working" && isProvider && (
            <Button
              onClick={() => deliver.mutate()}
              disabled={deliver.isPending}
              className="w-full py-5 bg-[#FF7A00] hover:bg-orange-600 text-white border-none"
            >
              <PackageCheck className="h-5 w-5 mr-2" />
              {deliver.isPending ? "处理中…" : "已完成交付"}
            </Button>
          )}

          {/* 买家：确认收货（仅 delivered 状态显示） */}
          {po.paymentStatus === "paid" && po.escrowStatus === "delivered" && isBuyer && (
            <Button onClick={() => setConfirmStep(1)} className="w-full py-5 bg-[#52C41A] hover:bg-green-600 text-white border-none">
              <CheckCircle2 className="h-4 w-4 mr-2" />确认收货
            </Button>
          )}

          {po.paymentStatus === "paid" && !["released", "refunded", "disputed"].includes(po.escrowStatus) && (isBuyer || isProvider) && (
            <Button
              variant="outline"
              onClick={() => setIssueOpen(true)}
              className="w-full py-4 text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-red-50"
            >
              <AlertTriangle className="h-4 w-4 mr-1.5" />报告订单问题
            </Button>
          )}

          {po.paymentStatus === "paid" && po.refundStatus === "none" && (isBuyer || isProvider) && (
            <Button asChild variant="outline" className="w-full text-destructive border-destructive/50 hover:bg-destructive/10 py-4">
              <Link href={`/orders/${po.id}/refund`}>
                <AlertTriangle className="h-4 w-4 mr-1.5" />申请退款 / 仲裁
              </Link>
            </Button>
          )}

          {po.conversationId && (
            <Button asChild variant="outline" className="w-full py-4">
              <Link href={`/messages/${po.conversationId}`}>
                <MessageSquare className="h-4 w-4 mr-1.5" />联系对方
              </Link>
            </Button>
          )}
        </div>

        {/* 买家评价区块（仅 released 状态） */}
        {isBuyer && po.escrowStatus === "released" && (
          <Card className="mt-4 border-yellow-200 bg-yellow-50">
            <CardContent className="p-4">
              {myReview?.hasReview ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star key={s} className={`h-4 w-4 ${s <= (myReview.rating ?? 0) ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`} />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">{myReview.rating} 星</span>
                    <span className="badge-success text-[10px] px-1.5 py-0.5 rounded-full font-medium">已评价</span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{myReview.content}</p>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">订单已完成，分享你的体验</div>
                    <div className="text-xs text-muted-foreground mt-0.5">评价将展示在服务方主页，帮助其他买家选择</div>
                  </div>
                  <Button
                    onClick={() => setReviewOpen(true)}
                    className="shrink-0 ml-3 bg-[#FF7A00] hover:bg-orange-600 text-white border-none h-9 px-4 text-sm"
                  >
                    <Star className="h-3.5 w-3.5 mr-1.5" />去评价
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {po.paymentStatus === "unpaid" && (
          <Card className="mt-4 border-[#FFD21E] bg-[#FFFBE6]">
            <CardContent className="p-3 text-xs text-muted-foreground">
              请点击「立即支付」跳转支付宝完成付款。付款后请勿关闭支付宝，等待跳回平台确认。请勿在站外私下打款。
            </CardContent>
          </Card>
        )}
        {po.paymentStatus === "pending" && (
          <Card className="mt-4 border-blue-200 bg-blue-50">
            <CardContent className="p-3 text-xs text-muted-foreground">
              支付正在处理中。若已完成支付宝付款，请等待平台自动确认（通常几秒内）；若尚未支付，可点击「继续支付」重新发起。
            </CardContent>
          </Card>
        )}
        {po.paymentStatus === "paid" && po.escrowStatus === "not_started" && (
          <Card className="mt-4 border-blue-100 bg-blue-50">
            <CardContent className="p-3 text-xs text-muted-foreground">
              {isBuyer ? "已付款成功，等待服务方开始制作。如有疑问可联系服务方或申请退款。" : "买家已付款，请点击「开始制作」通知买家你已开始工作。"}
            </CardContent>
          </Card>
        )}
        {po.paymentStatus === "paid" && po.escrowStatus === "working" && (
          <Card className="mt-4 border-blue-100 bg-blue-50">
            <CardContent className="p-3 text-xs text-muted-foreground">
              {isBuyer ? "服务方正在制作中，请耐心等待。如有疑问可联系服务方。" : "制作完成后，请点击「已完成交付」通知买家验收。"}
            </CardContent>
          </Card>
        )}
        {po.paymentStatus === "paid" && po.escrowStatus === "delivered" && (
          <Card className="mt-4 border-orange-100 bg-orange-50">
            <CardContent className="p-3 text-xs text-muted-foreground">
              {isBuyer ? "服务方已提交交付，请验收后点击「确认收货」。确认前请仔细核对交付内容。" : "已提交交付，等待买家确认收货。"}
            </CardContent>
          </Card>
        )}

        {po.escrowStatus === "disputed" && (
          <Card className="mt-4 bg-red-50 border-red-200">
            <CardContent className="p-4 text-sm text-red-700">
              <div className="font-semibold mb-1">⚠️ 该订单处于争议 / 退款流程中</div>
              {po.refundReason && <div>原因：{po.refundReason}</div>}
              {po.refundDetail && <div className="mt-1 text-xs whitespace-pre-wrap">{po.refundDetail}</div>}
            </CardContent>
          </Card>
        )}

        {po.isMockPayment && (
          <Card className="mt-4 bg-gray-50 border-gray-200">
            <CardContent className="p-3 text-xs text-muted-foreground text-center">
              此订单为测试订单，未发生真实资金流动。
            </CardContent>
          </Card>
        )}

        {(isBuyer || isProvider) && (
          <Card className="mt-4">
            <CardContent className="p-4 space-y-2">
              <div className="text-xs text-muted-foreground">交易异常？</div>
              <div className="flex flex-wrap gap-2">
                {po.escrowStatus !== "disputed" && po.refundStatus !== "approved" && (
                  <Link href={`/orders/${po.id}/refund`}>
                    <Button variant="outline" size="sm" className="text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-red-50">
                      <AlertTriangle className="h-3.5 w-3.5 mr-1" />申请退款 / 发起纠纷
                    </Button>
                  </Link>
                )}
                <ReportDialog
                  targetType="order" targetId={po.id} orderId={po.id}
                  buttonLabel="举报此订单" buttonClassName="text-muted-foreground gap-1 h-8 text-xs"
                />
                {po.providerId && isBuyer && (
                  <ReportDialog targetType="user" targetId={po.providerId} buttonLabel="举报服务方" buttonClassName="text-muted-foreground gap-1 h-8 text-xs" />
                )}
                {po.buyerId && isProvider && (
                  <ReportDialog targetType="user" targetId={po.buyerId} buttonLabel="举报买家" buttonClassName="text-muted-foreground gap-1 h-8 text-xs" />
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 二次确认收货：双弹窗强提示 */}
      <AlertDialog open={confirmStep > 0} onOpenChange={(o) => !o && setConfirmStep(0)}>
        <AlertDialogContent>
          {confirmStep === 1 ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>确认收货 — 第 1 / 2 步</AlertDialogTitle>
                <AlertDialogDescription className="space-y-2 text-sm">
                  <div>请确认你已经收到 <b>完整</b> 的交付内容。</div>
                  <div>一旦确认收货，平台将进入结算流程。</div>
                  <div className="text-red-600">如交付内容不完整、无法打开、与约定不符，请<b>不要</b>确认。确认后追回款项难度将明显增加。</div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>我再看看</AlertDialogCancel>
                <AlertDialogAction onClick={(e) => { e.preventDefault(); setConfirmStep(2); }} className="bg-[#FF7A00] hover:bg-orange-600">下一步</AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>最后确认 — 第 2 / 2 步</AlertDialogTitle>
                <AlertDialogDescription className="text-sm">
                  我已确认收到「{po?.title}」全部交付内容，同意进入结算流程。此操作不可撤销。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  disabled={confirmReceived.isPending}
                  onClick={(e) => { e.preventDefault(); confirmReceived.mutate(); }}
                  className="bg-[#52C41A] hover:bg-green-600"
                >
                  {confirmReceived.isPending ? "处理中…" : "确认收货"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {/* 评价 Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>评价这次服务</DialogTitle>
            <DialogDescription>你的评价将公开展示在服务方主页，帮助其他买家做决定。</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-1">
            <div>
              <div className="text-sm font-medium mb-2">服务评分</div>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(s => (
                  <button
                    key={s}
                    onClick={() => setReviewRating(s)}
                    className="transition-transform hover:scale-110"
                    title={`${s} 星`}
                  >
                    <Star className={`h-8 w-8 ${s <= reviewRating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`} />
                  </button>
                ))}
                <span className="ml-2 text-sm text-muted-foreground self-center">
                  {["", "很差", "较差", "一般", "不错", "非常好"][reviewRating]}
                </span>
              </div>
            </div>
            <div>
              <div className="text-sm font-medium mb-1.5">
                评价内容 <span className="text-muted-foreground font-normal text-xs">（5-500 字）</span>
              </div>
              <Textarea
                value={reviewContent}
                onChange={e => setReviewContent(e.target.value)}
                rows={4}
                placeholder="描述你的体验：交付质量、沟通效率、是否符合预期…"
                className="text-sm"
                maxLength={500}
              />
              <div className="text-right text-xs text-muted-foreground mt-1">{reviewContent.length}/500</div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setReviewOpen(false)}>取消</Button>
              <Button
                className="flex-1 bg-[#FF7A00] hover:bg-orange-600 text-white border-none"
                disabled={reviewContent.trim().length < 5 || submitReview.isPending}
                onClick={() => submitReview.mutate()}
              >
                {submitReview.isPending ? "提交中…" : "提交评价"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 报告订单问题 Dialog */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>报告订单问题</DialogTitle>
            <DialogDescription>选择问题类型并描述情况，订单将进入处理状态，对方和平台将收到通知。</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-1">
            <div>
              <div className="text-sm font-medium mb-2">问题类型</div>
              <div className="grid grid-cols-1 gap-1.5">
                {(isBuyer ? ISSUE_CATEGORIES_BUYER : ISSUE_CATEGORIES_PROVIDER).map(c => (
                  <button key={c} onClick={() => setIssueCategory(c)}
                    className={`text-left text-xs py-2 px-3 rounded border transition-colors ${
                      issueCategory === c ? "border-[#FF7A00] bg-orange-50 text-[#FF7A00] font-medium" : "border-input hover:border-[#FF7A00]/50"
                    }`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium mb-1.5">详细说明 <span className="text-muted-foreground font-normal text-xs">（必填，≥5字）</span></div>
              <Textarea value={issueDetail} onChange={e => setIssueDetail(e.target.value)} rows={3}
                placeholder="请详细描述具体情况…" className="text-sm" />
            </div>
            <div className="text-xs bg-orange-50 border border-orange-200 rounded p-2.5 text-muted-foreground">
              ⚠️ 提交后订单将进入处理状态，双方均无法自行推进。如恶意投诉可能影响账号信用。
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setIssueOpen(false)}>取消</Button>
              <Button
                className="flex-1 bg-[#FF4D4F] hover:bg-red-600 text-white border-none"
                disabled={!issueCategory || issueDetail.trim().length < 5 || reportIssue.isPending}
                onClick={() => reportIssue.mutate()}
              >
                {reportIssue.isPending ? "提交中…" : "确认提交"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
