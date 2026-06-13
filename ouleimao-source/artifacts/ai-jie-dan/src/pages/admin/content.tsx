import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search, ExternalLink, EyeOff, Eye, AlertTriangle,
  FileText, MessageCircle, Package, Image as ImageIcon, Layers, Sparkles,
  ChevronLeft, ChevronRight, RotateCcw,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

type ContentType = "all" | "task" | "post" | "service" | "work" | "media";
type StatusFilter = "all" | "visible" | "hidden";

type ContentItem = {
  id: number;
  type: "task" | "post" | "service" | "work" | "media";
  title: string;
  authorId: number;
  authorName: string;
  isHidden: boolean;
  status: string;
  createdAt: string;
  frontendUrl: string;
  thumbnailUrl: string | null;
  sourcePage?: string | null;
};

type ListResponse = {
  items: ContentItem[];
  total: number;
  page: number;
  pageSize: number;
};

const TYPE_LABELS: Record<ContentType, string> = {
  all: "全部",
  task: "AI需求",
  post: "圈子帖子",
  service: "服务包",
  work: "作品橱窗",
  media: "媒体文件",
};

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  task: FileText,
  post: MessageCircle,
  service: Package,
  work: Sparkles,
  media: ImageIcon,
};

const TYPE_COLORS: Record<string, string> = {
  task: "bg-blue-100 text-blue-700",
  post: "bg-orange-100 text-orange-700",
  service: "bg-indigo-100 text-indigo-700",
  work: "bg-purple-100 text-purple-700",
  media: "bg-pink-100 text-pink-700",
};

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function TypeBadge({ type }: { type: string }) {
  const Icon = TYPE_ICONS[type] ?? Layers;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium ${TYPE_COLORS[type] ?? "bg-gray-100 text-gray-600"}`}>
      <Icon className="h-2.5 w-2.5" />
      {TYPE_LABELS[type as ContentType] ?? type}
    </span>
  );
}

function StatusBadge({ isHidden, status }: { isHidden: boolean; status: string }) {
  if (isHidden) return <span className="badge-danger">已隐藏</span>;
  if (status === "已隐藏" || status === "hidden") return <span className="badge-danger">已隐藏</span>;
  if (status === "rejected") return <span className="badge-danger">已驳回</span>;
  if (status === "pending") return <span className="badge-warning">待审核</span>;
  if (status === "approved" || status === "公开" || status === "正常" || status === "safe") return <span className="badge-success">公开</span>;
  if (status === "招募中") return <span className="badge-info">招募中</span>;
  if (status === "已完成" || status === "completed") return <span className="badge-default">已完成</span>;
  return <span className="badge-default">{status}</span>;
}

export default function AdminContent() {
  const [typeFilter, setTypeFilter] = useState<ContentType>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const [inputQ, setInputQ] = useState("");
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["admin-content-unified", typeFilter, statusFilter, q, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        type: typeFilter, status: statusFilter,
        page: String(page), q,
      });
      const r = await fetch(`/api/admin/content-unified?${params}`);
      if (!r.ok) throw new Error("获取失败");
      return r.json() as Promise<ListResponse>;
    },
    staleTime: 15_000,
  });

  const action = useMutation({
    mutationFn: async ({ type, id, act, reason }: { type: string; id: number; act: string; reason?: string }) => {
      const r = await fetch(`/api/admin/content-unified/${type}/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: act, reason }),
      });
      if (!r.ok) throw new Error("操作失败");
      return r.json();
    },
    onSuccess: (_, vars) => {
      const label = vars.act === "hide" ? "已隐藏" : vars.act === "restore" ? "已恢复显示" : "已标记违规并隐藏";
      toast({ title: label });
      qc.invalidateQueries({ queryKey: ["admin-content-unified"] });
    },
    onError: () => toast({ title: "操作失败", variant: "destructive" }),
  });

  const handleSearch = useCallback(() => {
    setQ(inputQ.trim());
    setPage(1);
  }, [inputQ]);

  const handleTypeChange = (v: string) => {
    setTypeFilter(v as ContentType);
    setPage(1);
  };

  const handleStatusChange = (v: string) => {
    setStatusFilter(v as StatusFilter);
    setPage(1);
  };

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 40;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {/* 标题 */}
      <div>
        <h1 className="text-2xl font-bold">全部内容</h1>
        <p className="text-muted-foreground text-sm mt-0.5">跨模块统一内容审核 · 隐藏 / 恢复 / 标记违规</p>
      </div>

      {/* 筛选行 */}
      <div className="flex flex-wrap items-center gap-2">
        {/* 类型 Tab */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          {(Object.keys(TYPE_LABELS) as ContentType[]).map(t => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                typeFilter === t
                  ? "bg-white text-[#1677FF] shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        {/* 状态筛选 */}
        <Select value={statusFilter} onValueChange={handleStatusChange}>
          <SelectTrigger className="h-8 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="visible">正常显示</SelectItem>
            <SelectItem value="hidden">已隐藏</SelectItem>
          </SelectContent>
        </Select>

        {/* 搜索 */}
        <div className="flex items-center gap-1 ml-auto">
          <Input
            className="h-8 w-48 text-xs"
            placeholder="搜索标题…"
            value={inputQ}
            onChange={e => setInputQ(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
          />
          <Button size="sm" variant="outline" className="h-8 px-2.5" onClick={handleSearch}>
            <Search className="h-3.5 w-3.5" />
          </Button>
          {q && (
            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => { setQ(""); setInputQ(""); setPage(1); }}>
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* 列表 */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">加载中…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">暂无内容</div>
          ) : (
            <div className="divide-y">
              {items.map(item => (
                <ContentRow
                  key={`${item.type}-${item.id}`}
                  item={item}
                  onAction={(act, reason) => action.mutate({ type: item.type, id: item.id, act, reason })}
                  loading={action.isPending}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>共 {total} 条</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="text-xs">{page} / {totalPages}</span>
            <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ContentRow({
  item, onAction, loading,
}: {
  item: ContentItem;
  onAction: (act: string, reason?: string) => void;
  loading: boolean;
}) {
  const [showReason, setShowReason] = useState(false);
  const [reason, setReason] = useState("");
  const [pendingAct, setPendingAct] = useState<string | null>(null);

  const startAction = (act: string) => {
    if (act === "flag_violation") {
      setPendingAct(act);
      setShowReason(true);
    } else {
      onAction(act);
    }
  };

  const confirmAction = () => {
    if (pendingAct) onAction(pendingAct, reason || undefined);
    setShowReason(false);
    setReason("");
    setPendingAct(null);
  };

  return (
    <div className="p-3 hover:bg-muted/30 transition-colors">
      <div className="flex items-start gap-3">
        {/* 缩略图 */}
        <div className="w-10 h-10 shrink-0 rounded overflow-hidden bg-muted flex items-center justify-center">
          {item.thumbnailUrl ? (
            <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
          ) : (
            (() => {
              const Icon = TYPE_ICONS[item.type] ?? Layers;
              return <Icon className="h-5 w-5 text-muted-foreground" />;
            })()
          )}
        </div>

        {/* 主内容 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <TypeBadge type={item.type} />
            <span className="text-sm font-medium truncate max-w-xs">{item.title}</span>
            {item.sourcePage && item.type === "media" && (
              <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">来源：{item.sourcePage}</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
            <span>发布者 <span className="text-foreground font-medium">{item.authorName}</span></span>
            <span>#{item.authorId}</span>
            <span>{fmtDate(item.createdAt)}</span>
            <StatusBadge isHidden={item.isHidden} status={item.status} />
          </div>

          {/* 违规理由输入框 */}
          {showReason && (
            <div className="mt-2 flex items-center gap-2">
              <Input
                className="h-7 text-xs w-56"
                placeholder="违规原因（选填）"
                value={reason}
                onChange={e => setReason(e.target.value)}
                onKeyDown={e => e.key === "Enter" && confirmAction()}
                autoFocus
              />
              <Button size="sm" className="h-7 text-xs px-2.5 bg-[#FF4D4F] hover:bg-red-600 text-white border-none" onClick={confirmAction}>
                确认违规
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs px-2" onClick={() => { setShowReason(false); setPendingAct(null); setReason(""); }}>
                取消
              </Button>
            </div>
          )}
        </div>

        {/* 操作区 */}
        <div className="flex items-center gap-1 shrink-0">
          <a
            href={item.type === "media" ? item.frontendUrl : item.frontendUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border hover:bg-muted transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            查看
          </a>

          {item.isHidden ? (
            <Button
              size="sm" variant="outline"
              className="h-7 text-xs px-2 text-[#52C41A] border-green-300 hover:bg-green-50"
              disabled={loading}
              onClick={() => startAction("restore")}
            >
              <Eye className="h-3 w-3 mr-1" />恢复
            </Button>
          ) : (
            <Button
              size="sm" variant="outline"
              className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
              disabled={loading}
              onClick={() => startAction("hide")}
            >
              <EyeOff className="h-3 w-3 mr-1" />隐藏
            </Button>
          )}

          {!item.isHidden && (
            <Button
              size="sm" variant="outline"
              className="h-7 text-xs px-2 text-[#FF4D4F] border-red-200 hover:bg-red-50"
              disabled={loading}
              onClick={() => startAction("flag_violation")}
            >
              <AlertTriangle className="h-3 w-3 mr-1" />违规
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
