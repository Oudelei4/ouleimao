import { Link, useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit2, Eye, EyeOff, Trash2, Lock, Unlock, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Kind = "tasks" | "services" | "resources" | "circle/posts";
type Action = "hide" | "unhide" | "close" | "reopen" | "delete";

interface Props {
  kind: Kind;
  id: number;
  isHidden?: boolean;
  isClosed?: boolean;
  isOfficialExample?: boolean;
  editHref?: string;
  invalidateKeys?: string[];
  backHref: string;
  // 提示当前内容真实状态（关闭/隐藏）
  showStatus?: boolean;
}

const KIND_LABEL: Record<Kind, string> = {
  "tasks": "AI 需求",
  "services": "服务包",
  "resources": "1 元内容",
  "circle/posts": "圈子帖子",
};

export function OwnerActions(p: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const label = KIND_LABEL[p.kind];

  const m = useMutation({
    mutationFn: async (action: Action) => {
      const url = `/api/${p.kind}/${p.id}`;
      const method = action === "delete" ? "DELETE" : "PATCH";
      const r = await fetch(url, {
        method,
        credentials: "include",
        headers: action === "delete" ? undefined : { "Content-Type": "application/json" },
        body: action === "delete" ? undefined : JSON.stringify({ action }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "操作失败");
      return { data, action };
    },
    onSuccess: ({ action }) => {
      const t =
        action === "delete" ? "已删除" :
        action === "hide" ? "已隐藏" :
        action === "unhide" ? "已恢复" :
        action === "close" ? "已关闭" :
        "已重新开放";
      toast({ title: t });
      // 列表 / 详情 / my-content 全部刷新
      qc.invalidateQueries();
      (p.invalidateKeys || []).forEach(k => qc.invalidateQueries({ queryKey: [k] }));
      if (action === "delete") setTimeout(() => navigate(p.backHref), 300);
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  if (p.isOfficialExample) return null;

  const onDel = () => {
    if (confirm(`确认删除该${label}？\n\n删除后前台立即不可见；如已有沟通/订单记录，建议改用"关闭"或"隐藏"。`)) m.mutate("delete");
  };

  return (
    <div className="mb-3 p-3 rounded-xl border border-[#FFE7BA] bg-[#FFFBE6]">
      <div className="flex items-center gap-2 mb-2 text-xs text-[#7A4000]">
        <AlertCircle className="h-3.5 w-3.5" />
        <span>你是该{label}的发布者，可在此进行管理</span>
        {p.isHidden && <Badge className="badge-warning text-[10px]">已隐藏</Badge>}
        {p.isClosed && <Badge className="badge-default text-[10px]">已关闭</Badge>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.editHref && (
          <Link href={p.editHref}>
            <Button size="sm" variant="outline" className="h-8"><Edit2 className="h-3.5 w-3.5 mr-1" />编辑</Button>
          </Link>
        )}
        {/* close/reopen 仅 tasks 有意义 */}
        {p.kind === "tasks" && (
          p.isClosed
            ? <Button size="sm" variant="outline" className="h-8" disabled={m.isPending} onClick={() => m.mutate("reopen")}><Unlock className="h-3.5 w-3.5 mr-1" />重新开放</Button>
            : <Button size="sm" variant="outline" className="h-8" disabled={m.isPending} onClick={() => { if (confirm("关闭后不再接收新方案，但已有方案/订单仍可继续。确认关闭？")) m.mutate("close"); }}><Lock className="h-3.5 w-3.5 mr-1" />关闭招募</Button>
        )}
        {p.isHidden
          ? <Button size="sm" variant="outline" className="h-8" disabled={m.isPending} onClick={() => m.mutate("unhide")}><Eye className="h-3.5 w-3.5 mr-1" />恢复显示</Button>
          : <Button size="sm" variant="outline" className="h-8" disabled={m.isPending} onClick={() => m.mutate("hide")}><EyeOff className="h-3.5 w-3.5 mr-1" />隐藏</Button>}
        <Button size="sm" variant="outline" className="h-8 text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-[#FFF1F0]" disabled={m.isPending} onClick={onDel}>
          <Trash2 className="h-3.5 w-3.5 mr-1" />删除
        </Button>
        <Link href="/my/content"><Button size="sm" variant="ghost" className="h-8 text-muted-foreground">我的内容</Button></Link>
      </div>
    </div>
  );
}
