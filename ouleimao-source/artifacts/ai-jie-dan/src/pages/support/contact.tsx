import { useState, useEffect } from "react";
import { useLocation, useSearch, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { CheckCircle2, Headphones } from "lucide-react";

const TYPES = [
  "账号问题", "发布问题", "投稿活动", "内容审核",
  "交易沟通", "上传问题", "举报补充", "其他问题",
];

const RELATED_LABEL: Record<string, string> = {
  creator_boost_submission: "投稿记录",
  task: "AI 需求",
  task_submission: "需求草稿",
  order_intent: "订单意向",
  order: "订单",
  report: "举报记录",
  feedback: "反馈记录",
  other: "其他",
};

function parseQS(s: string) {
  const out: Record<string, string> = {};
  const sp = new URLSearchParams(s.startsWith("?") ? s.slice(1) : s);
  sp.forEach((v, k) => { out[k] = v; });
  return out;
}

export default function SupportContact() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const qs = parseQS(search);

  const [type, setType] = useState<string>(TYPES.includes(qs.type) ? qs.type : "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState(qs.prefill || "");
  const [contact, setContact] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const relatedType = qs.relatedType || null;
  const relatedId = qs.relatedId ? Number(qs.relatedId) : null;
  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    if (!loading && !user) {
      const sp = search.startsWith("?") ? search : (search ? `?${search}` : "");
      navigate(`/login?next=${encodeURIComponent("/support/contact" + sp)}`);
    }
  }, [user, loading, navigate, search]);

  const mut = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/support/tickets", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type, title, content, contact: contact || null,
          mediaIds: media.map(m => m.id),
          relatedType, relatedId,
          pageUrl,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "提交失败");
      return data;
    },
    onSuccess: (data) => setSubmittedId(data.id),
    onError: (e: any) => toast({ title: "提交失败", description: e.message, variant: "destructive" }),
  });

  if (submittedId) {
    return (
      <div className="min-h-[70vh] bg-[#FFF9D6]/30">
        <MobileHeader title="已提交" back="/support" />
        <div className="container mx-auto px-4 py-10 max-w-md text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-green-50 flex items-center justify-center mb-4">
            <CheckCircle2 className="h-10 w-10 text-[#52C41A]" />
          </div>
          <h1 className="text-xl font-bold mb-2">已提交，平台会尽快处理</h1>
          <p className="text-sm text-muted-foreground mb-6">工单编号 #{submittedId}，可在「我的客服记录」查看处理进度和回复。</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/my/support"><Button className="w-full text-white border-none font-bold" style={{ background: "#FF7A00" }}>我的客服记录</Button></Link>
            <Link href="/my"><Button variant="outline" className="w-full">返回我的</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#FFF9D6]/30 pb-32">
      <MobileHeader title="联系官方客服" back="/support" />
      <div className="container mx-auto px-4 py-5 max-w-xl space-y-4">
        <div className="bg-white rounded-2xl p-4 border text-xs text-muted-foreground leading-relaxed">
          <div className="font-bold text-foreground text-sm mb-1.5 flex items-center gap-1.5"><Headphones className="h-4 w-4 text-[#FF7A00]" />平台客服说明</div>
          所有问题以工单形式处理，结果会在「我的客服记录」展示。涉及账号、发布、投稿活动、上传等问题都可以从这里提交。
        </div>

        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <div className="text-sm font-semibold mb-2">问题类型 <span className="text-[#FF4D4F]">*</span></div>
              <div className="grid grid-cols-2 gap-2">
                {TYPES.map(t => (
                  <button key={t} onClick={() => setType(t)} type="button"
                    className={`p-2.5 rounded-xl border text-sm transition-all text-center ${type === t ? "border-[#FFD21E] bg-[#FFF9D6] font-bold" : "border-border hover:border-orange-200"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-sm font-semibold mb-2">问题标题 <span className="text-[#FF4D4F]">*</span></div>
              <Input
                placeholder="一句话说明问题，例如：投稿后没收到奖励通知"
                value={title}
                onChange={e => setTitle(e.target.value.slice(0, 60))}
                className="text-base"
              />
              <div className="text-[11px] text-muted-foreground mt-1">{title.length}/60</div>
            </div>

            <div>
              <div className="text-sm font-semibold mb-2">问题描述 <span className="text-[#FF4D4F]">*</span></div>
              <Textarea
                placeholder="请尽量提供：发生时间、操作步骤、看到的现象、相关 ID 等。描述越具体处理越快。"
                value={content}
                onChange={e => setContent(e.target.value.slice(0, 2000))}
                className="text-base min-h-[140px]"
              />
              <div className="text-[11px] text-muted-foreground mt-1">{content.length}/2000</div>
            </div>

            {relatedType && (
              <div className="bg-[#F5F9FF] border border-[#D4E6FF] rounded-xl p-3 text-xs text-[#1F4FA8] leading-relaxed">
                已关联：{RELATED_LABEL[relatedType] ?? relatedType}{relatedId ? ` · #${relatedId}` : ""}
              </div>
            )}

            <div>
              <div className="text-sm font-semibold mb-2">联系方式 <span className="text-muted-foreground text-xs font-normal">（可选）</span></div>
              <Input
                placeholder="留下手机/邮箱方便回访，不填默认走站内通知"
                value={contact}
                onChange={e => setContact(e.target.value.slice(0, 100))}
                className="text-base"
              />
            </div>

            <div>
              <div className="text-sm font-semibold mb-2">截图 / 视频 <span className="text-muted-foreground text-xs font-normal">（可选）</span></div>
              <MediaUpload
                value={media}
                onChange={setMedia}
                sourcePage="support_ticket"
                label="上传问题截图或视频"
                maxItems={6}
              />
            </div>

            <Button
              className="w-full text-white border-none font-bold h-12 text-base"
              style={{ background: type && title.trim() && content.trim().length >= 5 ? "#FF7A00" : "#FFB97A" }}
              disabled={!type || !title.trim() || content.trim().length < 5 || mut.isPending}
              onClick={() => mut.mutate()}
            >
              {mut.isPending ? "提交中…" : "提交工单"}
            </Button>
            <div className="text-[11px] text-muted-foreground text-center">
              当前页面链接会随工单一起记录，方便客服核实。
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
