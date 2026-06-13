import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, Search, EyeOff, Eye, Trash2, ExternalLink } from "lucide-react";

export default function AdminComments() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: "", q: "" });

  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  params.set("page", String(page));
  const url = `/api/admin/comments?${params.toString()}`;

  const { data, isLoading } = useQuery<any>({
    queryKey: [url],
    queryFn: async () => {
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const actM = useMutation({
    mutationFn: async ({ id, action, reason }: { id: number; action: "hide" | "unhide" | "delete"; reason?: string }) => {
      const r = await fetch(`/api/admin/comments/${id}/${action}`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason ?? "" }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [url] }),
    onError: (e: any) => alert(e.message),
  });

  const onHide = (id: number) => { const r = prompt("隐藏原因（可选）") ?? ""; actM.mutate({ id, action: "hide", reason: r }); };
  const onDelete = (id: number) => { if (confirm("软删除该评论？前台显示「该评论已删除」。后台仍可见记录。")) actM.mutate({ id, action: "delete", reason: "" }); };

  const items = data?.comments ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 30;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const apply = () => { setFilters({ status, q }); setPage(1); };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><MessageSquare className="h-6 w-6 text-primary" />评论管理</h1>
        <p className="text-muted-foreground text-sm">圈子帖子评论真实数据，可隐藏 / 恢复 / 软删，操作落 audit_logs</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <label className="text-xs text-muted-foreground">状态</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="block w-full text-sm border rounded h-9 px-2">
                <option value="">全部</option>
                <option value="active">正常</option>
                <option value="hidden">已隐藏</option>
                <option value="deleted">已删除</option>
              </select>
            </div>
            <div className="flex-1 min-w-[200px]"><label className="text-xs text-muted-foreground">关键词</label><Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜评论内容" /></div>
            <Button onClick={apply}><Search className="h-3.5 w-3.5 mr-1" />筛选</Button>
            <Button variant="outline" onClick={() => { setStatus(""); setQ(""); setFilters({ status: "", q: "" }); setPage(1); }}>重置</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="divide-y">
        {isLoading ? (
          <div className="p-5 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm">暂无符合条件的评论</div>
        ) : items.map((c: any) => (
          <div key={c.id} className="p-4">
            <div className="flex items-center gap-2 mb-1 text-xs text-muted-foreground flex-wrap">
              <Link href={`~/profile/${c.userId}`} className="text-primary hover:underline">{c.userNickname} #{c.userId}</Link>
              <span>评论于</span>
              <Link href={`~/circle/${c.postId}`} className="text-primary hover:underline inline-flex items-center gap-0.5">{c.postTitle} <ExternalLink className="h-3 w-3" /></Link>
              {c.isHidden && <Badge className="badge-warning text-[10px]">已隐藏</Badge>}
              {c.isDeleted && <Badge className="badge-danger text-[10px]">已删除</Badge>}
              <span className="ml-auto">{new Date(c.createdAt).toLocaleString("zh-CN")}</span>
            </div>
            <div className={`text-sm rounded px-3 py-2 mb-2 ${c.isDeleted ? "text-muted-foreground italic" : ""} ${c.isHidden ? "bg-amber-50" : "bg-muted/40"}`}>
              {c.content}
            </div>
            <div className="flex gap-2 text-xs">
              {c.isHidden ? (
                <Button size="sm" variant="outline" onClick={() => actM.mutate({ id: c.id, action: "unhide" })} disabled={actM.isPending}><Eye className="h-3.5 w-3.5 mr-1" />恢复</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => onHide(c.id)} disabled={actM.isPending || c.isDeleted}><EyeOff className="h-3.5 w-3.5 mr-1" />隐藏</Button>
              )}
              <Button size="sm" variant="outline" className="text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-[#FFF1F0]" onClick={() => onDelete(c.id)} disabled={actM.isPending || c.isDeleted}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />删除
              </Button>
            </div>
          </div>
        ))}
        <div className="p-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>共 {total} 条 · 第 {page}/{totalPages} 页</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
