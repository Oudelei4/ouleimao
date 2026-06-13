import { useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { Flag } from "lucide-react";

export type ReportTargetType =
  | "user" | "conversation" | "message" | "task" | "service"
  | "resource" | "circle_post" | "circle_comment" | "order" | "other";

const TARGET_LABEL: Record<ReportTargetType, string> = {
  user: "用户", conversation: "私信会话", message: "单条消息",
  task: "AI 需求", service: "服务包", resource: "1 元内容",
  circle_post: "圈子帖子", circle_comment: "圈子评论", order: "订单",
  other: "其他",
};

const CATEGORIES = [
  "虚假需求", "恶意砍价", "诱导站外交易", "交付不符", "疑似诈骗",
  "侵权盗用", "色情低俗", "违法违规", "辱骂骚扰", "垃圾广告", "其他",
];

export function ReportDialog({
  targetType, targetId,
  targetLabel,
  conversationId, orderId,
  trigger,
  buttonClassName,
  buttonLabel = "举报",
  buttonSize = "sm",
  variant = "ghost",
}: {
  targetType: ReportTargetType;
  targetId: number;
  targetLabel?: string;
  conversationId?: number;
  orderId?: number;
  trigger?: ReactNode;
  buttonClassName?: string;
  buttonLabel?: string;
  buttonSize?: "sm" | "default" | "lg" | "icon";
  variant?: "default" | "outline" | "ghost" | "link";
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [detail, setDetail] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => { setCategory(""); setDetail(""); setMedia([]); };

  const handleOpenChange = (next: boolean) => {
    if (next && !user) {
      const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
      toast({ title: "请先登录后再举报" });
      setLocation(`/login?next=${encodeURIComponent(here)}`);
      return;
    }
    setOpen(next);
    if (!next) reset();
  };

  const submit = async () => {
    if (!category) { toast({ title: "请选择举报分类", variant: "destructive" }); return; }
    if (detail.trim().length < 5) { toast({ title: "详细说明至少 5 个字", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      const r = await fetch("/api/reports", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType, targetId, category, description: detail,
          mediaIds: media.map(m => m.id),
          conversationId: conversationId ?? null,
          orderId: orderId ?? null,
        }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error ?? "提交失败");
      }
      toast({ title: "举报已提交", description: "平台会在 24 小时内核查处理。" });
      setOpen(false); reset();
    } catch (e: any) {
      toast({ title: "提交失败", description: e?.message ?? "请稍后重试", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant={variant} size={buttonSize} className={buttonClassName ?? "text-muted-foreground gap-1"}>
            <Flag className="h-3.5 w-3.5" />{buttonLabel}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">举报 {TARGET_LABEL[targetType]} {targetLabel ?? `#${targetId}`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <div className="text-sm font-medium mb-2">举报分类 <span className="text-[#FF4D4F]">*</span></div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(c => (
                <button key={c} type="button" onClick={() => setCategory(c)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${category === c ? "bg-[#1677FF] text-white border-[#1677FF]" : "border-input text-muted-foreground hover:border-[#1677FF]"}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-medium mb-1">详细说明 <span className="text-[#FF4D4F]">*</span> <span className="text-xs text-muted-foreground">（≥5 字）</span></div>
            <Textarea value={detail} onChange={e => setDetail(e.target.value)} rows={4}
              maxLength={2000} placeholder="请描述具体情况，例如时间、对话片段、对方的不当行为等。" />
            <div className="text-[11px] text-right text-muted-foreground mt-1">{detail.length} / 2000</div>
          </div>
          <div>
            <div className="text-sm font-medium mb-2">证据图片 / 视频（可选）</div>
            <MediaUpload value={media} onChange={setMedia} maxItems={6} sourcePage="report" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>取消</Button>
          <Button onClick={submit} disabled={submitting} className="bg-[#1677FF] hover:bg-blue-600">
            {submitting ? "提交中…" : "提交举报"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
