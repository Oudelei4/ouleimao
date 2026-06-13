import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus } from "lucide-react";

const CONTACT_STATUS = ["未联系", "已联系需求方", "已联系服务方", "双方已对接", "已成单", "未成单"];
const STATUS_COLORS: Record<string, string> = {
  "未联系": "badge-default",
  "已联系需求方": "badge-info",
  "已联系服务方": "badge-info",
  "双方已对接": "badge-warning",
  "已成单": "badge-success",
  "未成单": "badge-danger",
};

export default function AdminMatchmaking() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [newForm, setNewForm] = useState({ submissionId: "", providerId: "", note: "", contactStatus: "未联系" });
  const [editId, setEditId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editResult, setEditResult] = useState("");

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["admin-matchmaking"],
    queryFn: async () => {
      const r = await fetch("/api/admin/matchmaking");
      return r.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/matchmaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: newForm.submissionId ? parseInt(newForm.submissionId) : null,
          providerId: newForm.providerId ? parseInt(newForm.providerId) : null,
          note: newForm.note,
          contactStatus: newForm.contactStatus,
        }),
      });
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "撮合记录已创建" });
      setShowAdd(false);
      setNewForm({ submissionId: "", providerId: "", note: "", contactStatus: "未联系" });
      qc.invalidateQueries({ queryKey: ["admin-matchmaking"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, contactStatus, result }: { id: number; contactStatus: string; result: string }) => {
      const r = await fetch(`/api/admin/matchmaking/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactStatus, result }),
      });
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已更新" });
      setEditId(null);
      qc.invalidateQueries({ queryKey: ["admin-matchmaking"] });
    },
  });

  const formatDate = (d: string) => new Date(d).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">人工撮合记录</h2>
          <p className="text-sm text-muted-foreground mt-1">记录每次撮合的进展，追踪线索转化</p>
        </div>
        <Button className="gap-2" onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4" /> 新增撮合记录
        </Button>
      </div>

      {showAdd && (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardContent className="p-5 space-y-4">
            <h3 className="font-semibold text-sm">新增撮合记录</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-1 block">需求编号（#ID）</label>
                <Input placeholder="如：1" value={newForm.submissionId} onChange={e => setNewForm(f => ({ ...f, submissionId: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">服务方申请编号（#ID）</label>
                <Input placeholder="如：2" value={newForm.providerId} onChange={e => setNewForm(f => ({ ...f, providerId: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">联系状态</label>
              <Select value={newForm.contactStatus} onValueChange={v => setNewForm(f => ({ ...f, contactStatus: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTACT_STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">跟进备注</label>
              <Textarea placeholder="记录沟通进展、双方反馈、注意事项等..." value={newForm.note} onChange={e => setNewForm(f => ({ ...f, note: e.target.value }))} rows={3} />
            </div>
            <div className="flex gap-2">
              <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>创建记录</Button>
              <Button variant="outline" onClick={() => setShowAdd(false)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="text-center py-20 text-muted-foreground">加载中...</div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center text-muted-foreground">
            <p className="mb-3">暂无撮合记录</p>
            <Button variant="outline" onClick={() => setShowAdd(true)}>创建第一条撮合记录</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {records.map((r: any) => (
            <Card key={r.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-mono text-xs text-muted-foreground">#{r.id}</span>
                      <Badge className={`text-xs ${STATUS_COLORS[r.contactStatus] ?? "badge-default"}`}>{r.contactStatus}</Badge>
                      {r.submissionId && <span className="text-xs border rounded px-2 py-0.5">需求#{r.submissionId}</span>}
                      {r.providerId && <span className="text-xs border rounded px-2 py-0.5">服务方#{r.providerId}</span>}
                    </div>
                    {r.note && <div className="text-sm mb-2">{r.note}</div>}
                    {r.result && (
                      <div className="text-xs bg-muted rounded p-2 mb-2">结果：{r.result}</div>
                    )}
                    <div className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</div>
                  </div>
                  <div className="shrink-0">
                    {editId === r.id ? (
                      <div className="space-y-2 w-48">
                        <Select value={editStatus} onValueChange={setEditStatus}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CONTACT_STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Input className="h-8 text-xs" placeholder="结果说明" value={editResult} onChange={e => setEditResult(e.target.value)} />
                        <div className="flex gap-2">
                          <Button size="sm" className="flex-1 h-7 text-xs" onClick={() => updateMutation.mutate({ id: r.id, contactStatus: editStatus, result: editResult })}>保存</Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditId(null)}>取消</Button>
                        </div>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" className="text-xs" onClick={() => { setEditId(r.id); setEditStatus(r.contactStatus); setEditResult(r.result ?? ""); }}>
                        更新进展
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
