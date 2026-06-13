import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

const REASONS = [
  "虚假宣传/欺诈",
  "恶意不付款",
  "虚假交付/交付质量严重不符",
  "私下交易引导",
  "骚扰/威胁",
  "发布违规内容",
  "侵权（版权/商标等）",
  "其他违规行为",
];

export default function Report() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    targetType: "user", targetId: "", reason: "", description: ""
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form)
      });
      if (!r.ok) throw new Error("提交失败");
      return r.json();
    },
    onSuccess: () => setSubmitted(true),
    onError: () => toast({ title: "提交失败", variant: "destructive" }),
  });

  if (submitted) {
    return (
      <>
        <MobileHeader title="举报" back="/" />
        <div className="container mx-auto px-4 py-20 max-w-md text-center pb-24 md:pb-10">
          <CheckCircle2 className="w-16 h-16 text-[#52C41A] mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">举报已提交</h2>
          <p className="text-muted-foreground mb-6">我们会在3个工作日内处理您的举报，感谢维护平台安全。</p>
          <Button onClick={() => setSubmitted(false)} variant="outline">再次举报</Button>
        </div>
      </>
    );
  }

  return (
    <>
    <MobileHeader title="举报违规" back="/" />
    <div className="container mx-auto px-4 py-8 max-w-xl pb-24 md:pb-10">
      <div className="mb-8">
        <Badge className="badge-danger mb-3"><AlertTriangle className="h-3 w-3 mr-1" />举报</Badge>
        <h1 className="text-2xl font-bold mb-1">举报违规行为</h1>
        <p className="text-muted-foreground text-sm">您的举报将被认真对待，我们保护举报人隐私</p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div>
            <label className="text-sm font-medium mb-2 block">举报对象类型</label>
            <div className="flex gap-2">
              {[
                { v: "user", l: "用户" }, { v: "task", l: "任务" }, { v: "order", l: "订单" }, { v: "work", l: "作品" }
              ].map(o => (
                <button key={o.v} onClick={() => setForm(f => ({ ...f, targetType: o.v }))}
                  className={`px-4 py-2 rounded-lg text-sm border transition-colors ${form.targetType === o.v ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}>
                  {o.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">对象ID</label>
            <Input placeholder={`请输入被举报${form.targetType === "user" ? "用户" : form.targetType}的ID`} value={form.targetId} onChange={e => setForm(f => ({ ...f, targetId: e.target.value }))} />
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">举报原因 *</label>
            <div className="flex flex-wrap gap-2">
              {REASONS.map(r => (
                <button key={r} onClick={() => setForm(f => ({ ...f, reason: r }))}
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${form.reason === r ? "bg-destructive text-destructive-foreground border-destructive" : "border-border hover:border-destructive/50"}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">详细说明 *</label>
            <Textarea
              placeholder="请描述违规的具体情况，并提供截图链接或订单号等证据..."
              value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={5}
            />
          </div>

          <div className="p-3 bg-amber-50 rounded-lg text-xs text-amber-700">
            <AlertTriangle className="inline h-3.5 w-3.5 mr-1" />恶意举报（无实质证据、针对正常用户）将影响您的信用分，请确认情况属实后再提交。
          </div>

          <Button
            className="w-full bg-destructive hover:bg-red-600 text-white border-none py-5 text-base"
            disabled={!form.reason || !form.description || !form.targetId || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "提交中..." : "提交举报"}
          </Button>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
