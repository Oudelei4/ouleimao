import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { History, Search, ChevronRight } from "lucide-react";

function SnapshotDialog({ log, open, onClose }: { log: any; open: boolean; onClose: () => void }) {
  if (!log) return null;
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>操作快照 — #{log.id} · {log.action}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          <div>
            <p className="font-medium mb-1 text-muted-foreground">操作前 (before)</p>
            <pre className="bg-muted/50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
              {log.beforeSnapshot ? JSON.stringify(log.beforeSnapshot, null, 2) : "（无）"}
            </pre>
          </div>
          <div>
            <p className="font-medium mb-1 text-muted-foreground">操作后 (after)</p>
            <pre className="bg-muted/50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
              {log.afterSnapshot ? JSON.stringify(log.afterSnapshot, null, 2) : "（无）"}
            </pre>
          </div>
          {log.reason && (
            <div>
              <p className="font-medium mb-1 text-muted-foreground">原因 (reason)</p>
              <p className="bg-muted/50 p-3 rounded-lg">{log.reason}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminAuditLogs() {
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [operator, setOperator] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ action: "", targetType: "", operator: "", q: "" });
  const [snapshotLog, setSnapshotLog] = useState<any>(null);

  const params = new URLSearchParams();
  if (filters.action) params.set("action", filters.action);
  if (filters.targetType) params.set("targetType", filters.targetType);
  if (filters.operator) params.set("operator", filters.operator);
  if (filters.q) params.set("q", filters.q);
  params.set("page", String(page));

  const { data, isLoading } = useQuery<any>({
    queryKey: [`/api/admin/audit-logs-v2?${params.toString()}`],
    queryFn: async () => {
      const r = await fetch(`/api/admin/audit-logs-v2?${params.toString()}`, { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const apply = () => { setFilters({ action, targetType, operator, q }); setPage(1); };
  const reset = () => {
    setAction(""); setTargetType(""); setOperator(""); setQ("");
    setFilters({ action: "", targetType: "", operator: "", q: "" }); setPage(1);
  };

  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 50;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const hasSnapshot = (l: any) => l.beforeSnapshot || l.afterSnapshot || l.reason;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><History className="h-5 w-5 text-primary" />操作日志（审计）</h1>
        <p className="text-muted-foreground text-xs">所有管理员操作真实落 audit_logs 表，不可删除</p>
      </div>

      {/* 筛选区 */}
      <Card>
        <CardContent className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2 items-end">
            <div>
              <label className="text-[11px] text-muted-foreground block mb-0.5">action 类型</label>
              <Input value={action} onChange={e => setAction(e.target.value)} placeholder="例如 user.mute" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-0.5">对象类型</label>
              <Input value={targetType} onChange={e => setTargetType(e.target.value)} placeholder="例如 user" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-0.5">操作员 user_id</label>
              <Input value={operator} onChange={e => setOperator(e.target.value)} placeholder="管理员 ID" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-0.5">备注关键词</label>
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜 note" className="h-9 text-sm" />
            </div>
            <div className="flex gap-2">
              <Button onClick={apply} className="flex-1 h-9 text-sm" size="sm">
                <Search className="h-3.5 w-3.5 mr-1" />筛选
              </Button>
              <Button onClick={reset} variant="outline" size="sm" className="h-9 text-sm">重置</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── 手机端卡片（< md）────────────────────────────────────────────── */}
      <div className="md:hidden space-y-2">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
        ) : logs.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">暂无符合条件的操作日志</CardContent></Card>
        ) : logs.map((l: any) => (
          <Card key={l.id}>
            <CardContent className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge className="badge-info text-xs shrink-0">{l.action}</Badge>
                  <span className="text-xs text-muted-foreground shrink-0">#{l.id}</span>
                </div>
                {hasSnapshot(l) && (
                  <Button size="sm" variant="ghost" className="h-7 text-xs px-2 shrink-0"
                    onClick={() => setSnapshotLog(l)}>
                    快照 <ChevronRight className="h-3 w-3 ml-0.5" />
                  </Button>
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium">
                    {l.adminNickname}
                    <span className="text-[10px] text-muted-foreground ml-1">#{l.adminId}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    对象：<span className="text-foreground">{l.targetType}</span> #{l.targetId}
                  </p>
                  {l.note && (
                    <p className="text-xs text-muted-foreground truncate">备注：{l.note}</p>
                  )}
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0 text-right">
                  {new Date(l.createdAt).toLocaleDateString("zh-CN")}
                  <br />
                  {new Date(l.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}

        {/* 分页 */}
        {logs.length > 0 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <span>共 {total} 条 · 第 {page}/{totalPages} 页</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-9">上一页</Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="h-9">下一页</Button>
            </div>
          </div>
        )}
      </div>

      {/* ─── 桌面端表格（>= md）──────────────────────────────────────────── */}
      <Card className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[60px]">ID</TableHead>
              <TableHead>操作员</TableHead>
              <TableHead>action</TableHead>
              <TableHead>对象</TableHead>
              <TableHead>备注</TableHead>
              <TableHead className="w-[170px]">时间</TableHead>
              <TableHead className="w-[80px]">快照</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>)}</TableRow>
            )) : logs.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">暂无符合条件的操作日志</TableCell></TableRow>
            ) : logs.map((l: any) => (
              <TableRow key={l.id}>
                <TableCell className="text-xs text-muted-foreground">{l.id}</TableCell>
                <TableCell className="text-sm font-medium">{l.adminNickname} <span className="text-[10px] text-muted-foreground">#{l.adminId}</span></TableCell>
                <TableCell><Badge className="badge-info text-xs">{l.action}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground"><span className="text-foreground">{l.targetType}</span> #{l.targetId}</TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-md truncate" title={l.note ?? ""}>{l.note ?? "-"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(l.createdAt).toLocaleString("zh-CN")}</TableCell>
                <TableCell>
                  {hasSnapshot(l) ? (
                    <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSnapshotLog(l)}>
                      查看
                    </Button>
                  ) : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="p-3 flex items-center justify-between text-xs text-muted-foreground border-t">
          <span>共 {total} 条 · 第 {page}/{totalPages} 页</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        </div>
      </Card>

      <SnapshotDialog log={snapshotLog} open={!!snapshotLog} onClose={() => setSnapshotLog(null)} />
    </div>
  );
}
