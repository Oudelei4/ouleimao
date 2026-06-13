import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Megaphone, Plus, Pencil, Trash2, Send, Eye } from "lucide-react";

type Ann = {
  id: number; title: string; content: string;
  kind: "normal" | "warn" | "festival";
  pinned: boolean; popup: boolean; alsoNotify: boolean;
  status: "draft" | "published" | "closed";
  startAt: string | null; endAt: string | null;
  createdAt: string; updatedAt: string;
};

const empty = {
  title: "", content: "", kind: "normal" as const,
  pinned: false, popup: false, alsoNotify: false,
  status: "draft" as const, startAt: "", endAt: "",
};

export default function AdminAnnouncements() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Partial<Ann> & typeof empty | null>(null);

  const { data = [], isLoading } = useQuery<Ann[]>({
    queryKey: ["/api/admin/announcements"],
    queryFn: async () => {
      const r = await fetch("/api/admin/announcements", { credentials: "include" });
      if (!r.ok) throw new Error("加载失败"); return r.json();
    },
  });

  const save = useMutation({
    mutationFn: async (payload: any) => {
      const isNew = !payload.id;
      const url = isNew ? "/api/admin/announcements" : `/api/admin/announcements/${payload.id}`;
      const r = await fetch(url, {
        method: isNew ? "POST" : "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          startAt: payload.startAt || null, endAt: payload.endAt || null,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "保存失败");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] }); setEditing(null); toast({ title: "已保存" }); },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/admin/announcements/${id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error || "删除失败");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] }); toast({ title: "已删除" }); },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold flex items-center gap-2"><Megaphone className="h-5 w-5 text-primary" />公告管理</h1>
        <Button size="sm" onClick={() => setEditing({ ...empty })}><Plus className="h-3.5 w-3.5 mr-1" />新建公告</Button>
      </div>

      {editing && (
        <Card className="border-primary/40">
          <CardContent className="p-4 space-y-3">
            <div className="text-sm font-bold">{(editing as any).id ? `编辑公告 #${(editing as any).id}` : "新建公告"}</div>
            <Input placeholder="标题（≤80 字）" value={editing.title} onChange={e => setEditing({ ...editing!, title: e.target.value })} />
            <Textarea placeholder="正文（≤2000 字）" rows={4} value={editing.content} onChange={e => setEditing({ ...editing!, content: e.target.value })} />
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="text-xs">类型：
                <select className="ml-1 border rounded px-2 py-1 text-xs" value={editing.kind} onChange={e => setEditing({ ...editing!, kind: e.target.value as any })}>
                  <option value="normal">普通</option><option value="warn">警示（红）</option><option value="festival">节日（黄）</option>
                </select>
              </label>
              <label className="text-xs">状态：
                <select className="ml-1 border rounded px-2 py-1 text-xs" value={editing.status} onChange={e => setEditing({ ...editing!, status: e.target.value as any })}>
                  <option value="draft">草稿</option><option value="published">已发布</option><option value="closed">已下架</option>
                </select>
              </label>
              <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={editing.pinned} onChange={e => setEditing({ ...editing!, pinned: e.target.checked })} />置顶</label>
              <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={editing.popup} onChange={e => setEditing({ ...editing!, popup: e.target.checked })} />首次访问弹窗</label>
              <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={editing.alsoNotify} onChange={e => setEditing({ ...editing!, alsoNotify: e.target.checked })} />同步站内信（仅新建）</label>
            </div>
            <div className="flex gap-3 text-xs">
              <label>生效时间 <Input type="datetime-local" value={editing.startAt ? editing.startAt.slice(0, 16) : ""} onChange={e => setEditing({ ...editing!, startAt: e.target.value })} /></label>
              <label>失效时间 <Input type="datetime-local" value={editing.endAt ? editing.endAt.slice(0, 16) : ""} onChange={e => setEditing({ ...editing!, endAt: e.target.value })} /></label>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => save.mutate(editing)} disabled={save.isPending}><Send className="h-3.5 w-3.5 mr-1" />保存</Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(null)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? <p className="text-sm text-muted-foreground">加载中…</p> : data.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">还没有公告，点击右上角「新建公告」开始</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {data.map(a => (
            <Card key={a.id}><CardContent className="p-3">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className={a.status === "published" ? "badge-success" : a.status === "draft" ? "badge-warning" : "badge-default"}>{a.status}</Badge>
                <Badge className="badge-default">{a.kind}</Badge>
                {a.pinned && <Badge className="badge-info">置顶</Badge>}
                {a.popup && <Badge className="badge-info">弹窗</Badge>}
                <span className="ml-auto text-[10px] text-muted-foreground">更新于 {new Date(a.updatedAt).toLocaleString("zh-CN")}</span>
              </div>
              <p className="font-medium text-sm">{a.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{a.content}</p>
              <div className="text-[11px] text-muted-foreground mt-1">
                {a.startAt ? `生效 ${new Date(a.startAt).toLocaleString("zh-CN")}` : "立即生效"}
                {" · "}
                {a.endAt ? `失效 ${new Date(a.endAt).toLocaleString("zh-CN")}` : "长期"}
              </div>
              <div className="flex gap-1.5 mt-2">
                <Button size="sm" variant="outline" onClick={() => setEditing({
                  id: a.id, title: a.title, content: a.content, kind: a.kind,
                  pinned: a.pinned, popup: a.popup, alsoNotify: a.alsoNotify,
                  status: a.status, startAt: a.startAt ?? "", endAt: a.endAt ?? "",
                } as any)}><Pencil className="h-3.5 w-3.5 mr-1" />编辑</Button>
                {a.status !== "published" && <Button size="sm" variant="outline" onClick={() => save.mutate({ id: a.id, status: "published" })}><Eye className="h-3.5 w-3.5 mr-1" />发布</Button>}
                {a.status === "published" && <Button size="sm" variant="outline" onClick={() => save.mutate({ id: a.id, status: "closed" })}>下架</Button>}
                <Button size="sm" variant="outline" className="text-[#FF4D4F] border-[#FF4D4F]/40" onClick={() => { if (confirm("删除该公告？")) del.mutate(a.id); }}><Trash2 className="h-3.5 w-3.5 mr-1" />删除</Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
  );
}
