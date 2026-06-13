import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, ChevronRight } from "lucide-react";

const STATUS_TABS = [
  { value: "", label: "全部" },
  { value: "待付款托管", label: "待付款" },
  { value: "进行中", label: "进行中" },
  { value: "待验收", label: "待验收" },
  { value: "已完成", label: "已完成" },
  { value: "仲裁中", label: "仲裁" },
];

const STATUS_BADGE: Record<string, string> = {
  "待付款托管": "badge-warning",
  "进行中": "badge-info",
  "待验收": "badge-warning",
  "已完成": "badge-success",
  "仲裁中": "badge-danger",
  "已取消": "badge-default",
};

const STATUS_LABEL: Record<string, string> = {
  "待付款托管": "待支付",
};

export default function MyOrders() {
  const [status, setStatus] = useState("");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["/api/orders", status],
    queryFn: async () => {
      const params = status ? `?status=${status}` : "";
      const r = await fetch(`/api/orders${params}`);
      return r.json();
    },
  });

  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">我的订单</h1>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {STATUS_TABS.map(tab => (
          <button key={tab.value} onClick={() => setStatus(tab.value)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors border ${
              status === tab.value ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border text-muted-foreground"
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-4 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-32" /></CardContent></Card>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Package className="mx-auto h-12 w-12 mb-4 opacity-30" />
          <p className="font-medium mb-1">暂无{status || ""}订单</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order: any) => {
            const isMyOrder = order.buyerId === 1;
            return (
              <Link key={order.id} href={`/orders/${order.id}`}>
                <Card className="hover:shadow-md transition-all cursor-pointer">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">
                          {isMyOrder ? "我发布 · 接单方：" : "我接单 · 需求方："}
                          <span className="text-foreground">{isMyOrder ? order.sellerNickname : order.buyerNickname}</span>
                        </div>
                        <h3 className="font-medium text-sm line-clamp-1">{order.taskTitle}</h3>
                      </div>
                      <Badge className={`${STATUS_BADGE[order.status] ?? 'badge-default'} text-xs shrink-0 ml-2`}>{STATUS_LABEL[order.status] ?? order.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-bold text-[#FF7A00] text-lg">￥{order.amount?.toLocaleString()}</span>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {order.isPhased && <span className="badge-info px-1.5 py-0.5 rounded text-[10px]">分阶段</span>}
                        <span>截止: {order.deadline}</span>
                        <ChevronRight className="h-4 w-4" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
