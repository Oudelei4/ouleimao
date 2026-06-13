import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Landmark, CreditCard, RefreshCw, ChevronRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_COLOR: Record<string, string> = {
  not_ready: "badge-default",
  pending: "badge-warning",
  processing: "badge-info",
  paid: "badge-success",
  failed: "badge-danger",
  held: "badge-warning",
  cancelled: "badge-default",
};

const PAYOUT_STATUS_COLOR: Record<string, string> = {
  unbound: "badge-default",
  pending: "badge-warning",
  verified: "badge-success",
  abnormal: "badge-danger",
};

function SettlementActionDialog({
  item,
  open,
  onClose,
}: {
  item: any;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [action, setAction] = useState("pending");
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/admin/settlements/${item.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, note }),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error ?? "操作失败");
      }
      return r.json();
    },
    onSuccess: (d) => {
      toast({ title: `已更新为：${d.statusLabel}` });
      qc.invalidateQueries({ queryKey: ["/api/admin/settlements"] });
      onClose();
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>更新结算状态 — 结算 #{item?.id}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="text-sm text-muted-foreground">
            当前状态：<span className="font-medium text-foreground">{item?.statusLabel}</span>
            　金额：<span className="font-bold text-[#FF7A00]">¥{item?.payoutAmountYuan}</span>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex gap-2">
            <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>管理员只能手动标记状态，<strong>不可发起真实打款</strong>。真实打款由系统在真实支付通道接入后自动处理。</span>
          </div>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">等待结算</SelectItem>
              <SelectItem value="not_ready">不满足结算条件</SelectItem>
              <SelectItem value="held">暂缓结算</SelectItem>
              <SelectItem value="failed">结算失败</SelectItem>
              <SelectItem value="cancelled">已取消</SelectItem>
            </SelectContent>
          </Select>
          <Textarea
            placeholder="备注（可选，最多 500 字）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="bg-[#1677FF] text-white hover:bg-[#1677FF]/90"
          >
            {mutation.isPending ? "提交中…" : "确认更新"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PayoutVerifyDialog({
  item,
  open,
  onClose,
}: {
  item: any;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [action, setAction] = useState("verified");
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/admin/payout-accounts/${item.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, note }),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error ?? "操作失败");
      }
      return r.json();
    },
    onSuccess: (d) => {
      toast({ title: `账户已标记为：${d.statusLabel}` });
      qc.invalidateQueries({ queryKey: ["/api/admin/payout-accounts"] });
      onClose();
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>核验收款账户 — #{item?.id}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="text-sm text-muted-foreground space-y-1">
            <div>账户类型：<span className="font-medium">{item?.payoutType === "alipay" ? "支付宝" : "微信"}</span></div>
            <div>账户号：<span className="font-mono font-medium">{item?.account}</span></div>
            <div>真实姓名：<span className="font-medium">{item?.realName}</span></div>
            {item?.phone && <div>手机：<span className="font-medium">{item.phone}</span></div>}
          </div>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="verified">核验通过</SelectItem>
              <SelectItem value="abnormal">标记异常</SelectItem>
              <SelectItem value="pending">待核验</SelectItem>
            </SelectContent>
          </Select>
          <Textarea
            placeholder="备注（可选）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? "提交中…" : "确认核验"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminSettlements() {
  const [location] = useLocation();
  const isPayoutTab = location.includes("payout-accounts");
  const [tab, setTab] = useState<"settlements" | "payout">(isPayoutTab ? "payout" : "settlements");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionItem, setActionItem] = useState<any>(null);
  const [verifyItem, setVerifyItem] = useState<any>(null);
  const { toast } = useToast();

  const { data: statsData } = useQuery<any>({
    queryKey: ["/api/admin/settlement-stats"],
    queryFn: async () => {
      const r = await fetch("/api/admin/settlement-stats", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const { data, isLoading, refetch } = useQuery<any>({
    queryKey: ["/api/admin/settlements", statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "all") params.set("status", statusFilter);
      const r = await fetch(`/api/admin/settlements?${params}`, { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    enabled: tab === "settlements",
  });

  const { data: payoutData, isLoading: payoutLoading, refetch: refetchPayout } = useQuery<any>({
    queryKey: ["/api/admin/payout-accounts"],
    queryFn: async () => {
      const r = await fetch("/api/admin/payout-accounts?limit=100", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    enabled: tab === "payout",
  });

  const stats = statsData?.byStatus ?? {};

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">结算管理</h1>
          <p className="text-xs text-muted-foreground mt-0.5">管理卖家结算记录与收款账户核验。真实打款由系统在支付通道接入后自动处理，管理员仅可标记状态。</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => tab === "settlements" ? refetch() : refetchPayout()}>
          <RefreshCw className="h-3.5 w-3.5 mr-1" />刷新
        </Button>
      </div>

      {/* 统计概览 */}
      {statsData && (
        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
          {Object.entries(statsData.statusLabels as Record<string, string>).map(([k, label]) => (
            <Card key={k} className="cursor-pointer hover:shadow-sm" onClick={() => { setTab("settlements"); setStatusFilter(k); }}>
              <CardContent className="p-3 text-center">
                <p className="text-[11px] text-muted-foreground truncate">{label}</p>
                <p className="text-xl font-bold">{stats[k] ?? 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {statsData && (
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>已结算总额：<strong className="text-[#52C41A]">¥{statsData.totalPayoutYuan}</strong></span>
          <span>已收平台服务费：<strong className="text-[#1677FF]">¥{statsData.totalPlatformFeeYuan}</strong></span>
        </div>
      )}

      {/* Tab 切换 */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setTab("settlements")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "settlements" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <Landmark className="inline h-4 w-4 mr-1.5" />结算记录
        </button>
        <button
          onClick={() => setTab("payout")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "payout" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <CreditCard className="inline h-4 w-4 mr-1.5" />收款账户核验
        </button>
      </div>

      {/* 结算记录 */}
      {tab === "settlements" && (
        <div className="space-y-3">
          <div className="flex gap-2 items-center flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 h-8 text-sm">
                <SelectValue placeholder="筛选状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="not_ready">不满足条件</SelectItem>
                <SelectItem value="pending">等待结算</SelectItem>
                <SelectItem value="processing">处理中</SelectItem>
                <SelectItem value="paid">已结算</SelectItem>
                <SelectItem value="failed">失败</SelectItem>
                <SelectItem value="held">暂缓</SelectItem>
                <SelectItem value="cancelled">已取消</SelectItem>
              </SelectContent>
            </Select>
            {data && <span className="text-xs text-muted-foreground">共 {data.total} 条</span>}
          </div>

          {isLoading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : !data?.items?.length ? (
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">暂无结算记录。订单完成后，系统将自动生成结算单。</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {data.items.map((item: any) => (
                <Card key={item.id} className="hover:shadow-sm transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs text-muted-foreground">结算 #{item.id}</span>
                          <Badge className={STATUS_COLOR[item.status] ?? "badge-default"}>{item.statusLabel}</Badge>
                          {item.retryCount > 0 && <Badge className="badge-warning text-xs">重试 {item.retryCount} 次</Badge>}
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground">订单 #{item.orderId}</span>
                          <span className="mx-2 text-muted-foreground">·</span>
                          <span className="font-medium">{item.sellerNickname ?? `user#${item.sellerId}`}</span>
                          <span className="text-muted-foreground text-xs ml-1">(卖家)</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span>应付：<strong className="text-[#FF7A00] text-sm">¥{item.payoutAmountYuan}</strong></span>
                          <span>实收：¥{item.grossAmountYuan}</span>
                          <span>平台费：¥{item.platformFeeYuan}</span>
                          {item.paidAt && <span>结算时间：{new Date(item.paidAt).toLocaleDateString("zh-CN")}</span>}
                        </div>
                        {item.failReason && (
                          <p className="text-xs text-[#FF4D4F]">失败原因：{item.failReason}</p>
                        )}
                        {item.adminNote && (
                          <p className="text-xs text-muted-foreground">备注：{item.adminNote}</p>
                        )}
                      </div>
                      <div className="flex gap-2 items-start shrink-0">
                        {item.status !== "paid" && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setActionItem(item)}>
                            更新状态 <ChevronRight className="h-3 w-3 ml-0.5" />
                          </Button>
                        )}
                        {item.status === "paid" && (
                          <CheckCircle2 className="h-4 w-4 text-[#52C41A] mt-0.5" />
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 收款账户核验 */}
      {tab === "payout" && (
        <div className="space-y-3">
          {payoutLoading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : !payoutData?.items?.length ? (
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">暂无收款账户申请。卖家在服务方中心绑定账户后将显示在这里。</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {payoutData.items.map((item: any) => (
                <Card key={item.id} className="hover:shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">账户 #{item.id}</span>
                          <Badge className={PAYOUT_STATUS_COLOR[item.status] ?? "badge-default"}>{item.statusLabel}</Badge>
                          <Badge className="badge-default text-xs">{item.payoutType === "alipay" ? "支付宝" : "微信"}</Badge>
                        </div>
                        <div className="text-sm font-medium">{item.userNickname ?? `user#${item.userId}`}</div>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          <div>账户号：<span className="font-mono">{item.account}</span></div>
                          <div>真实姓名：{item.realName}{item.phone && ` · ${item.phone}`}</div>
                          <div>申请时间：{new Date(item.createdAt).toLocaleDateString("zh-CN")}</div>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" className="h-7 text-xs shrink-0" onClick={() => setVerifyItem(item)}>
                        核验 <ChevronRight className="h-3 w-3 ml-0.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {actionItem && (
        <SettlementActionDialog item={actionItem} open={!!actionItem} onClose={() => setActionItem(null)} />
      )}
      {verifyItem && (
        <PayoutVerifyDialog item={verifyItem} open={!!verifyItem} onClose={() => setVerifyItem(null)} />
      )}
    </div>
  );
}
