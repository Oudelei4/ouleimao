import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { CustomTagsInput } from "@/components/CustomTagsInput";

const TYPES = ["教程", "需求模板", "分镜模板", "提示词包", "选题包", "避坑清单", "工具清单", "接单手册", "工作流模板", "案例拆解"];

export default function ResourceEdit() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const back = `/resources/${id}`;

  const { data: r, isLoading } = useQuery<any>({
    queryKey: [`/api/resources/${id}`],
    queryFn: async () => { const r = await fetch(`/api/resources/${id}`); if (!r.ok) return null; return r.json(); },
    enabled: !!id,
  });

  const [title, setTitle] = useState("");
  const [resourceType, setResourceType] = useState("教程");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [suitableFor, setSuitableFor] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { if (!authLoading && !user) navigate(`/login?next=/resources/${id}/edit`); }, [user, authLoading, navigate, id]);

  useEffect(() => {
    if (r && !hydrated) {
      setTitle(r.title || "");
      setResourceType(r.resourceType || "教程");
      setSummary(r.summary || "");
      setContent(r.content || "");
      setSuitableFor(r.suitableFor || "");
      setTags(r.tags || []);
      setMedia((r.media || []).map((m: any) => ({ id: m.id, kind: m.kind, mediaUrl: m.mediaUrl, mimeType: m.mimeType })));
      setHydrated(true);
    }
  }, [r, hydrated]);

  const m = useMutation({
    mutationFn: async () => {
      const body: any = {
        title: title.trim(), resourceType, summary, content, suitableFor, tags,
        mediaIds: media.map(x => x.id),
      };
      const resp = await fetch(`/api/resources/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.error || "保存失败");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/resources/${id}`] });
      qc.invalidateQueries({ queryKey: ["/api/resources/mine/all"] });
      qc.invalidateQueries({ queryKey: ["/api/resources"] });
      toast({ title: "已保存", description: "重新提交后将进入待审核" });
      navigate(back);
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading || !r) {
    return <><MobileHeader title="编辑资料" back={back} /><div className="bg-white min-h-[100dvh]"><div className="container mx-auto px-4 py-6 max-w-2xl"><Skeleton className="h-64 w-full" /></div></div></>;
  }
  if (user && r.ownerId !== user.id) {
    return <><MobileHeader title="编辑资料" back={back} /><div className="bg-white min-h-[100dvh]"><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">无权限编辑该内容<div className="mt-4"><Link href={back}><Button variant="outline">返回</Button></Link></div></div></div></>;
  }
  if (r.isOfficialExample) {
    return <><MobileHeader title="编辑资料" back={back} /><div className="bg-white min-h-[100dvh]"><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">官方示例不可编辑</div></div></>;
  }

  const canSave = title.trim().length >= 4 && summary.trim().length >= 10 && !m.isPending;

  return (
    <>
      <MobileHeader title="编辑资料" subtitle="保存后将重新进入审核" back={back} />
      <div className="bg-white min-h-[100dvh]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 96px)" }}>
        <div className="px-4 py-4 max-w-2xl mx-auto space-y-4">

          <div className="space-y-3">
            <Input value={title} onChange={e => setTitle(e.target.value.slice(0, 80))}
              placeholder="资料标题" className="h-11 text-base" />
            <Textarea rows={2} value={summary} onChange={e => setSummary(e.target.value.slice(0, 200))}
              placeholder="一句话简介" />
          </div>

          <div className="pt-1">
            <div className="text-sm font-medium mb-2">素材</div>
            <MediaUpload value={media} onChange={setMedia} maxItems={6} label="添加图片 / 视频" sourcePage="resources.edit" />
          </div>

          <div className="pt-1">
            <div className="text-sm font-medium mb-2">类型</div>
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map(t => (
                <button key={t} type="button" onClick={() => setResourceType(t)}
                  className={`px-2.5 py-1.5 rounded-full text-xs border transition-colors ${resourceType === t ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200"}`}>{t}</button>
              ))}
            </div>
          </div>

          <details className="border-t border-b py-2 -mx-4 px-4 group">
            <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
              <span>详细内容 / 适合谁</span>
              <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
              <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <div className="text-xs text-muted-foreground mb-1">适合谁</div>
                <Textarea rows={2} value={suitableFor} onChange={e => setSuitableFor(e.target.value.slice(0, 200))} />
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">详细内容</div>
                <Textarea rows={5} value={content} onChange={e => setContent(e.target.value.slice(0, 5000))} />
              </div>
            </div>
          </details>

          <details className="border-b py-2 -mx-4 px-4 group">
            <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
              <span>标签</span>
              <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
              <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
            </summary>
            <div className="mt-3"><CustomTagsInput value={tags} onChange={setTags} /></div>
          </details>

          <div className="text-[11px] text-muted-foreground pt-2">
            保存后将重新提交平台审核，审核通过后再次展示。
          </div>
        </div>

        <div className="fixed left-0 right-0 z-40 bg-white border-t px-4 pt-3"
          style={{ bottom: 0, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <div className="max-w-2xl mx-auto grid grid-cols-2 gap-2">
            <Link href={back}><Button variant="outline" className="w-full h-12">取消</Button></Link>
            <Button className="h-12 text-base font-bold text-white border-none" style={{ background: "#FF7A00" }} disabled={!canSave} onClick={() => m.mutate()}>
              {m.isPending ? "保存中..." : "保存修改"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
