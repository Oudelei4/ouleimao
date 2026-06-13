import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AdminLogs() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["/api/admin/audit-logs"],
    queryFn: async () => { const r = await fetch("/api/admin/audit-logs"); return r.json(); },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">操作日志</h1>
        <p className="text-muted-foreground text-sm">管理员操作记录，不可删除</p>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>操作员</TableHead>
              <TableHead>操作类型</TableHead>
              <TableHead>对象类型</TableHead>
              <TableHead>对象ID</TableHead>
              <TableHead>备注</TableHead>
              <TableHead>时间</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>)}</TableRow>
              ))
            ) : logs.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">暂无操作日志</TableCell></TableRow>
            ) : logs.map((log: any) => (
              <TableRow key={log.id}>
                <TableCell className="text-xs text-muted-foreground">{log.id}</TableCell>
                <TableCell className="text-sm font-medium">{log.adminNickname}</TableCell>
                <TableCell><Badge className="badge-info text-xs">{log.action}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{log.targetType ?? "-"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{log.targetId ?? "-"}</TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{log.note ?? "-"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(log.createdAt).toLocaleString("zh-CN")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
