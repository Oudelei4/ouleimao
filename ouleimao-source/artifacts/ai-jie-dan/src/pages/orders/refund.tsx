import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

const REFUND_REASONS = ["未交付", "交付不完整", "交付延期", "质量不达标", "与约定不符", "其他"];

export default function OrderRefundPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");

  const { data: po, isLoading } = useQuery<any>({
    queryKey: [`/api/payment-orders/${id}`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}`, { credentials: "include" });
      return r.json();
    },
    enabled: !!id,
  });

  const submit = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/payment-orders/${id}/refund-request`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, detail, evidenceMediaIds: [] }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "提交失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "申请已提交", description: "管理员将在 3 个工作日内联系双方。" });
      qc.invalidateQueries({ queryKey: [`/api/payment-orders/${id}`] });
      navigate(`/orders/${id}`);
    },
    onError: (e: Error) => toast({ title: "提交失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading) return <div className="p-8"><Skeleton className="h-64 w-full" /></div>;
  if (!po) return <div className="text-center py-20 text-muted-foreground">订单不存在</div>;

  return (
    <>
      <MobileHeader title="申请退款 / 仲裁" back={`/orders/${id}`} />
      <div className="container mx-auto px-4 py-6 max-w-xl pb-24 md:pb-6">
        <Card className="mb-4 border-red-200 bg-red-50">
          <CardContent className="p-4 flex items-start gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <div className="text-muted-foreground">
              <div className="font-semibold text-red-700 mb-1">退款 / 仲裁申请须知</div>
              提交后订单进入「争议中」状态，平台将介入处理。请如实填写退款原因和证据。
            </div>
          </CardContent>
        </Card>

        <Card className="mb-4">
          <CardContent className="p-5 space-y-4">
            <div>
              <Label className="text-sm">原因分类 <span className="text-red-500">*</span></Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {REFUND_REASONS.map(r => (
                  <button key={r} onClick={() => setReason(r)}
                    className={`text-xs py-2 rounded border transition ${reason === r ? "border-[#FF4D4F] bg-red-50 text-red-700 font-medium" : "border-input bg-card hover:bg-muted"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-sm">详细说明 <span className="text-red-500">*</span> <span className="text-xs text-muted-foreground">至少 5 字</span></Label>
              <Textarea value={detail} onChange={e => setDetail(e.target.value)} rows={5}
                placeholder="请详细描述问题，越详细越有利于仲裁"
                className="mt-2" />
            </div>
            <div className="text-xs text-muted-foreground">证据上传：请通过私聊保留沟通记录与交付截图，作为仲裁参考。</div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => navigate(`/orders/${id}`)}>取消</Button>
          <Button
            disabled={!reason || detail.trim().length < 5 || submit.isPending}
            onClick={() => submit.mutate()}
            className="bg-[#FF4D4F] hover:bg-red-600 text-white border-none"
          >
            {submit.isPending ? "提交中…" : "提交申请"}
          </Button>
        </div>
      </div>
    </>
  );
}
