import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

const TYPES = ["功能建议", "BUG反馈", "内容问题", "交易纠纷", "其他"];

export default function Feedback() {
  const { toast } = useToast();
  const [type, setType] = useState("");
  const [content, setContent] = useState("");
  const [contact, setContact] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!type || content.trim().length < 5) {
      setErr("请选择类型并填写至少 5 个字的内容");
      return;
    }
    setErr(null);
    setLoading(true);
    try {
      const r = await fetch("/api/feedbacks", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type, content: content.trim(),
          contact: contact.trim() || null,
          relatedPage: typeof window !== "undefined" ? window.location.pathname : null,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "提交失败");
      setSubmittedId(data.id);
      setSubmitted(true);
      toast({ title: "反馈已提交", description: `感谢您的反馈！编号 #${data.id}，我们将在 3 个工作日内处理。` });
    } catch (e: any) {
      setErr(e.message || "提交失败");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <>
      <MobileHeader title="意见反馈" back="/" />
      <div className="container mx-auto px-4 py-20 max-w-md text-center pb-24 md:pb-10">
        <CheckCircle2 className="w-16 h-16 text-[#52C41A] mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">反馈已提交</h2>
        {submittedId && <p className="text-sm text-muted-foreground mb-1">反馈编号 #{submittedId}</p>}
        <p className="text-muted-foreground mb-6 text-sm">感谢您的反馈！我们会在 3 个工作日内处理并通过站内通知回复您。</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Button onClick={() => { setSubmitted(false); setType(""); setContent(""); setContact(""); setSubmittedId(null); }} variant="outline">继续反馈</Button>
          <Link href="/"><Button>返回首页</Button></Link>
        </div>
      </div>
      </>
    );
  }

  return (
    <>
    <MobileHeader title="意见反馈" back="/" />
    <div className="container mx-auto px-4 py-8 max-w-xl pb-24 md:pb-10">
      <div className="mb-6">
        <Badge className="badge-info mb-3">意见反馈</Badge>
        <h1 className="text-2xl font-bold mb-1">告诉我们您的想法</h1>
        <p className="text-muted-foreground text-sm">您的反馈帮助我们建设更好的平台，所有反馈都会被认真阅读</p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div>
            <label className="text-sm font-medium mb-2 block">反馈类型 *</label>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(t => (
                <button key={t} onClick={() => setType(t)} type="button"
                  className={`px-4 py-2 rounded-full text-sm border transition-colors ${type === t ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">反馈内容 *</label>
            <Textarea
              placeholder="请详细描述您的问题或建议（建议附上页面路径、复现步骤），越详细越有帮助..."
              value={content} onChange={e => setContent(e.target.value)} rows={6} maxLength={2000}
            />
            <p className="text-xs text-muted-foreground mt-1">{content.length} / 2000</p>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">联系方式（可选）</label>
            <Input placeholder="邮箱或站内昵称，方便我们回复您" value={contact} onChange={e => setContact(e.target.value)} maxLength={100} />
          </div>

          {err && (
            <div className="flex items-start gap-2 text-xs text-red-600 bg-red-50 border border-red-100 rounded p-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{err}</span>
            </div>
          )}

          <Button
            className="w-full btn-orange border-none py-5 text-base"
            disabled={!type || content.trim().length < 5 || loading}
            onClick={handleSubmit}
          >
            {loading ? "提交中..." : "提交反馈"}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            提交即表示同意 <Link href="/terms" className="text-primary">用户协议</Link> 和 <Link href="/privacy" className="text-primary">隐私政策</Link>
          </p>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
