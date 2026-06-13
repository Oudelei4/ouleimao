import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle } from "lucide-react";

const FOLLOW_OPTIONS = ["待跟进", "已联系", "沟通中", "已生成意向", "已关闭"];
const STATUS_OPTIONS = ["待确认方案", "待付款托管", "已取消", "已转为正式订单"];

export default function AdminLeads() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("全部");

  const { data: leads = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/leads"],
    queryFn: async () => { const r = await fetch("/api/admin/leads", { credentials: "include" }); return r.ok ? r.json() : []; },
  });

  const mutPatch = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: any }) => {
      const r = await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error("操作失败");
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/leads"] });
      toast({ title: "已更新", description: "操作日志已写入 audit_logs" });
    },
    onError: () => toast({ title: "失败", variant: "destructive" }),
  });

  const filtered = filter === "全部" ? leads : leads.filter(l => l.followStatus === filter);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold mb-1">交易线索跟进</h1>
        <p className="text-xs text-muted-foreground">所有订单意向的真实状态。所有写操作会自动记入 audit_logs。</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {["全部", ...FOLLOW_OPTIONS].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-all ${filter === f ? "border-[#1677FF] bg-blue-50 text-[#1677FF] font-medium" : "bg-white"}`}>
            {f} {f !== "全部" && <span className="text-muted-foreground">({leads.filter(l => l.followStatus === f).length})</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full"/>)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="text-center py-16 text-sm text-muted-foreground">暂无线索</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(l => (
            <Card key={l.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3 flex-wrap gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge className="badge-info text-xs">意向 #{l.id}</Badge>
                      <Badge className="badge-default text-xs">{l.status}</Badge>
                      <Badge className="badge-warning text-xs">{l.followStatus}</Badge>
                      {l.highRiskCount > 0 && <Badge className="badge-danger text-xs gap-0.5"><AlertCircle className="h-3 w-3"/>{l.highRiskCount} 条高风险</Badge>}
                      <span className="text-[10px] text-muted-foreground">{new Date(l.createdAt).toLocaleString("zh-CN")}</span>
                    </div>
                    <h3 className="font-semibold text-sm mb-1">{l.title}</h3>
                    <div className="text-xs text-muted-foreground">
                      买家 <strong>{l.buyerNickname}</strong>(信用 {l.buyerCreditScore}) → 创作者 <strong>{l.creatorNickname}</strong>(信用 {l.creatorCreditScore})
                      <span className="mx-2">·</span>
                      ¥{l.amount} · {l.period}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-x-1">
                    <Link href={`/tasks/${l.taskId}`}><Button variant="outline" size="sm" className="h-7 text-xs">需求</Button></Link>
                    {l.conversationId && <Link href={`/messages/${l.conversationId}`}><Button variant="outline" size="sm" className="h-7 text-xs">私信</Button></Link>}
                  </div>
                </div>

                {l.proposalDescription && (
                  <div className="text-xs text-muted-foreground bg-muted/30 rounded p-2 mb-3 line-clamp-2">
                    方案：{l.proposalDescription}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <select className="text-xs border rounded px-2 py-1.5"
                    value={l.followStatus}
                    onChange={e => mutPatch.mutate({ id: l.id, body: { followStatus: e.target.value } })}>
                    {FOLLOW_OPTIONS.map(s => <option key={s} value={s}>跟进 → {s}</option>)}
                  </select>
                  <select className="text-xs border rounded px-2 py-1.5"
                    value={l.status}
                    onChange={e => mutPatch.mutate({ id: l.id, body: { status: e.target.value } })}>
                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>状态 → {s}</option>)}
                  </select>
                  <Textarea
                    placeholder="管理员备注（保存后自动记入操作日志）"
                    defaultValue={l.adminNote || ""}
                    onBlur={e => {
                      if (e.target.value !== (l.adminNote || "")) {
                        mutPatch.mutate({ id: l.id, body: { adminNote: e.target.value } });
                      }
                    }}
                    rows={1}
                    className="text-xs min-h-[34px]"
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
