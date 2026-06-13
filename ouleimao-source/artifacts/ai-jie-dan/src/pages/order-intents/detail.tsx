import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { Textarea } from "@/components/ui/textarea";
import { ChevronLeft, AlertCircle, MessageSquare, FileText, Clock, ShieldAlert, CreditCard, XCircle, Shield } from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const STATUS_COLOR: Record<string, string> = {
  "待确认方案": "badge-warning",
  "待付款托管": "badge-info",
  "取消协商中": "badge-warning",
  "取消申诉中": "badge-danger",
  "已取消": "badge-default",
  "仲裁中": "badge-danger",
  "已转为正式订单": "badge-success",
};

function formatDepositCountdown(ms: number): string {
  if (ms <= 0) return "0分钟";
  const h = Math.floor(ms / (1000 * 3600));
  const m = Math.floor((ms % (1000 * 3600)) / (1000 * 60));
  if (h > 0) return `${h}小时${m}分`;
  return `${m}分钟`;
}

function DepositStatusCard({ dep, providerDepositStatus, isBuyer, isCreator }: {
  dep: { id: number; status: string; amountCents: number; payDeadlineAt: string | null; expiredAt: string | null; expireReason: string | null } | null;
  providerDepositStatus: string;
  isBuyer: boolean;
  isCreator: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  const deadlineMs = dep?.payDeadlineAt ? new Date(dep.payDeadlineAt).getTime() : 0;
  const isOverdue = dep?.payDeadlineAt ? now > deadlineMs : false;
  const remainingMs = dep?.payDeadlineAt ? Math.max(0, deadlineMs - now) : 0;

  useEffect(() => {
    if (!dep || dep.status !== "not_paid" || !dep.payDeadlineAt || isOverdue) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [dep, isOverdue]);

  if (!dep || providerDepositStatus === "none") return null;

  const amountYuan = `¥${(dep.amountCents / 100).toFixed(0)}`;
  const deadlineStr = dep.payDeadlineAt
    ? new Date(dep.payDeadlineAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <Card className="mb-3 border-amber-200">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <Shield className="h-4 w-4 text-[#FF7A00]" />
          <span className="font-semibold text-sm text-[#FF7A00]">服务方履约保证金</span>
          {dep.status === "not_paid" && !isOverdue && (
            <Badge className="badge-warning ml-auto">待缴纳</Badge>
          )}
          {dep.status === "not_paid" && isOverdue && (
            <Badge className="badge-danger ml-auto">已超时未缴</Badge>
          )}
          {dep.status === "held" && <Badge className="badge-info ml-auto">履约保障中</Badge>}
          {dep.status === "released" && <Badge className="badge-success ml-auto">已退还</Badge>}
          {dep.status === "forfeited" && <Badge className="badge-danger ml-auto">已扣除</Badge>}
        </div>

        <div className="grid grid-cols-2 gap-2 mb-2 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">需缴纳金额</div>
            <div className="font-bold text-[#FF7A00]">{amountYuan}</div>
          </div>
          {dep.payDeadlineAt && (
            <div>
              <div className="text-xs text-muted-foreground">缴纳截止</div>
              <div className="text-sm font-medium">{deadlineStr}</div>
            </div>
          )}
        </div>

        {dep.status === "not_paid" && !isOverdue && (
          <div className="flex items-center gap-1.5 text-xs text-[#FF7A00] font-medium mb-2">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            剩余时间：{formatDepositCountdown(remainingMs)}
          </div>
        )}

        {dep.status === "not_paid" && isOverdue && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 mb-2">
            已超时未缴。后续版本将支持订单意向失效与申诉处理。
          </div>
        )}

        {dep.status === "not_paid" && !isOverdue && isCreator && (
          <div className="space-y-2">
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              服务方需在规定时间内完成缴纳。当前版本仅生成待缴记录，真实支付入口将在后续版本开放。
            </div>
            <Button disabled size="sm" className="w-full bg-[#FF7A00]/40 text-white border-none text-xs cursor-not-allowed">
              缴纳保证金（后续版本开放）
            </Button>
            <div className="text-center text-xs text-muted-foreground">当前版本仅生成待缴记录，暂不发起真实支付。</div>
          </div>
        )}

        {dep.status === "not_paid" && !isOverdue && isBuyer && (
          <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#1677FF]">
            服务方需在规定时间内缴纳保证金。若超时未缴，后续版本将支持订单意向失效和申诉处理。
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function OrderIntentDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const { data: i, isLoading } = useQuery<any>({
    queryKey: [`/api/order-intents/${id}`],
    queryFn: async () => { const r = await fetch(`/api/order-intents/${id}`, { credentials: "include" }); return r.json(); },
    enabled: !!id,
  });

  const mutConfirm = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/order-intents/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "confirm" }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: (data) => {
      const poId = data.paymentOrderId;
      toast({
        title: "方案已确认",
        description: poId ? "支付订单已创建，请立即完成付款。" : "进入待付款阶段，请前往支付订单付款。",
      });
      qc.invalidateQueries({ queryKey: [`/api/order-intents/${id}`] });
      if (poId) {
        setTimeout(() => navigate(`/orders/${poId}/pay`), 600);
      }
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  const mutRequestCancel = useMutation({
    mutationFn: async (payload: { action: "request_cancel" | "confirm_cancel"; reason: string }) => {
      const r = await fetch(`/api/order-intents/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: payload.action, reason: payload.reason }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: (_, vars) => {
      const isConfirm = vars.action === "confirm_cancel";
      toast({
        title: isConfirm ? "订单意向已取消" : "取消申请已提交",
        description: isConfirm ? "双方同意取消，任务已恢复招募中。" : "已通知对方，请等待对方确认。",
      });
      setCancelOpen(false);
      setCancelReason("");
      qc.invalidateQueries({ queryKey: [`/api/order-intents/${id}`] });
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  // V7.8-J2.3: 不同意取消 / 申诉
  const mutRejectCancel = useMutation({
    mutationFn: async (payload: { reason: string }) => {
      const r = await fetch(`/api/order-intents/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject_cancel", reason: payload.reason }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({
        title: "申诉已提交",
        description: "平台将介入处理，双方均无法单方面取消。请耐心等待平台通知。",
      });
      setDisputeOpen(false);
      setDisputeReason("");
      qc.invalidateQueries({ queryKey: [`/api/order-intents/${id}`] });
    },
    onError: (e: any) => toast({ title: "申诉失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading) return (
    <>
      <MobileHeader title="订单意向" back="/my" />
      <div className="container mx-auto px-4 py-6 max-w-3xl"><Skeleton className="h-64 w-full"/></div>
    </>
  );
  if (!i || i.error) return (
    <>
      <MobileHeader title="订单意向" back="/my" />
      <div className="text-center py-20 text-muted-foreground">{i?.error ?? "订单意向不存在"}</div>
    </>
  );

  const isBuyer = user?.id === i.buyerId;
  const isCreator = user?.id === i.creatorId;
  const canConfirm = isBuyer && i.status === "待确认方案";

  // V7.6-C2-A 取消协商逻辑
  const iSelfRequested = i.cancelRequestedBy === user?.id;
  const otherRequested = i.cancelRequestedBy !== null && i.cancelRequestedBy !== user?.id;
  const canRequestCancel = (isBuyer || isCreator)
    && ["待确认方案", "待付款托管"].includes(i.status)
    && !iSelfRequested;
  const canConfirmOrDisputeCancel = (isBuyer || isCreator)
    && i.status === "取消协商中"
    && otherRequested;
  const waitingForOther = i.status === "取消协商中" && iSelfRequested;

  // V7.8-J2.3: 取消申诉中状态
  const inCancelDispute = i.status === "取消申诉中";
  const iAmDisputeFiler = inCancelDispute && i.cancelRejectedBy === user?.id;
  const iAmOriginalRequester = inCancelDispute && i.cancelRequestedBy === user?.id;

  const cancelAction: "request_cancel" | "confirm_cancel" = otherRequested ? "confirm_cancel" : "request_cancel";

  return (
    <>
    <MobileHeader title={`订单意向 #${i.id}`} subtitle={i.status} back="/my" />
    <div className="container mx-auto px-4 py-5 max-w-3xl pb-24 md:pb-6">
      <Link href="/my" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-4 w-fit">
        <ChevronLeft className="h-4 w-4"/>返回我的
      </Link>

      {/* 取消申诉中横幅（V7.8-J2.3） */}
      {inCancelDispute && (
        <div className="mb-3 p-3 rounded-lg border border-[#FF4D4F]/50 bg-red-50 text-xs flex items-start gap-2">
          <XCircle className="h-4 w-4 text-[#FF4D4F] shrink-0 mt-0.5"/>
          <div>
            <b className="text-[#FF4D4F]">取消申诉中 — 等待平台处理</b>
            <span className="ml-1 text-gray-600">
              {iAmDisputeFiler
                ? "你已提交申诉，平台将介入处理。在平台裁决前，订单不会被取消。"
                : iAmOriginalRequester
                  ? `对方不同意取消并已提交申诉。申诉原因：${i.cancelRejectReason ?? "（未填写）"}。请等待平台处理，在裁决前订单保持原状。`
                  : "该订单存在取消争议，等待平台介入处理。"}
            </span>
            <span className="block mt-1 text-[#FF7A00] font-medium">平台处理期间，双方均无法单方面取消或结算此订单。</span>
          </div>
        </div>
      )}

      {/* 取消协商中横幅 */}
      {i.status === "取消协商中" && (
        <div className="mb-3 p-3 rounded-lg border border-[#FF4D4F]/40 bg-red-50 text-xs flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 text-[#FF4D4F] shrink-0 mt-0.5"/>
          <div>
            <b className="text-[#FF4D4F]">取消协商中</b>
            <span className="ml-1 text-gray-600">
              {iSelfRequested
                ? "你已提交取消申请，等待对方确认。对方也可以选择不同意取消并提交申诉。"
                : `对方申请取消，原因：${i.cancelReason ?? "（未填写）"}。你可同意取消，或不同意取消并提交申诉。`}
            </span>
            <span className="block mt-1 text-[#FF7A00] font-medium">频繁取消会影响账号信用，平台将记录异常行为。</span>
          </div>
        </div>
      )}

      {/* 待付款提示 */}
      {i.status === "待付款托管" && isBuyer && i.paymentOrderId && (
        <div className="mb-3 p-3 rounded-lg border border-[#1677FF]/40 bg-blue-50 text-xs flex items-start gap-2">
          <CreditCard className="h-4 w-4 text-[#1677FF] shrink-0 mt-0.5"/>
          <div className="flex-1">
            <b className="text-[#1677FF]">待付款</b>
            <span className="ml-1 text-gray-600">方案已确认，请完成付款后服务方开始制作。</span>
          </div>
          <Link href={`/orders/${i.paymentOrderId}/pay`}>
            <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 border-none text-white text-xs h-7 px-3">
              立即支付
            </Button>
          </Link>
        </div>
      )}

      {/* 待付款提示（服务方视角） */}
      {i.status === "待付款托管" && isCreator && (
        <div className="mb-3 p-3 rounded-lg border border-[#52C41A]/40 bg-green-50 text-xs flex items-start gap-2">
          <Clock className="h-4 w-4 text-[#52C41A] shrink-0 mt-0.5"/>
          <span className="text-gray-600">买家已确认方案，等待买家完成付款后开始制作。</span>
        </div>
      )}

      {/* V8.1-D2: 服务方履约保证金状态卡片 */}
      <DepositStatusCard
        dep={i.providerDeposit ?? null}
        providerDepositStatus={i.providerDepositStatus ?? "none"}
        isBuyer={isBuyer}
        isCreator={isCreator}
      />

      <Card className="mb-3 border-primary/20">
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Badge className={`${STATUS_COLOR[i.status] || "badge-default"} text-xs`}>{i.status}</Badge>
            <span className="text-xs text-muted-foreground">订单意向 #{i.id}</span>
            <span className="ml-auto text-xs text-muted-foreground">{new Date(i.createdAt).toLocaleString("zh-CN")}</span>
          </div>
          <h1 className="text-lg font-bold mb-3">{i.title}</h1>
          <div className="grid grid-cols-2 gap-3 mb-3 text-sm">
            <div><div className="text-xs text-muted-foreground">报价金额</div><div className="text-[#FF7A00] font-bold text-lg">¥{i.amount?.toLocaleString()}</div></div>
            <div><div className="text-xs text-muted-foreground">交付周期</div><div className="font-medium">{i.period}</div></div>
            <div><div className="text-xs text-muted-foreground">修改次数</div><div className="font-medium">{i.revisionCount} 次</div></div>
            <div><div className="text-xs text-muted-foreground">关联需求</div><Link href={`/tasks/${i.taskId}`}><span className="text-[#1677FF] hover:underline cursor-pointer">查看 #{i.taskId}</span></Link></div>
          </div>
          {/* V7.8-D1.1: 履约保障要求展示 */}
          {i.taskGuaranteeRequirement && i.taskGuaranteeRequirement !== "none" && (
            <div className={`mb-3 p-2.5 rounded-lg border text-xs flex items-start gap-2 ${i.taskGuaranteeRequirement === "required" ? "border-orange-200 bg-orange-50" : "border-blue-200 bg-blue-50"}`}>
              <ShieldAlert className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${i.taskGuaranteeRequirement === "required" ? "text-orange-600" : "text-[#1677FF]"}`}/>
              <span className={i.taskGuaranteeRequirement === "required" ? "text-orange-700" : "text-[#1677FF]"}>
                {i.taskGuaranteeRequirement === "required" ? "买家要求：方案中必须说明履约保障方式" : "买家建议：方案中提供履约保障说明"}
                <span className="text-muted-foreground ml-1 font-normal">（当前为约定，无强制扣款）</span>
              </span>
            </div>
          )}
          <div className="p-3 rounded-lg bg-[#FFFDF4] text-sm">
            <div className="text-xs text-muted-foreground mb-1">交付内容</div>
            <div className="leading-relaxed whitespace-pre-wrap">{i.deliverables}</div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground mb-2">买家</div>
          <div className="flex items-center gap-2">
            <UserAvatar src={i.buyerAvatar} size={36}/>
            <div className="font-medium text-sm">{i.buyerNickname}</div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground mb-2">创作者</div>
          <Link href={`/creators?userId=${i.creatorId}`}>
            <div className="flex items-center gap-2 hover:opacity-80 cursor-pointer">
              <UserAvatar src={i.creatorAvatar} size={36}/>
              <div className="font-medium text-sm">{i.creatorNickname}</div>
            </div>
          </Link>
        </CardContent></Card>
      </div>

      {/* 平台安全提示 */}
      <div className="mb-3 p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs flex items-start gap-2">
        <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5"/>
        <span className="text-amber-800">请通过下方平台内私信沟通，<b>禁止私下加微信、支付宝走账</b>，脱离平台交易无法获得保障与仲裁支持。</span>
      </div>

      {/* 操作区 */}
      <div className="flex gap-2 flex-wrap">
        {i.conversationId && (
          <Link href={`/messages/${i.conversationId}`} className="flex-1 min-w-[140px]">
            <Button className="w-full bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"><MessageSquare className="h-4 w-4"/>平台内私信</Button>
          </Link>
        )}
        <Link href={`/tasks/${i.taskId}`} className="flex-1 min-w-[120px]">
          <Button variant="outline" className="w-full gap-1 border-[#FFD21E]"><FileText className="h-4 w-4"/>查看需求</Button>
        </Link>
        {canConfirm && (
          <Button onClick={() => mutConfirm.mutate()} disabled={mutConfirm.isPending}
            className="flex-1 min-w-[140px] bg-[#52C41A] hover:bg-[#52C41A]/90 border-none text-white">
            {mutConfirm.isPending ? "处理中..." : "确认方案，进入待付款"}
          </Button>
        )}
        {isBuyer && i.status === "待付款托管" && i.paymentOrderId && (
          <Link href={`/orders/${i.paymentOrderId}/pay`} className="flex-1 min-w-[140px]">
            <Button className="w-full bg-[#FF7A00] hover:bg-[#FF7A00]/90 border-none text-white gap-1">
              <CreditCard className="h-4 w-4"/>立即支付
            </Button>
          </Link>
        )}
        {waitingForOther && (
          <Button variant="outline" disabled className="flex-1 min-w-[140px] text-muted-foreground gap-1">
            <Clock className="h-4 w-4"/>等待对方确认取消
          </Button>
        )}
        {/* 取消申诉中 — 仅提示，无操作按钮 */}
        {inCancelDispute && (
          <Button variant="outline" disabled className="flex-1 min-w-[200px] text-[#FF4D4F] border-[#FF4D4F]/30 gap-1 cursor-default">
            <XCircle className="h-4 w-4"/>取消争议处理中，等待平台裁决
          </Button>
        )}
        {/* V7.8-J2.3: 取消协商中 — 另一方同时显示「同意取消」和「不同意取消/申诉」 */}
        {canConfirmOrDisputeCancel && (
          <>
            <Button variant="outline" onClick={() => setCancelOpen(true)}
              className="flex-1 min-w-[120px] text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-red-50 gap-1">
              <ShieldAlert className="h-4 w-4"/>同意取消
            </Button>
            <Button variant="outline" onClick={() => setDisputeOpen(true)}
              disabled={mutRejectCancel.isPending}
              className="flex-1 min-w-[140px] text-[#FF7A00] border-[#FF7A00]/50 hover:bg-orange-50 gap-1 font-medium">
              <XCircle className="h-4 w-4"/>不同意取消 / 申诉
            </Button>
          </>
        )}
        {canRequestCancel && (
          <Button variant="outline" onClick={() => setCancelOpen(true)}
            disabled={mutRequestCancel.isPending}
            className="flex-1 min-w-[120px] text-destructive border-destructive/30 hover:bg-destructive/5">
            申请取消
          </Button>
        )}
      </div>
    </div>

    {/* V7.6-C2-A: 取消 / 同意取消对话框 */}
    <AlertDialog open={cancelOpen} onOpenChange={(v) => { if (!v) setCancelReason(""); setCancelOpen(v); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {cancelAction === "confirm_cancel" ? "同意对方的取消申请？" : "申请取消订单意向"}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              {cancelAction === "confirm_cancel" ? (
                <p className="text-sm text-muted-foreground">对方申请取消，原因：<b className="text-foreground">{i.cancelReason}</b>。确认后双方同意取消，任务将恢复招募中状态。</p>
              ) : (
                <p className="text-sm text-muted-foreground">提交后进入「取消协商中」状态，需对方确认或申诉后才正式取消或进入仲裁。</p>
              )}
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5"/>
                <span><b>信用提示：</b>频繁取消订单意向会影响账号信用评分，平台将记录此次行为。</span>
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">
                  {cancelAction === "confirm_cancel" ? "补充说明" : "取消原因"} <span className="text-destructive">*</span>
                  <span className="text-xs text-muted-foreground ml-1">（至少 5 个字）</span>
                </label>
                <Textarea
                  placeholder="请说明取消原因，例如：双方沟通后需求变更，重新协商方案。"
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  rows={3}
                  maxLength={200}
                  className="text-sm"
                />
                <div className="text-xs text-muted-foreground text-right mt-1">{cancelReason.length}/200</div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setCancelReason("")}>暂不取消</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-red-600"
            disabled={cancelReason.trim().length < 5 || mutRequestCancel.isPending}
            onClick={() => mutRequestCancel.mutate({ action: cancelAction, reason: cancelReason })}
          >
            {cancelAction === "confirm_cancel" ? "确认取消" : "提交取消申请"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {/* V7.8-J2.3: 不同意取消 / 申诉对话框 */}
    <Dialog open={disputeOpen} onOpenChange={(v) => { if (!v) { setDisputeReason(""); } setDisputeOpen(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#FF4D4F]">
            <XCircle className="h-5 w-5"/>不同意取消 / 提交申诉
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs text-orange-800">
            <b>你不同意取消，这很正常。</b>提交申诉后：
            <ul className="mt-1.5 space-y-0.5 list-disc list-inside">
              <li>订单进入「取消申诉中」状态</li>
              <li>双方均无法单方面取消或结算</li>
              <li>平台将介入审查并作出裁决</li>
              <li>对方申请取消的原因：<b className="text-foreground">「{i.cancelReason ?? "（未填写）"}」</b></li>
            </ul>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              申诉原因 <span className="text-destructive">*</span>
              <span className="text-xs text-muted-foreground ml-1">（至少 5 个字，说明你为什么不同意取消）</span>
            </label>
            <Textarea
              placeholder="例如：我已按约定完成了制作，对方无合理理由单方取消；或：我已投入大量时间，取消会造成损失。"
              value={disputeReason}
              onChange={e => setDisputeReason(e.target.value)}
              rows={4}
              maxLength={500}
              className="text-sm"
            />
            <div className="text-xs text-muted-foreground text-right mt-1">{disputeReason.length}/500</div>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#1677FF]">
            提交后平台会收到通知，通常在 1-3 个工作日内处理。处理结果将通过站内通知告知双方。
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { setDisputeReason(""); setDisputeOpen(false); }}>
            暂不申诉
          </Button>
          <Button
            className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white border-none"
            disabled={disputeReason.trim().length < 5 || mutRejectCancel.isPending}
            onClick={() => mutRejectCancel.mutate({ reason: disputeReason })}
          >
            {mutRejectCancel.isPending ? "提交中..." : "确认提交申诉"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
