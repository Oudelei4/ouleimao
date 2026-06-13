import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare } from "lucide-react";

const STATUS_TABS = ["全部", "待处理", "处理中", "已处理", "已关闭"];
const STATUS_COLOR: Record<string, string> = {
  "待处理": "badge-warning", "处理中": "badge-info",
  "已处理": "badge-success", "已关闭": "badge-default",
};

export default function AdminFeedbacks() {
  const [tab, setTab] = useState("待处理");
  const [editing, setEditing] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/feedbacks", tab],
    queryFn: async () => {
      const url = tab === "全部" ? "/api/admin/feedbacks" : `/api/admin/feedbacks?status=${encodeURIComponent(tab)}`;
      const r = await fetch(url, { credentials: "include" });
      return r.json();
    },
  });

  const mut = useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: number; status?: string; adminNote?: string }) => {
      const r = await fetch(`/api/admin/feedbacks/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已更新" });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["/api/admin/feedbacks"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><MessageSquare className="h-6 w-6 text-primary"/>用户反馈</h1>
        <p className="text-muted-foreground text-sm">来自 /feedback 的真实用户反馈，按时间倒序</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${tab === t ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
            {t}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground text-sm">加载中…</div>
      ) : items.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground text-sm">{tab === "全部" ? "暂无反馈" : `暂无${tab}反馈`}</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map(it => (
            <Card key={it.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="badge-info text-xs">{it.type}</Badge>
                    <Badge className={`text-xs ${STATUS_COLOR[it.status] ?? "badge-default"}`}>{it.status}</Badge>
                    <span className="text-xs text-muted-foreground">#{it.id} · {it.userNickname}</span>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">{new Date(it.createdAt).toLocaleString("zh-CN")}</span>
                </div>
                <p className="text-sm leading-relaxed mb-2 whitespace-pre-wrap">{it.content}</p>
                {it.contact && <p className="text-xs text-muted-foreground mb-1">联系方式：{it.contact}</p>}
                {it.relatedPage && <p className="text-xs text-muted-foreground mb-1">页面：{it.relatedPage}</p>}
                {it.adminNote && <div className="mt-2 p-2 rounded bg-muted/50 text-xs text-muted-foreground">备注：{it.adminNote}</div>}

                {editing === it.id ? (
                  <div className="mt-3 space-y-2">
                    <Textarea placeholder="处理备注（可选）" value={note} onChange={e => setNote(e.target.value)} rows={2} />
                    <div className="flex gap-2 flex-wrap">
                      {["处理中", "已处理", "已关闭"].map(s => (
                        <Button key={s} size="sm" variant="outline" onClick={() => mut.mutate({ id: it.id, status: s, adminNote: note })}>
                          标记为{s}
                        </Button>
                      ))}
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(null); setNote(""); }}>取消</Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" variant="outline" onClick={() => { setEditing(it.id); setNote(it.adminNote ?? ""); }}>处理</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
