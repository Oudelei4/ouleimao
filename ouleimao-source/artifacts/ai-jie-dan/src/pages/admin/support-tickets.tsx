import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Headphones } from "lucide-react";

const STATUS_TABS = [
  { v: "all", label: "全部" },
  { v: "pending", label: "待处理" },
  { v: "processing", label: "处理中" },
  { v: "resolved", label: "已解决" },
  { v: "closed", label: "已关闭" },
];
const TYPES = ["全部", "账号问题", "发布问题", "投稿活动", "内容审核", "交易沟通", "上传问题", "举报补充", "其他问题"];

const STATUS_COLOR: Record<string, string> = {
  pending: "badge-warning",
  processing: "badge-info",
  resolved: "badge-success",
  closed: "badge-default",
};

export default function AdminSupportTickets() {
  const [status, setStatus] = useState<string>("pending");
  const [type, setType] = useState<string>("全部");
  const [editing, setEditing] = useState<number | null>(null);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/support-tickets", status, type],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (type !== "全部") params.set("type", type);
      const r = await fetch(`/api/admin/support-tickets${params.toString() ? `?${params}` : ""}`, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const mut = useMutation({
    mutationFn: async ({ id, patch }: { id: number; patch: any }) => {
      const r = await fetch(`/api/admin/support-tickets/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已更新" });
      setEditing(null); setReply(""); setNote("");
      qc.invalidateQueries({ queryKey: ["/api/admin/support-tickets"] });
    },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Headphones className="h-6 w-6 text-[#FF7A00]" />客服工单
        </h1>
        <p className="text-muted-foreground text-sm">来自 /support/contact 的用户工单，按时间倒序</p>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_TABS.map(t => (
            <button key={t.v} onClick={() => setStatus(t.v)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${status === t.v ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TYPES.map(t => (
            <button key={t} onClick={() => setType(t)}
              className={`px-3 py-1 rounded-full text-xs whitespace-nowrap border transition-colors ${type === t ? "bg-[#1677FF] text-white border-[#1677FF]" : "border-border text-muted-foreground hover:border-[#1677FF]/40"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground text-sm">加载中…</div>
      ) : items.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground text-sm">暂无工单</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map(it => (
            <Card key={it.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="badge-info text-xs">{it.type}</Badge>
                    <Badge className={`text-xs ${STATUS_COLOR[it.status] ?? "badge-default"}`}>{it.statusLabel}</Badge>
                    <span className="text-xs text-muted-foreground">#{it.id} · {it.userNickname}（uid {it.userId}）</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(it.createdAt).toLocaleString("zh-CN")}</span>
                </div>
                <div className="text-sm font-bold mb-1.5">{it.title}</div>
                <div className="text-xs text-foreground whitespace-pre-line leading-relaxed mb-2">{it.content}</div>
                <div className="text-[11px] text-muted-foreground space-y-0.5 mb-2">
                  {it.contact && <div>联系方式：{it.contact}</div>}
                  {it.relatedType && <div>关联：{it.relatedType}{it.relatedId ? ` #${it.relatedId}` : ""}</div>}
                  {it.pageUrl && <div className="break-all">来源页：{it.pageUrl}</div>}
                </div>
                {it.media && it.media.length > 0 && (
                  <div className="flex gap-2 flex-wrap mb-2">
                    {it.media.map((m: any) => (
                      m.kind === "image"
                        ? <a key={m.id} href={m.mediaUrl} target="_blank" rel="noopener noreferrer"><img src={m.mediaUrl} alt="" className="w-20 h-20 object-cover rounded border" /></a>
                        : <a key={m.id} href={m.mediaUrl} target="_blank" rel="noopener noreferrer" className="w-20 h-20 bg-black/70 rounded border flex items-center justify-center text-white text-xs">视频</a>
                    ))}
                  </div>
                )}
                {it.adminReply && (
                  <div className="bg-[#F5F9FF] border border-[#D4E6FF] rounded-xl p-3 mb-2">
                    <div className="text-[11px] font-bold text-[#1F4FA8] mb-1">已回复</div>
                    <div className="text-xs whitespace-pre-line leading-relaxed">{it.adminReply}</div>
                  </div>
                )}
                {it.adminNote && (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-2 text-[11px] text-gray-600 mb-2">
                    内部备注：{it.adminNote}
                  </div>
                )}

                {editing === it.id ? (
                  <div className="space-y-2 pt-2 border-t">
                    <Textarea placeholder="回复用户（会在用户的『我的客服记录』展示）" value={reply} onChange={e => setReply(e.target.value)} className="text-sm min-h-[80px]" />
                    <Textarea placeholder="内部备注（仅管理员可见）" value={note} onChange={e => setNote(e.target.value)} className="text-sm min-h-[60px]" />
                    <div className="flex gap-2 flex-wrap">
                      <Button size="sm" onClick={() => mut.mutate({ id: it.id, patch: { status: "processing", adminReply: reply || undefined, adminNote: note || undefined } })}>标记处理中 + 保存</Button>
                      <Button size="sm" className="text-white border-none" style={{ background: "#52C41A" }} onClick={() => mut.mutate({ id: it.id, patch: { status: "resolved", adminReply: reply || undefined, adminNote: note || undefined } })}>标记已解决 + 回复</Button>
                      <Button size="sm" variant="outline" onClick={() => mut.mutate({ id: it.id, patch: { status: "closed", adminReply: reply || undefined, adminNote: note || undefined } })}>关闭</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(null); setReply(""); setNote(""); }}>取消</Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => { setEditing(it.id); setReply(it.adminReply || ""); setNote(it.adminNote || ""); }}>处理 / 回复</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
