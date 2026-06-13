import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Image as ImageIcon, Video, FileText, ExternalLink,
  EyeOff, Eye, CheckCircle, XCircle, AlertCircle,
  ChevronLeft, ChevronRight, Link2, Link2Off,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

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

type MediaItem = {
  id: number;
  mediaUrl: string;
  kind: "image" | "video" | "file";
  mimeType: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  ownerId: number | null;
  ownerNickname: string;
  sourcePage: string | null;
  status: string;
  moderationStatus: string;
  moderationReason: string | null;
  createdAt: string;
  associations: Association[];
};

type ListResponse = { items: MediaItem[]; total: number; page: number; pageSize: number };

const CONTENT_TYPE_LABELS: Record<string, string> = {
  task: "AI需求", post: "圈子帖子", service: "服务包", resource: "资源库", work: "作品橱窗",
};
const CONTENT_TYPE_COLORS: Record<string, string> = {
  task: "bg-blue-100 text-blue-700",
  post: "bg-orange-100 text-orange-700",
  service: "bg-indigo-100 text-indigo-700",
  resource: "bg-purple-100 text-purple-700",
  work: "bg-pink-100 text-pink-700",
};

function fmt(n: number | null) {
  if (!n || n < 1024) return `${n ?? 0} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function ModBadge({ status }: { status: string }) {
  if (status === "safe") return <span className="badge-success text-[10px]">已通过</span>;
  if (status === "rejected") return <span className="badge-danger text-[10px]">已驳回</span>;
  if (status === "review") return <span className="badge-warning text-[10px]">待人工审核</span>;
  if (status === "pending") return <span className="badge-info text-[10px]">待审核</span>;
  return <span className="badge-default text-[10px]">{status}</span>;
}

function AssociationList({ assocs }: { assocs: Association[] }) {
  if (!assocs.length) {
    return (
      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Link2Off className="h-3 w-3" />
        未找到关联内容
      </div>
    );
  }
  return (
    <div className="space-y-1">
      {assocs.map((a, i) => (
        <div key={i} className="flex items-center gap-1.5 text-[11px] flex-wrap">
          <span className={`text-[9px] px-1 py-0.5 rounded font-medium ${CONTENT_TYPE_COLORS[a.contentType] ?? "bg-gray-100 text-gray-600"}`}>
            {CONTENT_TYPE_LABELS[a.contentType] ?? a.contentType}
          </span>
          {a.isDeleted ? (
            <span className="text-muted-foreground line-through">{a.contentTitle}</span>
          ) : a.isHidden ? (
            <span className="text-muted-foreground">{a.contentTitle} <span className="text-yellow-600">（已隐藏）</span></span>
          ) : (
            <a
              href={a.frontendUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1677FF] hover:underline flex items-center gap-0.5"
            >
              {a.contentTitle}
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          <span className="text-muted-foreground">by {a.authorName}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdminMediaReviews() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [modFilter, setModFilter] = useState("all");
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const params = new URLSearchParams({ page: String(page) });
  if (statusFilter !== "all") params.set("status", statusFilter);
  if (kindFilter !== "all") params.set("kind", kindFilter);
  if (modFilter !== "all") params.set("modStatus", modFilter);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["admin-media-reviews", statusFilter, kindFilter, modFilter, page],
    queryFn: async () => {
      const r = await fetch(`/api/admin/media-reviews?${params}`, { credentials: "include" });
      if (!r.ok) throw new Error("获取失败");
      return r.json();
    },
    staleTime: 15_000,
  });

  const hideMut = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "hide" | "restore" }) => {
      const r = await fetch(`/api/admin/media/${id}/${action}`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!r.ok) throw new Error("操作失败");
    },
    onSuccess: () => { toast({ title: "操作成功" }); qc.invalidateQueries({ queryKey: ["admin-media-reviews"] }); },
    onError: () => toast({ title: "操作失败", variant: "destructive" }),
  });

  const modMut = useMutation({
    mutationFn: async ({ id, action, reason }: { id: number; action: "approve" | "reject"; reason?: string }) => {
      const r = await fetch(`/api/admin/media-reviews/${id}/moderate`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      if (!r.ok) throw new Error("操作失败");
    },
    onSuccess: (_, v) => {
      toast({ title: v.action === "approve" ? "已标记通过" : "已驳回" });
      qc.invalidateQueries({ queryKey: ["admin-media-reviews"] });
    },
    onError: () => toast({ title: "操作失败", variant: "destructive" }),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 24;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Link2 className="h-6 w-6 text-primary" />媒体关联审核
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">每张图片精准追溯来源内容 · approve/reject 写审计日志</p>
      </div>

      {/* 筛选行 */}
      <div className="flex flex-wrap gap-2">
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="active">active</SelectItem>
            <SelectItem value="hidden">hidden</SelectItem>
          </SelectContent>
        </Select>
        <Select value={kindFilter} onValueChange={v => { setKindFilter(v); setPage(1); }}>
          <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部类型</SelectItem>
            <SelectItem value="image">图片</SelectItem>
            <SelectItem value="video">视频</SelectItem>
            <SelectItem value="file">文件</SelectItem>
          </SelectContent>
        </Select>
        <Select value={modFilter} onValueChange={v => { setModFilter(v); setPage(1); }}>
          <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部审核态</SelectItem>
            <SelectItem value="pending">待审核</SelectItem>
            <SelectItem value="review">人工审核</SelectItem>
            <SelectItem value="safe">已通过</SelectItem>
            <SelectItem value="rejected">已驳回</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto text-xs text-muted-foreground self-center">共 {total} 条</span>
      </div>

      {/* 列表 */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">加载中…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">暂无媒体</div>
          ) : (
            <div className="divide-y">
              {items.map(m => (
                <MediaReviewRow
                  key={m.id}
                  item={m}
                  onHide={() => hideMut.mutate({ id: m.id, action: "hide" })}
                  onRestore={() => hideMut.mutate({ id: m.id, action: "restore" })}
                  onApprove={() => modMut.mutate({ id: m.id, action: "approve" })}
                  onReject={(reason) => modMut.mutate({ id: m.id, action: "reject", reason })}
                  loading={hideMut.isPending || modMut.isPending}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground">{page} / {totalPages}</span>
          <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

function MediaReviewRow({
  item, onHide, onRestore, onApprove, onReject, loading,
}: {
  item: MediaItem;
  onHide: () => void;
  onRestore: () => void;
  onApprove: () => void;
  onReject: (reason?: string) => void;
  loading: boolean;
}) {
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  return (
    <div className="p-3 hover:bg-muted/20 transition-colors">
      <div className="flex items-start gap-3">
        {/* 缩略图 */}
        <div className="w-16 h-16 shrink-0 rounded overflow-hidden bg-muted flex items-center justify-center border">
          {item.kind === "image" ? (
            <img
              src={item.mediaUrl}
              alt=""
              className="w-full h-full object-cover"
              onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          ) : item.kind === "video" ? (
            <Video className="h-6 w-6 text-muted-foreground" />
          ) : (
            <FileText className="h-6 w-6 text-muted-foreground" />
          )}
        </div>

        {/* 主内容 */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* 第一行：基础信息 */}
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            <span className="font-medium text-foreground">#{item.id}</span>
            <span className="badge-default text-[10px]">{item.kind}</span>
            <ModBadge status={item.moderationStatus} />
            {item.status !== "active" && (
              <span className="badge-warning text-[10px]">{item.status}</span>
            )}
            <span className="text-muted-foreground">{fmt(item.sizeBytes)}</span>
            {item.width && item.height && (
              <span className="text-muted-foreground">{item.width}×{item.height}</span>
            )}
            <span className="text-muted-foreground ml-auto">{fmtDate(item.createdAt)}</span>
          </div>

          {/* 第二行：上传人 + sourcePage */}
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span>上传者：<span className="text-foreground font-medium">{item.ownerNickname}</span>
              {item.ownerId && <span className="ml-0.5">#{item.ownerId}</span>}
            </span>
            {item.sourcePage && (
              <span className="px-1.5 py-0.5 bg-muted rounded text-[10px]">上传场景：{item.sourcePage}</span>
            )}
          </div>

          {/* 第三行：关联内容 */}
          <div>
            {(item.associations ?? []).length > 1 && (
              <span className="text-[10px] text-muted-foreground mb-1 block flex items-center gap-1">
                <AlertCircle className="h-3 w-3 text-orange-500" />
                该媒体被 {(item.associations ?? []).length} 个内容引用
              </span>
            )}
            <AssociationList assocs={item.associations ?? []} />
          </div>

          {/* 媒体链接 */}
          <a
            href={item.mediaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-[#1677FF] hover:underline truncate flex items-center gap-1 block"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="truncate">{item.mediaUrl}</span>
          </a>

          {/* 驳回理由 */}
          {item.moderationReason && (
            <div className="text-[10px] text-red-600 bg-red-50 px-2 py-1 rounded">
              驳回原因：{item.moderationReason}
            </div>
          )}

          {/* 驳回输入框 */}
          {showReject && (
            <div className="flex items-center gap-2 mt-1">
              <Input
                className="h-7 text-xs w-48"
                placeholder="驳回原因（选填）"
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                autoFocus
              />
              <Button
                size="sm"
                className="h-7 text-xs px-2.5 bg-[#FF4D4F] hover:bg-red-600 text-white border-none"
                onClick={() => { onReject(rejectReason || undefined); setShowReject(false); setRejectReason(""); }}
              >
                确认驳回
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs px-2"
                onClick={() => { setShowReject(false); setRejectReason(""); }}>
                取消
              </Button>
            </div>
          )}
        </div>

        {/* 操作区 */}
        <div className="flex flex-col gap-1 shrink-0">
          {item.status === "active" ? (
            <Button size="sm" variant="outline" className="h-7 text-xs px-2" disabled={loading} onClick={onHide}>
              <EyeOff className="h-3 w-3 mr-1" />隐藏
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-[#52C41A] border-green-300" disabled={loading} onClick={onRestore}>
              <Eye className="h-3 w-3 mr-1" />恢复
            </Button>
          )}
          {item.moderationStatus !== "safe" && (
            <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-[#52C41A] border-green-300" disabled={loading} onClick={onApprove}>
              <CheckCircle className="h-3 w-3 mr-1" />通过
            </Button>
          )}
          {item.moderationStatus !== "rejected" && (
            <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-[#FF4D4F] border-red-200" disabled={loading} onClick={() => setShowReject(true)}>
              <XCircle className="h-3 w-3 mr-1" />驳回
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
