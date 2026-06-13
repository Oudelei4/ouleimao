import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Image as ImageIcon, Video, FileText, EyeOff, Eye, ExternalLink,
  Link2, Link2Off, AlertCircle,
} from "lucide-react";

function fmt(n: number) {
  if (!n || n < 1024) return `${n ?? 0} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

type Association = {
  contentType: "task" | "post" | "service" | "resource" | "work";
  contentId: number;
  contentTitle: string;
  contentStatus: string;
  isHidden: boolean;
  isDeleted: boolean;
  authorName: string;
  authorId: number;
  frontendUrl: string;
};

const CT_LABELS: Record<string, string> = {
  task: "需求", post: "圈子", service: "服务", resource: "1元", work: "作品",
};
const CT_COLORS: Record<string, string> = {
  task: "bg-blue-100 text-blue-700",
  post: "bg-orange-100 text-orange-700",
  service: "bg-indigo-100 text-indigo-700",
  resource: "bg-purple-100 text-purple-700",
  work: "bg-pink-100 text-pink-700",
};

function AssocSummary({ assocs }: { assocs?: Association[] }) {
  if (!assocs) return null;
  if (!assocs.length) {
    return (
      <span className="inline-flex items-center gap-0.5 text-muted-foreground text-[10px]">
        <Link2Off className="h-3 w-3" /> 未关联
      </span>
    );
  }
  if (assocs.length > 1) {
    return (
      <span className="inline-flex items-center gap-0.5 text-orange-600 text-[10px]">
        <AlertCircle className="h-3 w-3" /> {assocs.length} 个引用
      </span>
    );
  }
  const a = assocs[0]!;
  return (
    <span className="inline-flex items-center gap-1 text-[10px]">
      <span className={`px-1 py-0.5 rounded text-[9px] font-medium ${CT_COLORS[a.contentType] ?? "bg-gray-100 text-gray-600"}`}>
        {CT_LABELS[a.contentType] ?? a.contentType}
      </span>
      {a.isDeleted ? (
        <span className="text-muted-foreground line-through">{a.contentTitle}</span>
      ) : a.isHidden ? (
        <span className="text-muted-foreground">{a.contentTitle}（已隐藏）</span>
      ) : (
        <a
          href={a.frontendUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#1677FF] hover:underline inline-flex items-center gap-0.5"
        >
          {a.contentTitle}
          <ExternalLink className="h-2.5 w-2.5" />
        </a>
      )}
    </span>
  );
}

export default function AdminMedia() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (kind) params.set("kind", kind);
  params.set("page", String(page));
  const url = `/api/admin/media?${params.toString()}`;

  const { data, isLoading } = useQuery<any>({
    queryKey: [url],
    queryFn: async () => {
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const actM = useMutation({
    mutationFn: async ({ id, action, reason }: { id: number; action: "hide" | "restore"; reason?: string }) => {
      const r = await fetch(`/api/admin/media/${id}/${action}`, {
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

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><ImageIcon className="h-6 w-6 text-primary" />媒体管理</h1>
        <p className="text-muted-foreground text-sm">所有用户上传媒体真实数据；隐藏不会物理删除文件</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="总媒体数" value={data?.total ?? 0} sub={`今日 +${data?.todayCount ?? 0}`} />
        <StatCard label="总占用" value={fmt(data?.totalBytes ?? 0)} sub="所有 active+hidden" />
        {(data?.byKind ?? []).map((k: any) => (
          <StatCard key={k.kind} label={`${k.kind === "image" ? "图片" : k.kind === "video" ? "视频" : "文件"} (${k.kind})`} value={k.count} sub={fmt(Number(k.bytes ?? 0))} />
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <label className="text-xs text-muted-foreground">状态</label>
              <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="block text-sm border rounded h-9 px-2">
                <option value="">全部</option>
                <option value="active">active</option>
                <option value="hidden">hidden</option>
                <option value="deleted">deleted</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">类型</label>
              <select value={kind} onChange={e => { setKind(e.target.value); setPage(1); }} className="block text-sm border rounded h-9 px-2">
                <option value="">全部</option>
                <option value="image">image</option>
                <option value="video">video</option>
                <option value="file">file</option>
              </select>
            </div>
            <Button variant="outline" onClick={() => { setStatus(""); setKind(""); setPage(1); }}>重置</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b text-sm font-semibold">大文件 Top 10</div>
          <div className="divide-y">
            {(data?.largest ?? []).map((m: any) => (
              <div key={m.id} className="px-4 py-2 flex items-center gap-3 text-xs">
                {m.kind === "image" ? <ImageIcon className="h-3.5 w-3.5 shrink-0" /> : m.kind === "video" ? <Video className="h-3.5 w-3.5 shrink-0" /> : <FileText className="h-3.5 w-3.5 shrink-0" />}
                <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline truncate flex-1 inline-flex items-center gap-1">{m.mediaUrl} <ExternalLink className="h-3 w-3 shrink-0" /></a>
                <Badge className="badge-default text-[10px]">{m.kind}</Badge>
                <span className="font-mono text-muted-foreground w-20 text-right">{fmt(m.sizeBytes ?? 0)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="divide-y">
        {isLoading ? <div className="p-5 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          : items.length === 0 ? <div className="p-12 text-center text-muted-foreground text-sm">暂无媒体</div>
          : items.map((m: any) => (
          <div key={m.id} className="p-3 flex items-start gap-3 text-xs">
            {/* 缩略图 */}
            <div className="w-12 h-12 shrink-0 rounded overflow-hidden bg-muted flex items-center justify-center">
              {m.kind === "image"
                ? <img src={m.mediaUrl} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                : m.kind === "video" ? <Video className="h-6 w-6 text-muted-foreground" />
                : <FileText className="h-6 w-6 text-muted-foreground" />}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="badge-default text-[10px]">{m.kind}</Badge>
                <Badge className={m.status === "active" ? "badge-success text-[10px]" : m.status === "hidden" ? "badge-warning text-[10px]" : "badge-danger text-[10px]"}>{m.status}</Badge>
                <span className="font-mono text-muted-foreground">{fmt(m.sizeBytes ?? 0)}</span>
                {m.ownerId ? (
                  <Link href={`~/profile/${m.ownerId}`} className="text-primary hover:underline">{m.ownerNickname} #{m.ownerId}</Link>
                ) : <span className="text-muted-foreground">匿名</span>}
                <span className="text-muted-foreground ml-auto">{new Date(m.createdAt).toLocaleString("zh-CN")}</span>
              </div>
              {/* 来源 + 关联 */}
              <div className="flex items-center gap-2 flex-wrap">
                {m.sourcePage && <span className="text-muted-foreground">场景: {m.sourcePage}</span>}
                <span className="inline-flex items-center gap-1">
                  <Link2 className="h-3 w-3 text-muted-foreground" />
                  <AssocSummary assocs={m.associations} />
                </span>
              </div>
              <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline truncate block mt-0.5" title={m.mediaUrl}>{m.mediaUrl}</a>
            </div>
            <div className="flex gap-1 shrink-0">
              {m.status === "active" ? (
                <Button size="sm" variant="outline" onClick={() => { const r = prompt("隐藏原因（可选）") ?? ""; actM.mutate({ id: m.id, action: "hide", reason: r }); }} disabled={actM.isPending}>
                  <EyeOff className="h-3.5 w-3.5 mr-1" />隐藏
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => actM.mutate({ id: m.id, action: "restore" })} disabled={actM.isPending}>
                  <Eye className="h-3.5 w-3.5 mr-1" />恢复
                </Button>
              )}
            </div>
          </div>
        ))}
      </Card>
      <p className="text-[11px] text-muted-foreground">隐藏只改 status，文件保留。物理删除请通过对象存储后台或运维脚本完成。</p>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: any; sub?: string }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold mt-1">{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
    </CardContent></Card>
  );
}
