import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Play, Clock } from "lucide-react";
import { Link } from "wouter";

type Action = "processing" | "approve" | "reject" | "resolved" | "hold_settlement" | "support_buyer" | "support_provider" | "require_negotiation" | "close_dispute";

const ACTION_LABEL: Record<Action, { label: string; color: string }> = {
  processing:          { label: "标记处理中",    color: "border-[#1677FF] bg-blue-50 text-[#1677FF]" },
  approve:             { label: "同意退款",       color: "border-[#52C41A] bg-green-50 text-green-700" },
  reject:              { label: "驳回退款",       color: "border-gray-400 bg-gray-50 text-gray-600" },
  resolved:            { label: "标记协商完成",   color: "border-[#52C41A] bg-green-50 text-green-700" },
  hold_settlement:     { label: "暂缓结算",       color: "border-[#FF7A00] bg-orange-50 text-[#FF7A00]" },
  support_buyer:       { label: "裁决支持买家",   color: "border-[#52C41A] bg-green-50 text-green-700" },
  support_provider:    { label: "裁决支持服务方", color: "border-[#1677FF] bg-blue-50 text-[#1677FF]" },
  require_negotiation: { label: "要求双方协商",   color: "border-gray-400 bg-gray-50 text-gray-600" },
  close_dispute:       { label: "关闭纠纷",       color: "border-gray-400 bg-gray-50 text-gray-600" },
};

function fmtDate(ts: string | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

const ESCROW_LABEL: Record<string, string> = {
  not_started: "待开始", working: "制作中", delivered: "待确认",
  released: "已完成", disputed: "纠纷中", refunded: "已退款",
};

export default function AdminArbitrations() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<number | null>(null);
  const [action, setAction] = useState<Action>("processing");
  const [note, setNote] = useState("");

  const { data: cases = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/payment-arbitrations"],
    queryFn: async () => {
      const r = await fetch("/api/admin/payment-arbitrations", { credentials: "include" });
      return r.json();
    },
  });

  const submit = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/admin/payment-orders/${openId}/refund-action`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: `已${ACTION_LABEL[action].label}`, description: "双方已收到通知" });
      qc.invalidateQueries({ queryKey: ["/api/admin/payment-arbitrations"] });
      setOpenId(null); setNote("");
    },
    onError: (e: Error) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  const runAutoConfirm = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/payment-orders/run-auto-confirm", {
        method: "POST", credentials: "include",
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "失败");
      return r.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "自动确认完成", description: `确认 ${data.confirmed?.length ?? 0} 个，跳过 ${data.skipped ?? 0} 个` });
      qc.invalidateQueries({ queryKey: ["/api/admin/payment-arbitrations"] });
    },
    onError: (e: Error) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  const openCase = cases.find(c => c.id === openId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-[#FF4D4F]" />仲裁中心
          </h1>
          <p className="text-muted-foreground text-sm">{cases.length} 个退款 / 纠纷案件 · 当前未接真实退款，所有裁决仅记录状态。</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-2 border-[#1677FF]/40 text-[#1677FF] hover:bg-blue-50"
          disabled={runAutoConfirm.isPending}
          onClick={() => runAutoConfirm.mutate()}
        >
          <Play className="h-3.5 w-3.5" />
          {runAutoConfirm.isPending ? "执行中…" : "触发自动确认"}
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : cases.length === 0 ? (
        <Card>
          <div className="py-20 text-center text-muted-foreground">
            <AlertTriangle className="mx-auto h-12 w-12 mb-4 opacity-30" />
            <p>暂无仲裁案件</p>
          </div>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>订单标题</TableHead>
                <TableHead>双方</TableHead>
                <TableHead>金额</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>纠纷原因</TableHead>
                <TableHead>确认截止</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cases.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs">
                    <Link href={`/orders/${c.id}`} className="text-[#1677FF] hover:underline">#{c.id}</Link>
                  </TableCell>
                  <TableCell className="text-xs max-w-[140px]">
                    <div className="truncate font-medium">{c.title}</div>
                    {c.isMockPayment && <Badge className="bg-gray-200 text-gray-600 text-[10px] mt-0.5">mock</Badge>}
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    <div className="text-[#1677FF]">{c.buyerNickname}</div>
                    <div className="text-muted-foreground">→ {c.providerNickname}</div>
                  </TableCell>
                  <TableCell className="font-bold text-[#FF7A00] whitespace-nowrap">¥{c.amountYuan}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge className={c.escrowStatus === "disputed" ? "badge-danger" : "badge-warning"}>
                        {ESCROW_LABEL[c.escrowStatus] ?? c.escrowStatus}
                      </Badge>
                      {c.refundStatus && c.refundStatus !== "none" && (
                        <Badge className="badge-warning text-[10px]">{c.refundStatus}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs max-w-[160px]">
                    <div className="font-medium truncate">{c.refundReason ?? "—"}</div>
                    {c.refundDetail && <div className="text-muted-foreground line-clamp-2">{c.refundDetail}</div>}
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {c.confirmDeadlineAt ? (
                      <div className="flex items-center gap-1 text-[#FF7A00]">
                        <Clock className="h-3 w-3" />
                        {fmtDate(c.confirmDeadlineAt)}
                      </div>
                    ) : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" onClick={() => { setOpenId(c.id); setAction("processing"); setNote(""); }}>处理</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <AlertDialog open={openId !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>处理仲裁 #{openId}</AlertDialogTitle>
            {openCase && (
              <div className="text-xs text-muted-foreground bg-gray-50 rounded p-2 mt-1">
                订单：{openCase.title} · 买家：{openCase.buyerNickname} · 服务方：{openCase.providerNickname} · ¥{openCase.amountYuan}
              </div>
            )}
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm mt-2">
                <div>
                  <div className="text-xs font-medium text-foreground mb-2">选择处理动作</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.entries(ACTION_LABEL) as [Action, { label: string; color: string }][]).map(([a, { label, color }]) => (
                      <button key={a} onClick={() => setAction(a)}
                        className={`text-xs py-2 px-2 rounded border text-left transition-colors ${action === a ? color + " font-medium" : "border-input hover:bg-gray-50"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
                  placeholder="处理说明（可选，≤500 字）" />
                <div className="text-[11px] text-muted-foreground border-t pt-2">
                  提示：「同意退款」「裁决支持买家」<b>不</b>会触发真实退款，仅记录状态。「暂缓结算」会将结算单状态改为 held。
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={submit.isPending}
              onClick={(e) => { e.preventDefault(); submit.mutate(); }}
              className="bg-[#1677FF] hover:bg-blue-600"
            >{submit.isPending ? "提交中…" : `确认${ACTION_LABEL[action].label}`}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
