import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";

const CATEGORIES = [
  "AI视频", "想象成片", "小工具", "学习", "商家",
  "自媒体", "自动化", "灵感", "快单", "其它",
];

export default function TaskEdit() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: task, isLoading } = useQuery<any>({
    queryKey: [`/api/tasks/${id}`],
    queryFn: async () => { const r = await fetch(`/api/tasks/${id}`); if (!r.ok) return null; return r.json(); },
    enabled: !!id,
  });

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [budgetType, setBudgetType] = useState<"fixed" | "range" | "negotiable">("negotiable");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [budgetFixed, setBudgetFixed] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { if (!authLoading && !user) navigate(`/login?next=/tasks/${id}/edit`); }, [user, authLoading, navigate, id]);

  useEffect(() => {
    if (task && !hydrated) {
      setTitle(task.title || "");
      setCategory(task.category || "");
      setDescription(task.description || "");
      setBudgetType(task.budgetType || "negotiable");
      setBudgetMin(task.budgetMin != null ? String(task.budgetMin) : "");
      setBudgetMax(task.budgetMax != null ? String(task.budgetMax) : "");
      setBudgetFixed(task.budgetFixed != null ? String(task.budgetFixed) : "");
      setDeliveryDays(task.deliveryDays != null ? String(task.deliveryDays) : "");
      setMedia((task.media || []).map((m: any) => ({ id: m.id, kind: m.kind, mediaUrl: m.mediaUrl, mimeType: m.mimeType })));
      setHydrated(true);
    }
  }, [task, hydrated]);

  const m = useMutation({
    mutationFn: async () => {
      const body: any = {
        title: title.trim(),
        description: description.trim(),
        category,
        deliveryDays: deliveryDays ? parseInt(deliveryDays, 10) : null,
        mediaIds: media.map(x => x.id),
      };
      if (budgetType === "fixed") body.budgetFixed = budgetFixed ? parseInt(budgetFixed, 10) : null;
      else if (budgetType === "range") {
        body.budgetMin = budgetMin ? parseInt(budgetMin, 10) : null;
        body.budgetMax = budgetMax ? parseInt(budgetMax, 10) : null;
      }
      const r = await fetch(`/api/tasks/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}`] });
      qc.invalidateQueries({ queryKey: ["/api/tasks/my"] });
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "已保存", description: "需求大厅和详情页已同步更新" });
      navigate(`/tasks/${id}`);
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading || !task) {
    return <><MobileHeader title="编辑需求" back={`/tasks/${id}`} /><div className="container mx-auto px-4 py-6 max-w-2xl"><Skeleton className="h-64 w-full" /></div></>;
  }
  if (user && task.publisherId !== user.id) {
    return <><MobileHeader title="编辑需求" back={`/tasks/${id}`} /><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">无权限编辑该需求<div className="mt-4"><Link href={`/tasks/${id}`}><Button variant="outline">返回</Button></Link></div></div></>;
  }
  if (task.isOfficialExample) {
    return <><MobileHeader title="编辑需求" back={`/tasks/${id}`} /><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">官方示例不可编辑</div></>;
  }

  const canSave = title.trim().length >= 4 && description.trim().length >= 10 && !!category && !m.isPending;

  return (
    <>
      <MobileHeader title="编辑需求" back={`/tasks/${id}`} />
      <div className="container mx-auto px-4 py-5 max-w-2xl pb-24 space-y-4">
        <div className="text-xs text-muted-foreground bg-gray-50 border border-gray-200 rounded-lg p-3">
          编辑后将立即同步到需求大厅、详情页、我的内容、后台。已产生方案/订单意向时，关键交易状态保持不变，仅更新内容字段。
        </div>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">基本信息</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">标题</div>
              <Input value={title} onChange={e => setTitle(e.target.value.slice(0, 60))} />
              <div className="text-[11px] text-muted-foreground mt-1">{title.length}/60，至少 4 字</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">分类</div>
              <div className="grid grid-cols-3 gap-2">
                {CATEGORIES.map(c => (
                  <button key={c} onClick={() => setCategory(c)}
                    className={`text-sm px-2 py-2 rounded-lg border transition ${category === c ? "border-[#1677FF] bg-blue-50 font-medium text-[#1677FF]" : "border-border"}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">详细描述</div>
              <Textarea rows={6} value={description} onChange={e => setDescription(e.target.value.slice(0, 5000))} />
              <div className="text-[11px] text-muted-foreground mt-1">{description.length}/5000，至少 10 字</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">预算 / 交付</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: "negotiable", l: "面议" },
                { v: "fixed", l: "固定" },
                { v: "range", l: "区间" },
              ].map(b => (
                <button key={b.v} onClick={() => setBudgetType(b.v as any)}
                  className={`text-sm px-2 py-2 rounded-lg border ${budgetType === b.v ? "border-[#1677FF] bg-blue-50 font-medium text-[#1677FF]" : "border-border"}`}>
                  {b.l}
                </button>
              ))}
            </div>
            {budgetType === "fixed" && (
              <Input type="number" placeholder="¥ 固定金额" value={budgetFixed} onChange={e => setBudgetFixed(e.target.value)} />
            )}
            {budgetType === "range" && (
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" placeholder="¥ 最低" value={budgetMin} onChange={e => setBudgetMin(e.target.value)} />
                <Input type="number" placeholder="¥ 最高" value={budgetMax} onChange={e => setBudgetMax(e.target.value)} />
              </div>
            )}
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">接单后几天内完成（1-365，留空 = 可协商）</div>
              <Input type="number" min={1} max={365} placeholder="例如 7" value={deliveryDays} onChange={e => setDeliveryDays(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">参考素材</CardTitle></CardHeader>
          <CardContent>
            <MediaUpload value={media} onChange={setMedia} maxItems={6} label="添加图片 / 截图 / 视频" sourcePage="tasks.edit" />
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Link href={`/tasks/${id}`}><Button variant="outline" className="w-full h-12">取消</Button></Link>
          <Button className="h-12 text-base font-bold text-white border-none" style={{ background: "#1677FF" }} disabled={!canSave} onClick={() => m.mutate()}>
            {m.isPending ? "保存中..." : "保存修改"}
          </Button>
        </div>
      </div>
    </>
  );
}
