import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2 } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { RECOMMENDED_TAGS } from "@/lib/recommended-tags";

const TYPES = ["教程", "需求模板", "分镜模板", "提示词包", "选题包", "避坑清单", "工具清单", "接单手册", "工作流模板", "案例拆解"];

export default function ResourcePost() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [done, setDone] = useState(false);

  const [form, setForm] = useState({
    title: "", resourceType: "", summary: "", content: "", suitableFor: "",
    tags: [] as string[], customTags: [] as string[], links: "",
    isFree: true, isOneYuan: false, allowDm: true,
  });
  const [resourceMedia, setResourceMedia] = useState<MediaItem[]>([]);
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));
  const toggleTag = (t: string) =>
    setForm(f => ({ ...f, tags: f.tags.includes(t) ? f.tags.filter(x => x !== t) : [...f.tags, t] }));

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/resources/post");
  }, [user, loading, navigate]);

  const m = useMutation({
    mutationFn: async () => {
      const allTags = Array.from(new Set([...form.tags, ...form.customTags]));
      const links = form.links.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
      const body = {
        title: form.title, resourceType: form.resourceType, summary: form.summary,
        content: form.content, suitableFor: form.suitableFor, tags: allTags,
        resourceLinks: links, isFree: form.isFree, isOneYuan: form.isOneYuan, allowDm: form.allowDm,
        mediaIds: resourceMedia.map(m => m.id),
      };
      const r = await fetch("/api/resources", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || "提交失败"); }
      return r.json();
    },
    onSuccess: () => setDone(true),
    onError: (e: any) => toast({ title: "提交失败", description: e.message, variant: "destructive" }),
  });

  if (done) return (
    <>
      <MobileHeader title="发布资料" back="/my" />
      <div className="bg-white min-h-[100dvh]">
        <div className="container mx-auto px-4 py-20 max-w-lg text-center">
          <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-[#52C41A]" />
          </div>
          <h1 className="text-2xl font-bold mb-3">已提交审核</h1>
          <p className="text-muted-foreground mb-8">平台审核后会展示在「资料模板区」，审核结果可在「我的资料」中查看。</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="outline" onClick={() => navigate("/my/resources")}>我的资料</Button>
            <Button className="text-white border-none" style={{ background: "#FF7A00" }} onClick={() => navigate("/resources")}>逛资料区</Button>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <MobileHeader title="发布资料" subtitle="教程 / 模板 / 提示词包 / 避坑清单" back="/my" />
      <div className="bg-white min-h-[100dvh]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 96px)" }}>
        <div className="px-4 py-4 max-w-2xl mx-auto space-y-4">

          {/* 主输入 */}
          <div className="space-y-3">
            <Input value={form.title} onChange={e => set("title", e.target.value.slice(0, 80))}
              placeholder="资料标题，例如：AI 短剧角色一致性 提示词包 v1"
              className="h-11 text-base" />
            <Textarea rows={2} value={form.summary} onChange={e => set("summary", e.target.value.slice(0, 200))}
              placeholder="一句话简介：50 字内说清楚能帮别人解决什么 *" />
            <div className="text-[11px] text-muted-foreground text-right -mt-2">{form.summary.length}/200</div>
          </div>

          {/* 素材 */}
          <div className="pt-1">
            <div className="text-sm font-medium mb-2">资料素材 <span className="text-xs font-normal text-muted-foreground">（截图 / 图片 / 视频）</span></div>
            <MediaUpload value={resourceMedia} onChange={setResourceMedia} maxItems={6}
              label="添加截图 / 图片 / 视频" sourcePage="resources.post" />
          </div>

          {/* 资料类型 - 横排 */}
          <div className="pt-1">
            <div className="text-sm font-medium mb-2">资料类型 <span className="text-[#FF4D4F]">*</span></div>
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map(t => (
                <button key={t} type="button" onClick={() => set("resourceType", t)}
                  className={`px-2.5 py-1.5 rounded-full text-xs border transition-colors ${form.resourceType === t ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200 text-foreground hover:border-[#1677FF]/40"}`}>{t}</button>
              ))}
            </div>
          </div>

          {/* 详细内容 - 折叠 */}
          <details className="border-t border-b py-2 -mx-4 px-4 group">
            <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
              <span>详细内容 / 适合谁 <span className="text-xs text-muted-foreground">（可选）</span></span>
              <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
              <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <div className="text-xs text-muted-foreground mb-1">适合谁</div>
                <Input value={form.suitableFor} onChange={e => set("suitableFor", e.target.value.slice(0, 200))}
                  placeholder="例如：刚开始做 AI 短剧的内容创作者" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">详细内容</div>
                <Textarea rows={5} value={form.content} onChange={e => set("content", e.target.value.slice(0, 5000))}
                  placeholder="大纲、目录、提示词示例、图片说明……" />
                <div className="text-[11px] text-muted-foreground mt-1 text-right">{form.content.length}/5000</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">参考链接（每行一个，最多 5 条）</div>
                <Textarea rows={2} value={form.links} onChange={e => set("links", e.target.value)}
                  placeholder="网盘 / 飞书 / 语雀 / Notion 链接（避免带个人微信、QQ、电话）" />
              </div>
            </div>
          </details>

          {/* 标签 - 折叠 */}
          <details className="border-b py-2 -mx-4 px-4 group">
            <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
              <span>标签 <span className="text-xs text-muted-foreground">（推荐 + 自定义）</span></span>
              <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
              <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
            </summary>
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {RECOMMENDED_TAGS.map(t => (
                  <button key={t} type="button" onClick={() => toggleTag(t)}
                    className={`px-2.5 py-1 rounded-md text-xs border ${form.tags.includes(t) ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200"}`}>{t}</button>
                ))}
              </div>
              <CustomTagsInput value={form.customTags} onChange={v => set("customTags", v)} />
            </div>
          </details>

          {/* 选项行 */}
          <div className="divide-y border-y -mx-4">
            <div className="flex items-center justify-between px-4 py-2.5">
              <div className="text-sm">免费资料</div>
              <Switch checked={form.isFree} onCheckedChange={v => { set("isFree", v); if (v) set("isOneYuan", false); }} />
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <div>
                <div className="text-sm">¥1 体验区</div>
                <div className="text-[11px] text-muted-foreground">
                  {form.isOneYuan ? <span className="text-[#FF7A00] font-semibold">固定 ¥1，不可更改</span> : "标记后价格强制为 ¥1，适合低门槛体验内容"}
                </div>
              </div>
              <Switch checked={form.isOneYuan} disabled={form.isFree} onCheckedChange={v => set("isOneYuan", v)} />
            </div>
            {form.isOneYuan && (
              <div className="px-4 py-2 bg-orange-50 text-xs text-orange-700 border-b border-[#FFE0CC]">
                ⚠️ 标记为低门槛体验后，内容价格固定为 ¥1，后端会强制校验。如需定更高价格请发布「服务包」。
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-2.5">
              <div className="text-sm">允许私信咨询</div>
              <Switch checked={form.allowDm} onCheckedChange={v => set("allowDm", v)} />
            </div>
          </div>

          <div className="text-[11px] text-muted-foreground pt-2">
            提交即代表你确认：内容为本人原创或已获授权，未含敏感信息和个人联系方式
          </div>
        </div>

        {/* sticky 底部 */}
        <div className="fixed left-0 right-0 z-40 bg-white border-t px-4 pt-3"
          style={{ bottom: 0, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <div className="max-w-2xl mx-auto">
            <Button className="w-full h-12 text-base font-bold border-none"
              style={{ background: "#FF7A00", color: "#fff" }}
              disabled={m.isPending || !form.title || !form.resourceType || !form.summary}
              onClick={() => m.mutate()}>
              {m.isPending ? "提交中..." : "提交审核"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
