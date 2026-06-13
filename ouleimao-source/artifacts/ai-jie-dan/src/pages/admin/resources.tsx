import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const TABS = [
  { v: "pending", label: "待审核" },
  { v: "approved", label: "已通过" },
  { v: "hidden", label: "已隐藏" },
  { v: "", label: "全部" },
];

export default function AdminResources() {
  const [tab, setTab] = useState("pending");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/resources", tab],
    queryFn: async () => {
      const r = await fetch(`/api/admin/resources${tab ? `?status=${tab}` : ""}`, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const m = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: any }) => {
      const r = await fetch(`/api/admin/resources/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || "操作失败"); }
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/resources"] });
      toast({ title: "已更新" });
      setEditingId(null);
      setNote("");
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold mb-1">资料模板审核</h1>
        <p className="text-xs text-muted-foreground">所有创作者发布的资料都会先进入待审核，通过后才在前台展示</p>
      </div>

      <div className="flex gap-2 border-b pb-2">
        {TABS.map(t => (
          <button key={t.v} onClick={() => setTab(t.v)}
            className={`px-3 py-1.5 rounded-md text-sm ${tab === t.v ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:bg-muted"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      ) : data.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">没有数据</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {data.map(r => (
            <Card key={r.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#F0F0F0", color: "#555" }}>{r.resourceType}</Badge>
                      <Badge className="text-[10px] px-1.5 h-4">{r.status}</Badge>
                      {r.isOfficialExample && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#E6F4FF", color: "#1677FF" }}>官方示例</Badge>}
                      {r.isHomeRecommended && <Badge className="text-[10px] px-1.5 h-4 badge-warning">首页推荐</Badge>}
                      {r.isOneYuan && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#FF7A00", color: "#fff" }}>¥1</Badge>}
                    </div>
                    <div className="font-bold text-sm">{r.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">@{r.ownerNickname} · {new Date(r.createdAt).toLocaleString("zh-CN")}</div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground mb-2 leading-relaxed">{r.summary}</div>
                {r.suitableFor && <div className="text-xs mb-2"><span className="text-muted-foreground">适合：</span>{r.suitableFor}</div>}
                {r.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {r.tags.map((t: string) => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">#{t}</span>
                    ))}
                  </div>
                )}
                {r.content && (
                  <details className="text-xs mb-2">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">查看正文</summary>
                    <div className="mt-2 p-2 bg-muted rounded whitespace-pre-wrap">{r.content}</div>
                  </details>
                )}
                {r.resourceLinks?.length > 0 && (
                  <div className="text-xs mb-2">
                    <div className="text-muted-foreground mb-1">链接：</div>
                    {r.resourceLinks.map((l: string, i: number) => (
                      <a key={i} href={l} target="_blank" rel="noopener noreferrer"
                        className="block text-[#1677FF] hover:underline break-all">{l}</a>
                    ))}
                  </div>
                )}
                {r.auditNote && <div className="text-[11px] bg-yellow-50 p-2 rounded mb-2">已有备注：{r.auditNote}</div>}

                {editingId === r.id ? (
                  <div className="space-y-2 pt-2 border-t">
                    <Input placeholder="审核备注（可选）" value={note} onChange={e => setNote(e.target.value)} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" className="text-white" style={{ background: "#52C41A" }}
                        onClick={() => m.mutate({ id: r.id, body: { action: "approve", auditNote: note } })}>通过</Button>
                      <Button size="sm" variant="outline"
                        onClick={() => m.mutate({ id: r.id, body: { action: "hide", auditNote: note } })}>隐藏</Button>
                      <Button size="sm" variant="outline"
                        onClick={() => m.mutate({ id: r.id, body: { action: "pending", auditNote: note } })}>打回待审</Button>
                      <Button size="sm" variant="outline"
                        onClick={() => m.mutate({ id: r.id, body: { isOfficialExample: !r.isOfficialExample } })}>
                        {r.isOfficialExample ? "取消官方示例" : "标官方示例"}
                      </Button>
                      <Button size="sm" variant="outline"
                        onClick={() => m.mutate({ id: r.id, body: { isHomeRecommended: !r.isHomeRecommended } })}>
                        {r.isHomeRecommended ? "取消首页" : "首页推荐"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setNote(""); }}>取消</Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" className="mt-1" onClick={() => { setEditingId(r.id); setNote(r.auditNote || ""); }}>
                    审核操作
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
