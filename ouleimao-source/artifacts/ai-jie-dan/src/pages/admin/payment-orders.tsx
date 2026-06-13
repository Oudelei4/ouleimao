import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Receipt, AlertTriangle, CreditCard, Eye, ChevronDown, ChevronUp } from "lucide-react";

const PAY_BADGE: Record<string, string> = {
  unpaid: "badge-warning", paid: "badge-success", refunded: "badge-default",
  cancelled: "badge-default", failed: "badge-danger", pending: "badge-info",
};
const ESCROW_BADGE: Record<string, string> = {
  not_started: "badge-default", holding: "badge-info", released: "badge-success",
  disputed: "badge-danger", refunded: "badge-default",
};

const PAY_LABEL: Record<string, string> = {
  unpaid: "未付款", paid: "已付款", refunded: "已退款",
  cancelled: "已取消", failed: "付款失败", pending: "付款中",
};
const ESCROW_LABEL: Record<string, string> = {
  not_started: "未开始", holding: "托管中", working: "服务中",
  delivered: "已交付", released: "已完成", disputed: "纠纷中", refunded: "已退款",
};

// ─── 详情弹窗 ─────────────────────────────────────────────────────────────────
function PaymentOrderDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const [expandAttempt, setExpandAttempt] = useState<number | null>(null);

  const { data: detail, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/payment-orders", id],
    queryFn: async () => {
      const r = await fetch(`/api/admin/payment-orders/${id}`, { credentials: "include" });
      if (!r.ok) throw new Error("加载失败");
      return r.json();
    },
    enabled: !!id,
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#FF7A00]" />
            支付订单 #{id} 详情
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : !detail ? (
          <p className="text-muted-foreground text-sm text-center py-8">加载失败</p>
        ) : (
          <div className="space-y-4 text-sm">
            {/* 基本信息 */}
            <div className="rounded border p-3 space-y-2 bg-muted/20">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">基本信息</p>
              <Row label="订单 ID" value={`#${detail.id}`} />
              <Row label="买家" value={`${detail.buyerNickname ?? detail.buyerHandle ?? `user#${detail.buyerId}`}`} />
              <Row label="服务方" value={`${detail.sellerNickname ?? detail.sellerHandle ?? `user#${detail.providerId}`}`} />
              <Row label="金额" value={<span className="font-bold text-[#FF7A00]">¥{detail.amountYuan}</span>} />
              <Row label="支付渠道" value={detail.paymentChannel !== "none" ? detail.paymentChannel : "未选择"} />
              <Row label="支付状态" value={<Badge className={PAY_BADGE[detail.paymentStatus] ?? "badge-default"}>{PAY_LABEL[detail.paymentStatus] ?? detail.paymentStatus}</Badge>} />
              <Row label="托管状态" value={<Badge className={ESCROW_BADGE[detail.escrowStatus] ?? "badge-default"}>{ESCROW_LABEL[detail.escrowStatus] ?? detail.escrowStatus}</Badge>} />
              {detail.isMockPayment && <Row label="测试标记" value={<Badge className="bg-gray-200 text-gray-700">内测 mock</Badge>} />}
              {detail.refundStatus && detail.refundStatus !== "none" && (
                <Row label="退款状态" value={<Badge className="badge-warning">{detail.refundStatus}</Badge>} />
              )}
              <Row label="结算状态" value={detail.settlementStatus ?? "—"} />
              <Row label="创建时间" value={new Date(detail.createdAt).toLocaleString("zh-CN")} />
              {detail.paidAt && <Row label="付款时间" value={new Date(detail.paidAt).toLocaleString("zh-CN")} />}
            </div>

            {/* 流水号 */}
            <div className="rounded border p-3 space-y-2 bg-muted/20">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">流水号</p>
              <Row label="outTradeNo" value={<code className="text-xs break-all">{detail.outTradeNo ?? "—"}</code>} />
              <Row label="第三方 tradeNo" value={<code className="text-xs break-all">{detail.thirdPartyTradeNo ?? "—"}</code>} />
            </div>

            {/* payment_attempts 时间线 */}
            <div className="rounded border p-3 space-y-2">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">
                支付尝试记录（{detail.paymentAttempts?.length ?? 0} 条）
              </p>
              {(!detail.paymentAttempts || detail.paymentAttempts.length === 0) ? (
                <p className="text-xs text-muted-foreground">暂无尝试记录</p>
              ) : detail.paymentAttempts.map((a: any) => (
                <div key={a.id} className="border rounded p-2 space-y-1 bg-white">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground">attempt#{a.id}</span>
                      <Badge className={a.status === "success" ? "badge-success" : a.status === "pending" ? "badge-info" : "badge-default"}>
                        {a.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{a.channel}</span>
                    </div>
                    <button
                      className="text-xs text-[#1677FF] flex items-center gap-0.5"
                      onClick={() => setExpandAttempt(expandAttempt === a.id ? null : a.id)}
                    >
                      {expandAttempt === a.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      {expandAttempt === a.id ? "收起" : "展开"}
                    </button>
                  </div>
                  <Row label="outTradeNo" value={<code className="text-[10px] break-all">{a.outTradeNo ?? "—"}</code>} />
                  <Row label="第三方 tradeNo" value={<code className="text-[10px] break-all">{a.thirdPartyTradeNo ?? "—"}</code>} />
                  <Row label="金额" value={`¥${a.amountYuan}`} />
                  <Row label="创建" value={new Date(a.createdAt).toLocaleString("zh-CN")} />
                  {a.paidAt && <Row label="成功时间" value={new Date(a.paidAt).toLocaleString("zh-CN")} />}
                  {expandAttempt === a.id && (
                    <div className="mt-2 space-y-1 border-t pt-1">
                      {a.rawNotify && (
                        <div>
                          <p className="text-[10px] text-muted-foreground">notify 原始报文</p>
                          <pre className="text-[10px] bg-muted p-1 rounded overflow-x-auto max-h-24 whitespace-pre-wrap break-all">{
                            typeof a.rawNotify === "string" ? a.rawNotify : JSON.stringify(a.rawNotify, null, 2)
                          }</pre>
                        </div>
                      )}
                      {a.rawQuery && (
                        <div>
                          <p className="text-[10px] text-muted-foreground">query 同步结果</p>
                          <pre className="text-[10px] bg-muted p-1 rounded overflow-x-auto max-h-24 whitespace-pre-wrap break-all">{
                            typeof a.rawQuery === "string" ? a.rawQuery : JSON.stringify(a.rawQuery, null, 2)
                          }</pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 操作日志链接 */}
            <div className="text-xs text-muted-foreground border-t pt-2">
              如需查看完整操作审计，请前往
              <a href={`/admin/audit-logs?q=payment_order`} className="text-[#1677FF] underline ml-1">操作日志</a>
              搜索 payment_order #{id}。
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 justify-between">
      <span className="text-xs text-muted-foreground shrink-0 w-28">{label}</span>
      <span className="text-xs text-right break-all">{value}</span>
    </div>
  );
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────
export default function AdminPaymentOrders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/payment-orders", page],
    queryFn: async () => {
      const r = await fetch(`/api/admin/payment-orders?page=${page}&pageSize=${pageSize}`, { credentials: "include" });
      return r.json();
    },
  });

  const items: any[] = data?.items ?? [];
  const total: number = data?.total ?? 0;
  const totalPages: number = data?.totalPages ?? 1;

  const mockPay = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/admin/payment-orders/${id}/mock-pay`, { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error ?? "失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已标记内测模拟付款", description: "订单进入 mock 托管流程" });
      qc.invalidateQueries({ queryKey: ["/api/admin/payment-orders"] });
      setConfirmId(null);
    },
    onError: (e: Error) => { toast({ title: "操作失败", description: e.message, variant: "destructive" }); setConfirmId(null); },
  });

  const pagination = (
    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
      <span>共 {total} 条 · 第 {page}/{totalPages} 页</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-9">上一页</Button>
        <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="h-9">下一页</Button>
      </div>
    </div>
  );

  const pageHeader = (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Receipt className="h-5 w-5 text-[#FF7A00]" />支付订单管理</h1>
        <p className="text-xs text-muted-foreground mt-1">管理员仅可标记模拟状态，所有动作写入操作日志。真实支付已接入支付宝 H5。</p>
      </div>
      <Card className="border-[#FFD21E] bg-[#FFFBE6]">
        <CardContent className="p-3 flex items-start gap-2 text-xs">
          <AlertTriangle className="h-3.5 w-3.5 text-[#FF7A00] shrink-0 mt-0.5" />
          <span><strong>真实打款 / 退款一律禁用。</strong>管理员仅可处理退款仲裁状态记录，不允许真实资金操作。</span>
        </CardContent>
      </Card>
    </div>
  );

  const skeletons = (
    <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>
  );

  const empty = (
    <Card><CardContent className="py-16 text-center text-muted-foreground text-sm">暂无支付订单</CardContent></Card>
  );

  return (
    <div className="space-y-4">
      {pageHeader}

      {/* ─── 手机端卡片（< md）──────────────────────────────────────────────── */}
      <div className="md:hidden space-y-2">
        {isLoading ? skeletons : items.length === 0 ? empty : items.map((po: any) => (
          <Card key={po.id} className="overflow-hidden">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-mono text-muted-foreground">订单 #{po.id}</span>
                <div className="flex gap-1 flex-wrap">
                  <Badge className={PAY_BADGE[po.paymentStatus] ?? "badge-default"}>
                    {PAY_LABEL[po.paymentStatus] ?? po.paymentStatus}
                  </Badge>
                  <Badge className={ESCROW_BADGE[po.escrowStatus] ?? "badge-default"}>
                    {ESCROW_LABEL[po.escrowStatus] ?? po.escrowStatus}
                  </Badge>
                  {po.isMockPayment && <Badge className="bg-gray-200 text-gray-700 text-xs">内测</Badge>}
                </div>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#FF7A00] text-lg">¥{po.amountYuan}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {po.buyerNickname} → {po.providerNickname}
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground shrink-0">
                  <p>{po.paymentChannel !== "none" ? po.paymentChannel : "未选择"}</p>
                  {po.refundStatus && po.refundStatus !== "none" && (
                    <Badge className="badge-warning text-[10px] mt-0.5">{po.refundStatus}</Badge>
                  )}
                </div>
              </div>

              {po.outTradeNo && (
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  流水号：{po.outTradeNo}
                </p>
              )}

              <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                <span className="text-[11px] text-muted-foreground">
                  {new Date(po.createdAt).toLocaleDateString("zh-CN")}
                  {po.settlementStatus && <span className="ml-2">结算：{po.settlementStatus}</span>}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="h-9 text-xs"
                    onClick={() => setDetailId(po.id)}>
                    <Eye className="h-3.5 w-3.5 mr-1" />查看详情
                  </Button>
                  {po.paymentStatus === "unpaid" && (
                    <Button size="sm" variant="outline" className="h-9 text-xs"
                      onClick={() => setConfirmId(po.id)}>
                      内测模拟
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {items.length > 0 && pagination}
      </div>

      {/* ─── 桌面端表格（>= md）────────────────────────────────────────────── */}
      <Card className="hidden md:block">
        {isLoading ? (
          <div className="p-6 space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">暂无支付订单</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>买家 / 服务方</TableHead>
                <TableHead>金额</TableHead>
                <TableHead>支付</TableHead>
                <TableHead>托管</TableHead>
                <TableHead>退款</TableHead>
                <TableHead>结算</TableHead>
                <TableHead>方式</TableHead>
                <TableHead>Mock</TableHead>
                <TableHead>创建</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((po: any) => (
                <TableRow key={po.id}>
                  <TableCell className="font-mono text-xs">#{po.id}</TableCell>
                  <TableCell className="text-xs">
                    <div>{po.buyerNickname}</div>
                    <div className="text-muted-foreground">→ {po.providerNickname}</div>
                  </TableCell>
                  <TableCell className="font-bold text-[#FF7A00]">¥{po.amountYuan}</TableCell>
                  <TableCell><Badge className={PAY_BADGE[po.paymentStatus] ?? "badge-default"}>{po.paymentStatus}</Badge></TableCell>
                  <TableCell><Badge className={ESCROW_BADGE[po.escrowStatus] ?? "badge-default"}>{po.escrowStatus}</Badge></TableCell>
                  <TableCell>{po.refundStatus !== "none" ? <Badge className="badge-warning">{po.refundStatus}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                  <TableCell><Badge className="badge-default">{po.settlementStatus}</Badge></TableCell>
                  <TableCell className="text-xs">{po.paymentChannel}</TableCell>
                  <TableCell>{po.isMockPayment ? <Badge className="bg-gray-200 text-gray-700">mock</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(po.createdAt).toLocaleString("zh-CN")}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="text-xs h-7"
                        onClick={() => setDetailId(po.id)}>
                        详情
                      </Button>
                      {po.paymentStatus === "unpaid" && (
                        <Button size="sm" variant="outline" className="text-xs h-7"
                          onClick={() => setConfirmId(po.id)}>内测模拟付款</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!isLoading && items.length > 0 && (
          <div className="p-3 border-t">{pagination}</div>
        )}
      </Card>

      {/* ─── 详情弹窗 ─────────────────────────────────────────────────────────── */}
      {detailId !== null && (
        <PaymentOrderDetail id={detailId} onClose={() => setDetailId(null)} />
      )}

      {/* ─── 内测模拟确认弹窗 ─────────────────────────────────────────────────── */}
      <AlertDialog open={confirmId !== null} onOpenChange={(o) => !o && setConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>标记为内测模拟付款？</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 text-sm">
              <div>此操作仅用于内测状态演示：</div>
              <ul className="list-disc list-inside text-xs space-y-0.5 text-muted-foreground">
                <li>订单 paymentStatus 置为 paid，托管 holding，并打 <code>mock</code> 标记</li>
                <li><b>不会</b>真实扣款、不会通知支付通道、不会真实给服务方打款</li>
                <li>买卖双方会收到「内测模拟付款」站内通知</li>
                <li>操作写入审计日志</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={mockPay.isPending}
              onClick={(e) => { e.preventDefault(); confirmId && mockPay.mutate(confirmId); }}
              className="bg-[#FF7A00] hover:bg-orange-600 min-h-[44px]"
            >{mockPay.isPending ? "处理中…" : "确认模拟付款"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
