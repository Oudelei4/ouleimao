import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle } from "lucide-react";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";

const STATUS_OPTIONS = ["全部", "待审核", "已通过", "已拒绝"];
const STATUS_COLORS: Record<string, string> = {
  "待审核": "badge-warning",
  "已通过": "badge-success",
  "已拒绝": "badge-danger",
};

export default function AdminProviders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("全部");
  const [editId, setEditId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editNote, setEditNote] = useState("");

  const { data: providers = [], isLoading } = useQuery({
    queryKey: ["admin-providers", statusFilter],
    queryFn: async () => {
      const qs = statusFilter !== "全部" ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const r = await fetch(`/api/admin/provider-applications${qs}`);
      return r.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: number; status: string; adminNote: string }) => {
      const r = await fetch(`/api/admin/provider-applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote }),
      });
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已更新" });
      setEditId(null);
      qc.invalidateQueries({ queryKey: ["admin-providers"] });
    },
  });

  const quickApprove = (id: number) => updateMutation.mutate({ id, status: "已通过", adminNote: "审核通过" });
  const quickReject = (id: number) => updateMutation.mutate({ id, status: "已拒绝", adminNote: "不符合入驻要求" });

  const formatDate = (d: string) => new Date(d).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">服务方入驻申请</h2>
          <p className="text-sm text-muted-foreground mt-1">审核服务方入驻申请，通过后对外展示</p>
        </div>
        <div className="flex gap-2">
          {STATUS_OPTIONS.map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${statusFilter === s ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-muted-foreground">加载中...</div>
      ) : providers.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">暂无入驻申请</div>
      ) : (
        <div className="space-y-4">
          {providers.map((p: any) => (
            <Card key={p.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-bold">#{p.id}</span>
                      <Badge className={`text-xs ${STATUS_COLORS[p.status] ?? "badge-default"}`}>{p.status}</Badge>
                      <Badge variant="outline" className="text-xs">{p.teamOrIndividual === "team" ? "团队" : "个人"}</Badge>
                      <AcceptStatusBadge value={p.acceptStatus} />
                      {p.supportVideo && <Badge className="badge-info text-xs">支持AI视频</Badge>}
                      {p.supportLongVideo && <Badge className="badge-info text-xs">长视频</Badge>}
                      {p.willingDeposit && <Badge className="badge-success text-xs">愿意缴保证金</Badge>}
                    </div>
                    <div className="font-bold text-base mb-1">{p.nickname}</div>
                    {p.selfIntro && <div className="text-sm text-muted-foreground mb-3">{p.selfIntro}</div>}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div className="text-xs">
                        <span className="text-muted-foreground">常用工具：</span>
                        <span>{p.aiTools}</span>
                      </div>
                      {(p.priceMin || p.priceMax) && (
                        <div className="text-xs">
                          <span className="text-muted-foreground">报价范围：</span>
                          <span>¥{p.priceMin ?? "?"} — ¥{p.priceMax ?? "?"}</span>
                        </div>
                      )}
                      {p.expertise?.length > 0 && (
                        <div className="text-xs">
                          <span className="text-muted-foreground">擅长：</span>
                          <span>{p.expertise.join("、")}</span>
                        </div>
                      )}
                      {p.taskTypes?.length > 0 && (
                        <div className="text-xs">
                          <span className="text-muted-foreground">可接类型：</span>
                          <span>{p.taskTypes.join("、")}</span>
                        </div>
                      )}
                    </div>
                    <div className="bg-muted/50 rounded-lg p-3 text-xs space-y-1 mb-3">
                      <div className="font-medium text-foreground mb-1">联系方式</div>
                      {p.contactWechat && <div>微信：<span className="font-mono text-foreground">{p.contactWechat}</span></div>}
                      {p.contactPhone && <div>手机：<span className="font-mono text-foreground">{p.contactPhone}</span></div>}
                      {p.contactEmail && <div>邮箱：<span className="font-mono text-foreground">{p.contactEmail}</span></div>}
                    </div>
                    <div className="text-xs text-muted-foreground mb-1">作品链接：{p.portfolioLinks}</div>
                    {p.adminNote && (
                      <div className="mt-2 text-xs bg-yellow-50 border border-yellow-200 rounded p-2 text-yellow-800">
                        备注：{p.adminNote}
                      </div>
                    )}
                    <div className="mt-2 text-xs text-muted-foreground">申请时间：{formatDate(p.createdAt)}</div>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    {p.status === "待审核" && (
                      <>
                        <Button size="sm" className="gap-1 text-xs bg-success hover:bg-success/90 text-white border-none" onClick={() => quickApprove(p.id)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> 快速通过
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1 text-xs text-destructive border-destructive/50 hover:bg-destructive/5" onClick={() => quickReject(p.id)}>
                          <XCircle className="h-3.5 w-3.5" /> 拒绝
                        </Button>
                      </>
                    )}
                    {editId === p.id ? (
                      <div className="space-y-2 w-48">
                        <Select value={editStatus} onValueChange={setEditStatus}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {["待审核", "已通过", "已拒绝"].map(st => (
                              <SelectItem key={st} value={st}>{st}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Textarea placeholder="备注..." value={editNote} onChange={e => setEditNote(e.target.value)} rows={2} className="text-xs" />
                        <div className="flex gap-2">
                          <Button size="sm" className="flex-1 h-7 text-xs" onClick={() => updateMutation.mutate({ id: p.id, status: editStatus, adminNote: editNote })}>保存</Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditId(null)}>取消</Button>
                        </div>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" className="text-xs" onClick={() => { setEditId(p.id); setEditStatus(p.status); setEditNote(p.adminNote ?? ""); }}>
                        详细操作
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
