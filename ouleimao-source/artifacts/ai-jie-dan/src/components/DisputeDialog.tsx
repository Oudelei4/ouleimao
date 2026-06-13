import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { AlertTriangle } from "lucide-react";

const DISPUTE_CATEGORIES = [
  "未按约定交付", "交付内容无法使用", "交付内容与描述不符", "超时未交付",
  "买家恶意拒收", "服务方要求站外交易", "双方协商退款", "其他",
];

export function DisputeDialog({ orderId, disabled }: { orderId: number; disabled?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [detail, setDetail] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (next && !user) {
      toast({ title: "请先登录后再操作" });
      setLocation(`/login?next=${encodeURIComponent(`/orders/${orderId}`)}`);
      return;
    }
    setOpen(next);
    if (!next) { setCategory(""); setDetail(""); setMedia([]); }
  };

  const submit = async () => {
    if (!category) { toast({ title: "请选择纠纷分类", variant: "destructive" }); return; }
    if (detail.trim().length < 5) { toast({ title: "说明至少 5 个字", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      const r = await fetch(`/api/orders/${orderId}/dispute`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, detail, mediaIds: media.map(m => m.id) }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error ?? "提交失败");
      }
      toast({ title: "纠纷已发起", description: "对方与平台均已收到通知，仲裁结果以平台为准。" });
      setOpen(false);
      qc.invalidateQueries({ queryKey: [`/api/orders/${orderId}`] });
    } catch (e: any) {
      toast({ title: "提交失败", description: e?.message ?? "请稍后重试", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled} className="text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-red-50 gap-1">
          <AlertTriangle className="h-3.5 w-3.5" />发起纠纷 / 申请仲裁
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">订单 #{orderId} 纠纷申请</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="text-[11px] text-muted-foreground bg-amber-50 border border-amber-200 rounded p-2">
            当前未接入真实支付，本次申请仅作仲裁记录，不会自动退款；平台会人工介入审核。
          </div>
          <div>
            <div className="text-sm font-medium mb-2">纠纷分类 <span className="text-[#FF4D4F]">*</span></div>
            <div className="grid grid-cols-2 gap-2">
              {DISPUTE_CATEGORIES.map(c => (
                <button key={c} type="button" onClick={() => setCategory(c)}
                  className={`text-xs py-2 px-2 rounded border transition-colors ${category === c ? "bg-[#1677FF] text-white border-[#1677FF]" : "border-input text-muted-foreground"}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-medium mb-1">详细说明 <span className="text-[#FF4D4F]">*</span> <span className="text-xs text-muted-foreground">（≥5 字）</span></div>
            <Textarea value={detail} onChange={e => setDetail(e.target.value)} rows={4} maxLength={2000} placeholder="请说明纠纷经过、对方违约表现等。" />
          </div>
          <div>
            <div className="text-sm font-medium mb-2">证据图片 / 视频（可选）</div>
            <MediaUpload value={media} onChange={setMedia} maxItems={6} sourcePage="dispute" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>取消</Button>
          <Button onClick={submit} disabled={submitting} className="bg-[#FF4D4F] hover:bg-red-600">
            {submitting ? "提交中…" : "提交纠纷申请"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
