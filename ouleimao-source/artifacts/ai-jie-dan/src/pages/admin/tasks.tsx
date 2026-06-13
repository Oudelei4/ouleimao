import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Flame, Shield, EyeOff, Eye, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const STATUS_OPTIONS = ["", "招募中", "沟通中", "进行中", "已完成", "已关闭"];
const STATUS_BADGE: Record<string, string> = {
  "招募中": "badge-success", "沟通中": "badge-info", "进行中": "badge-warning",
  "已完成": "badge-default", "已关闭": "badge-default", "已选择服务方": "badge-info",
};

export default function AdminTasks() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [onlyExamples, setOnlyExamples] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; taskId: number; taskTitle: string; action: "hide" | "unhide";
  }>({ open: false, taskId: 0, taskTitle: "", action: "hide" });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["/api/admin/tasks", status, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      const r = await fetch(`/api/admin/tasks?${params}`);
      return r.json();
    },
  });

  const allTasks = Array.isArray(data) ? data : data?.tasks ?? [];
  const tasks = onlyExamples ? allTasks.filter((t: any) => t.isOfficialExample) : allTasks;
  const total = onlyExamples ? tasks.length : (data?.total ?? allTasks.length);

  const toggleMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "hide" | "unhide" }) => {
      const r = await fetch(`/api/admin/tasks/${id}/${action}`, { method: "POST" });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tasks"] });
      toast({ title: action === "hide" ? "需求已下架，前台不可见" : "需求已重新上架" });
    },
    onError: (e: any) => {
      toast({ title: "操作失败", description: e.message, variant: "destructive" });
    },
  });

  const handleHideClick = (task: any) => {
    setConfirmDialog({ open: true, taskId: task.id, taskTitle: task.title, action: "hide" });
  };

  const handleUnhideClick = (task: any) => {
    setConfirmDialog({ open: true, taskId: task.id, taskTitle: task.title, action: "unhide" });
  };

  const handleConfirm = () => {
    toggleMutation.mutate({ id: confirmDialog.taskId, action: confirmDialog.action });
    setConfirmDialog(d => ({ ...d, open: false }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">任务管理</h1>
          <p className="text-muted-foreground text-sm">共 {total} 个任务{onlyExamples && "（仅官方示例）"}</p>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer px-3 py-2 rounded-lg border bg-card hover:bg-muted/50">
          <input type="checkbox" checked={onlyExamples} onChange={e => setOnlyExamples(e.target.checked)} className="w-4 h-4 accent-[#FFD21E]" />
          仅看官方示例（mock 内容清单）
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_OPTIONS.map(s => (
          <button key={s} onClick={() => { setStatus(s); setPage(1); }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${status === s ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground"}`}>
            {s || "全部"}
          </button>
        ))}
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>标题</TableHead>
              <TableHead>分类</TableHead>
              <TableHead>发布方</TableHead>
              <TableHead>预算</TableHead>
              <TableHead>标签</TableHead>
              <TableHead>申请数</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>可见性</TableHead>
              <TableHead>发布时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 11 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-12" /></TableCell>)}</TableRow>
              ))
            ) : tasks.map((task: any) => {
              const budget = formatBudget(task);
              return (
                <TableRow key={task.id} className={task.isHidden ? "opacity-60 bg-muted/30" : ""}>
                  <TableCell className="text-muted-foreground text-xs">{task.id}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 max-w-xs">
                      {task.isUrgent && <Flame className="h-3.5 w-3.5 text-[#FF4D4F] shrink-0" />}
                      {task.needDeposit && <Shield className="h-3.5 w-3.5 text-[#FF7A00] shrink-0" />}
                      {task.isOfficialExample && <Badge className="badge-info text-[10px] px-1 shrink-0">示例</Badge>}
                      <span className="text-sm font-medium line-clamp-1">{task.title}</span>
                    </div>
                  </TableCell>
                  <TableCell><Badge className="badge-default text-xs">{task.category}</Badge></TableCell>
                  <TableCell className="text-sm">{task.publisherNickname}</TableCell>
                  <TableCell className="text-sm font-medium text-[#FF7A00]">{budget}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {task.allowPhased && <Badge className="badge-info text-[10px] px-1">分阶段</Badge>}
                      {task.videoType && <Badge className="badge-info text-[10px] px-1">视频</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{task.applicationCount}</TableCell>
                  <TableCell><Badge className={`${STATUS_BADGE[task.status] ?? 'badge-default'} text-xs`}>{task.status}</Badge></TableCell>
                  <TableCell>
                    {task.isHidden
                      ? <Badge className="badge-danger text-xs">已下架</Badge>
                      : <Badge className="badge-success text-xs">前台可见</Badge>}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(task.createdAt).toLocaleDateString("zh-CN")}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" className="h-7 text-xs"
                        onClick={() => navigate(`/tasks/${task.id}`)}>
                        <ExternalLink className="h-3 w-3 mr-1" />详情
                      </Button>
                      {task.isHidden ? (
                        <Button variant="outline" size="sm" className="h-7 text-xs text-[#52C41A] border-[#52C41A]/30"
                          onClick={() => handleUnhideClick(task)}
                          disabled={toggleMutation.isPending}>
                          <Eye className="h-3 w-3 mr-1" />重新上架
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" className="h-7 text-xs text-destructive border-destructive/30"
                          onClick={() => handleHideClick(task)}
                          disabled={toggleMutation.isPending}>
                          <EyeOff className="h-3 w-3 mr-1" />下架
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {total > 20 && (
          <div className="flex justify-center p-4 gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>上一页</Button>
            <span className="flex items-center text-sm text-muted-foreground px-2">第 {page} 页</span>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={tasks.length < 20}>下一页</Button>
          </div>
        )}
      </Card>

      <AlertDialog open={confirmDialog.open} onOpenChange={open => setConfirmDialog(d => ({ ...d, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog.action === "hide" ? "下架需求" : "重新上架需求"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.action === "hide"
                ? `确定下架「${confirmDialog.taskTitle}」？下架后该需求在前台需求大厅不可见，已有投稿方案不受影响，后台仍可查看。`
                : `确定将「${confirmDialog.taskTitle}」重新上架？上架后该需求将重新在前台需求大厅展示。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className={confirmDialog.action === "hide" ? "bg-destructive hover:bg-destructive/90" : ""}>
              确定{confirmDialog.action === "hide" ? "下架" : "上架"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
