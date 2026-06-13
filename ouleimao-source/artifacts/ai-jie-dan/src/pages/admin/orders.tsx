import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const STATUS_OPTIONS = ["", "待付款托管", "进行中", "待验收", "已完成", "仲裁中", "已取消"];
const STATUS_BADGE: Record<string, string> = {
  "待付款托管": "badge-warning", "进行中": "badge-info", "待验收": "badge-warning",
  "已完成": "badge-success", "仲裁中": "badge-danger", "已取消": "badge-default",
};

export default function AdminOrders() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const { data = [], isLoading } = useQuery({
    queryKey: ["/api/admin/orders", status, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      const r = await fetch(`/api/admin/orders?${params}`);
      return r.json();
    },
  });

  const orders = Array.isArray(data) ? data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">订单管理</h1>
        <p className="text-muted-foreground text-sm">共 {orders.length} 个订单</p>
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
              <TableHead>任务</TableHead>
              <TableHead>需求方</TableHead>
              <TableHead>服务方</TableHead>
              <TableHead>金额</TableHead>
              <TableHead>类型</TableHead>
              <TableHead>截止日期</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 9 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>)}</TableRow>
              ))
            ) : orders.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center py-10 text-muted-foreground">暂无订单</TableCell></TableRow>
            ) : orders.map((order: any) => (
              <TableRow key={order.id}>
                <TableCell className="text-muted-foreground text-xs">{order.id}</TableCell>
                <TableCell className="text-sm font-medium max-w-xs line-clamp-1">{order.taskTitle}</TableCell>
                <TableCell className="text-sm">{order.buyerNickname}</TableCell>
                <TableCell className="text-sm">{order.sellerNickname}</TableCell>
                <TableCell className="font-bold text-[#FF7A00] text-sm">￥{order.amount?.toLocaleString()}</TableCell>
                <TableCell>{order.isPhased ? <Badge className="badge-info text-xs">分阶段</Badge> : <Badge className="badge-default text-xs">一次性</Badge>}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{order.deadline}</TableCell>
                <TableCell><Badge className={`${STATUS_BADGE[order.status] ?? 'badge-default'} text-xs`}>{order.status}</Badge></TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" className="h-7 text-xs">查看</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
