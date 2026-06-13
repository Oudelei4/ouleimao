import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2 } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";

const TYPES = ["AI视频", "AI图片", "AI写作", "AI头像写真", "AI数字人", "AI短剧", "AI自动化", "AI网站/工具", "想象成片", "其他"];
const VIS = [
  { v: "public", label: "全部可见" },
  { v: "platform", label: "仅平台用户" },
  { v: "private", label: "仅自己" },
];

export default function WorksPostPage() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({
    title: "", workType: "", aiTools: "", description: "", workUrl: "",
    isOriginal: true, hasAuthorization: false, visibility: "public",
  });
  const [aiToolTags, setAiToolTags] = useState<string[]>([]);
  const [workMedia, setWorkMedia] = useState<MediaItem[]>([]);
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/works/post");
  }, [user, loading, navigate]);

  const m = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/works-showcase", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          aiTools: aiToolTags.length > 0 ? aiToolTags.join(" / ") : form.aiTools,
          mediaIds: workMedia.map(m => m.id),
        }),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || "发布失败"); }
      return r.json();
    },
    onSuccess: () => setDone(true),
    onError: (e: any) => toast({ title: "发布失败", description: e.message, variant: "destructive" }),
  });

  if (done) return (
    <>
      <MobileHeader title="发布作品" back="/my" />
      <div className="bg-white min-h-[100dvh]">
        <div className="container mx-auto px-4 py-20 max-w-lg text-center">
          <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-[#52C41A]" />
          </div>
          <h1 className="text-2xl font-bold mb-3">作品发布成功</h1>
          <p className="text-muted-foreground mb-8">已上架到「作品橱窗」，需求方可以看到你的实力。</p>
          <Button className="w-full" style={{ background: "#1677FF", color: "#fff" }} onClick={() => navigate("/my")}>返回我的</Button>
        </div>
      </div>
    </>
  );

  return (
    <>
    <MobileHeader title="发布作品" subtitle="上架到作品橱窗 · 让需求方看到你" back="/my" />
    <div className="bg-white min-h-[100dvh]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 160px)" }}>
      <div className="px-4 py-4 max-w-2xl mx-auto space-y-4">

        {/* 主输入：标题 + 说明 */}
        <div className="space-y-3">
          <Input value={form.title} onChange={e => set("title", e.target.value)}
            placeholder="作品标题，例如：30秒商业短片 - 国潮咖啡"
            className="h-11 text-base" />
          <Textarea rows={4} value={form.description} onChange={e => set("description", e.target.value)}
            placeholder="作品说明：背景、亮点、用途、耗时……" />
        </div>

        {/* 素材上传 */}
        <div className="pt-2">
          <div className="text-sm font-medium mb-2">作品素材 <span className="text-xs font-normal text-muted-foreground">（优先上传图片/视频）</span></div>
          <MediaUpload value={workMedia} onChange={setWorkMedia} maxItems={6}
            label="添加图片/截图/视频展示这件作品" sourcePage="works.post" />
          <Input value={form.workUrl} onChange={e => set("workUrl", e.target.value)}
            placeholder="参考链接（可选）：B 站 / 抖音 / 网盘"
            className="mt-2 h-10" />
        </div>

        {/* 作品类型 - 横排 */}
        <div className="pt-2">
          <div className="text-sm font-medium mb-2">作品类型 <span className="text-[#FF4D4F]">*</span></div>
          <div className="flex flex-wrap gap-1.5">
            {TYPES.map(t => (
              <button key={t} type="button" onClick={() => set("workType", t)}
                className={`px-2.5 py-1.5 rounded-full text-xs border transition-colors ${form.workType === t ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200 text-foreground hover:border-[#1677FF]/40"}`}>{t}</button>
            ))}
          </div>
        </div>

        {/* 使用工具 */}
        <div className="pt-2">
          <div className="text-sm font-medium mb-2">使用工具 <span className="text-xs font-normal text-muted-foreground">（可选）</span></div>
          <CustomTagsInput value={aiToolTags} onChange={setAiToolTags} />
          <div className="text-[11px] text-muted-foreground mt-1.5">如：可灵 / Sora / Runway / MJ / AE / Dify</div>
        </div>

        {/* 高级选项 - 折叠 */}
        <details className="border-t border-b py-2 -mx-4 px-4 group">
          <summary className="text-sm text-foreground cursor-pointer list-none flex items-center justify-between py-1">
            <span>更多选项（原创声明 / 可见范围）</span>
            <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
            <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
          </summary>
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between py-1">
              <div className="text-sm">原创作品</div>
              <Switch checked={form.isOriginal} onCheckedChange={v => set("isOriginal", v)} />
            </div>
            <div className="flex items-center justify-between py-1">
              <div className="text-sm">已获得展示授权</div>
              <Switch checked={form.hasAuthorization} onCheckedChange={v => set("hasAuthorization", v)} />
            </div>
            <div>
              <div className="text-sm mb-2">可见范围</div>
              <div className="flex gap-1.5">
                {VIS.map(o => (
                  <button key={o.v} type="button" onClick={() => set("visibility", o.v)}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs border ${form.visibility === o.v ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200"}`}>{o.label}</button>
                ))}
              </div>
            </div>
          </div>
        </details>
      </div>

      {/* sticky 底部发布按钮 - z-[60] 高于 BottomNav(z-50)；移动端避让 56px 底栏；桌面端 bottom:0 */}
      <div className="fixed left-0 right-0 z-[60] bg-white border-t px-4 pt-3 bottom-[calc(env(safe-area-inset-bottom)+56px)] md:bottom-0"
        style={{ paddingBottom: "12px" }}>
        <div className="max-w-2xl mx-auto">
          <Button className="w-full h-12 text-base font-bold border-none"
            style={{ background: "#1677FF", color: "#fff" }}
            disabled={m.isPending || !form.title || !form.workType || !form.description}
            onClick={() => m.mutate()}>
            {m.isPending ? "发布中..." : "发布作品"}
          </Button>
        </div>
      </div>
    </div>
    </>
  );
}
