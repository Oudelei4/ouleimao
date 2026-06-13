import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Shield, CheckCircle2, Clock, AlertTriangle, Package, MessageSquare } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { useAuth } from "@/lib/auth";
import { DisputeDialog } from "@/components/DisputeDialog";
import { ReportDialog } from "@/components/ReportDialog";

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

const STAGE_STATUS_BADGE: Record<string, string> = {
  "待开始": "badge-default",
  "进行中": "badge-info",
  "待验收": "badge-warning",
  "已完成": "badge-success",
};

export default function OrderDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const { data: order, isLoading } = useQuery({
    queryKey: [`/api/orders/${id}`],
    queryFn: async () => { const r = await fetch(`/api/orders/${id}`); return r.json(); },
    enabled: !!id,
  });

  const { data: stages = [] } = useQuery({
    queryKey: [`/api/orders/${id}/stages`],
    queryFn: async () => { const r = await fetch(`/api/orders/${id}/stages`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });

  if (isLoading) return (
    <>
      <MobileHeader title="订单详情" back="/my/orders" />
      <div className="container mx-auto px-4 py-8 max-w-2xl space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </>
  );

  if (!order) return (
    <>
      <MobileHeader title="订单详情" back="/my/orders" />
      <div className="text-center py-20 text-muted-foreground">订单不存在</div>
    </>
  );

  const isBuyer = !!user && order.buyerId === user.id;

  return (
    <>
    <MobileHeader title={`订单 #${order.id}`} subtitle={order.status} back="/my/orders" />
    <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-6">
      <Link href="/my/orders" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
        <ChevronLeft className="h-4 w-4" />返回订单列表
      </Link>

      {/* Order header */}
      <Card className="mb-4">
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1">订单 #{order.id}</div>
              <h1 className="font-bold text-lg leading-tight">{order.taskTitle}</h1>
            </div>
            <Badge className={`${STATUS_BADGE[order.status] ?? 'badge-default'} shrink-0 ml-2`}>{STATUS_LABEL[order.status] ?? order.status}</Badge>
          </div>

          <div className="flex items-center justify-between py-3 border-y">
            <div className="text-center">
              <div className="text-2xl font-bold text-[#FF7A00]">￥{order.amount?.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground mt-0.5">订单金额</div>
            </div>
            {order.platformFee > 0 && (
              <div className="text-center">
                <div className="text-lg font-bold text-muted-foreground">￥{order.platformFee?.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground mt-0.5">平台服务费</div>
              </div>
            )}
            <div className="text-center">
              <div className="text-lg font-bold text-foreground">{order.deadline}</div>
              <div className="text-xs text-muted-foreground mt-0.5">截止日期</div>
            </div>
          </div>

          {/* Parties */}
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">需求方</div>
              <Link href={`/profile/${order.buyerId}`}>
                <div className="flex items-center gap-2 hover:opacity-80">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">{order.buyerNickname?.[0]}</div>
                  <span className="text-sm font-medium">{order.buyerNickname}</span>
                  {isBuyer && <Badge className="badge-info text-[10px] h-4 px-1">我</Badge>}
                </div>
              </Link>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">服务方</div>
              <Link href={`/profile/${order.sellerId}`}>
                <div className="flex items-center gap-2 hover:opacity-80">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">{order.sellerNickname?.[0]}</div>
                  <span className="text-sm font-medium">{order.sellerNickname}</span>
                  {!isBuyer && <Badge className="badge-info text-[10px] h-4 px-1">我</Badge>}
                </div>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stages */}
      {order.isPhased && stages.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">阶段计划</CardTitle></CardHeader>
          <CardContent className="p-0">
            {stages.map((stage: any, idx: number) => (
              <div key={stage.id} className="flex gap-3 px-5 py-3 border-b last:border-b-0">
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${stage.status === "已完成" ? "bg-[#52C41A] text-white" : stage.status === "进行中" ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>
                    {stage.status === "已完成" ? "✓" : idx + 1}
                  </div>
                  {idx < stages.length - 1 && <div className="w-0.5 h-6 bg-border" />}
                </div>
                <div className="flex-1 pb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm">{stage.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#FF7A00] text-sm">￥{stage.amount?.toLocaleString()}</span>
                      <Badge className={`${STAGE_STATUS_BADGE[stage.status] ?? 'badge-default'} text-[10px] h-4 px-1`}>{stage.status}</Badge>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">截止: {stage.deadline} · {stage.deliverables}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Details */}
      <Card className="mb-4">
        <CardContent className="p-5 space-y-3">
          <h3 className="font-semibold text-sm mb-3">订单详情</h3>
          {order.deliverables && (
            <div className="text-sm"><span className="text-muted-foreground">交付物：</span>{order.deliverables}</div>
          )}
          <div className="text-sm"><span className="text-muted-foreground">修改次数：</span>{order.revisionCount} 次（已用 {order.usedRevisions} 次）</div>
          {order.ownershipNotes && (
            <div className="text-sm"><span className="text-muted-foreground">版权约定：</span>{order.ownershipNotes}</div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="space-y-3">
        {order.status === "待付款托管" && isBuyer && (
          <Button className="w-full py-5 text-base btn-orange border-none"
            onClick={() => navigate("/my/payment-orders")}>
            <Shield className="h-5 w-5 mr-2" />立即支付 ￥{order.amount?.toLocaleString()}
          </Button>
        )}
        {order.status === "待验收" && isBuyer && (
          <div className="grid grid-cols-2 gap-3">
            <Button className="py-5 bg-[#52C41A] hover:bg-green-600 text-white border-none"
              onClick={() => { toast({ title: "请通过支付订单详情页操作" }); navigate("/my/payment-orders"); }}>
              <CheckCircle2 className="h-4 w-4 mr-1" />验收通过
            </Button>
            <Button variant="outline" className="py-5"
              onClick={() => navigate("/messages")}>申请修改</Button>
          </div>
        )}
        {(user?.id === order.buyerId || user?.id === order.sellerId) && !["已完成","已取消","仲裁中"].includes(order.status) && (
          <div className="w-full"><DisputeDialog orderId={order.id} /></div>
        )}
        <Button variant="outline" className="w-full py-4"
          onClick={() => navigate("/messages")}>
          <MessageSquare className="h-4 w-4 mr-1.5" />联系对方
        </Button>
        <div className="pt-2 flex justify-center">
          <ReportDialog targetType="order" targetId={order.id} orderId={order.id} buttonLabel="举报此订单" />
        </div>
      </div>

      {order.status === "仲裁中" && (
        <Card className="mt-4 bg-red-50 border-red-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-2 text-red-700 text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>该订单正处于仲裁流程中，平台仲裁员将在3个工作日内联系双方。请保留所有沟通记录和交付文件。</div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
    </>
  );
}
