import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import { Plus, Trash2, Pencil } from "lucide-react";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { QUOTE_MODE_OPTIONS, quoteText, type QuoteMode } from "@/lib/quote";

type Svc = {
  id: number; title: string; category: string; summary: string;
  priceMin: number | null; priceMax: number | null; period: string;
  quoteMode: string | null; startingPrice: number | null; fixedPrice: number | null; quoteNote: string | null;
  deliverables: string; needBuyerProvide: string; revisionCount: number; supportPhased: boolean;
  skills: string[]; workLinks: string[]; publishTpl: string | null;
  status: string; isOfficialExample: boolean; isHomeRecommended: boolean; auditNote: string | null;
};

const CATEGORIES = ["AI视频", "小工具", "学习", "本地商家", "自媒体", "AI自动化", "灵感", "快单"];

function StatusBadge({ status }: { status: string }) {
  if (status === "approved") return <Badge className="badge-success text-[10px]">已通过</Badge>;
  if (status === "hidden") return <Badge className="badge-default text-[10px]">已隐藏</Badge>;
  return <Badge className="badge-warning text-[10px]">待审核</Badge>;
}

export default function MyServices() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editId, setEditId] = useState<number | "new" | null>(null);
  const [serviceMedia, setServiceMedia] = useState<MediaItem[]>([]);
  const [form, setForm] = useState({
    title: "", category: CATEGORIES[0], summary: "",
    quoteMode: "negotiable" as QuoteMode,
    startingPrice: "", fixedPrice: "", quoteNote: "",
    period: "", deliverables: "",
    needBuyerProvide: "", revisionCount: "2", supportPhased: false,
    skills: "", workLinks: "",
  });

  useEffect(() => { if (!loading && !user) navigate("/login?next=/my/services"); }, [user, loading, navigate]);

  const { data = [], isLoading } = useQuery<Svc[]>({
    queryKey: ["/api/services/mine/all"],
    queryFn: async () => {
      const r = await fetch("/api/services/mine/all", { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  function resetForm(s?: Svc) {
    setServiceMedia([]);
    if (s) {
      setForm({
        title: s.title, category: s.category, summary: s.summary,
        quoteMode: ((s.quoteMode as QuoteMode) || "negotiable"),
        startingPrice: s.startingPrice ? String(s.startingPrice) : "",
        fixedPrice: s.fixedPrice ? String(s.fixedPrice) : "",
        quoteNote: s.quoteNote || "",
        period: s.period || "", deliverables: s.deliverables || "",
        needBuyerProvide: s.needBuyerProvide || "",
        revisionCount: String(s.revisionCount || 2), supportPhased: s.supportPhased,
        skills: (s.skills || []).join(","), workLinks: (s.workLinks || []).join("\n"),
      });
    } else {
      setForm({
        title: "", category: CATEGORIES[0], summary: "",
        quoteMode: "negotiable", startingPrice: "", fixedPrice: "", quoteNote: "",
        period: "", deliverables: "",
        needBuyerProvide: "", revisionCount: "2", supportPhased: false,
        skills: "", workLinks: "",
      });
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        title: form.title, category: form.category, summary: form.summary,
        quoteMode: form.quoteMode,
        startingPrice: form.quoteMode === "starting" && form.startingPrice ? parseInt(form.startingPrice, 10) : null,
        fixedPrice: form.quoteMode === "fixed" && form.fixedPrice ? parseInt(form.fixedPrice, 10) : null,
        quoteNote: form.quoteNote || null,
        priceMin: null, priceMax: null,
        period: form.period, deliverables: form.deliverables,
        needBuyerProvide: form.needBuyerProvide,
        revisionCount: parseInt(form.revisionCount, 10) || 2,
        supportPhased: form.supportPhased || form.quoteMode === "staged",
        skills: form.skills.split(",").map(s => s.trim()).filter(Boolean).slice(0, 10),
        workLinks: form.workLinks.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 5),
        mediaIds: serviceMedia.map(m => m.id),
      };
      const url = editId === "new" ? "/api/services" : `/api/services/${editId}`;
      const method = editId === "new" ? "POST" : "PATCH";
      const r = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json()).error || "保存失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: editId === "new" ? "服务包已提交" : "已更新", description: "提交后会进入审核，通过后才会展示在 /services。" });
      setEditId(null);
      qc.invalidateQueries({ queryKey: ["/api/services/mine/all"] });
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  const delMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/services/${id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error("删除失败");
    },
    onSuccess: () => {
      toast({ title: "已删除" });
      qc.invalidateQueries({ queryKey: ["/api/services/mine/all"] });
    },
  });

  if (!user) return null;

  // 校验：报价方式相应字段
  const quoteOk =
    form.quoteMode === "negotiable" || form.quoteMode === "staged" ||
    (form.quoteMode === "starting" && parseInt(form.startingPrice || "0", 10) > 0) ||
    (form.quoteMode === "fixed" && parseInt(form.fixedPrice || "0", 10) > 0);

  return (
    <div className="bg-white min-h-[100dvh] pb-16">
      <MobileHeader title="我的服务包" subtitle="打包好的常见需求，让买家快速选你" back="/my" />

      <div className="container mx-auto px-4 py-5 max-w-3xl">
        {editId === null ? (
          <>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-muted-foreground">提交后会进入审核，通过后展示在「服务包」页与你的创作者主页</p>
              <Button size="sm" className="bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"
                onClick={() => { resetForm(); setEditId("new"); }}>
                <Plus className="h-3 w-3" /> 新建服务包
              </Button>
            </div>

            {isLoading ? (
              <div className="text-center py-16 text-sm text-muted-foreground">加载中...</div>
            ) : data.length === 0 ? (
              <div className="bg-white rounded-2xl border p-8 text-center">
                <div className="text-sm font-medium mb-1">还没有服务包</div>
                <p className="text-xs text-muted-foreground mb-4">把你常做的需求打包成一个固定方向的「服务包」，自填报价方式（面议/起步价/固定价/按阶段），买家会更容易找到你。</p>
                <Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90" onClick={() => { resetForm(); setEditId("new"); }}>
                  新建第一个服务包
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.map(s => (
                  <div key={s.id} className="bg-white rounded-2xl border p-4">
                    <div className="flex items-start justify-between gap-2 flex-wrap mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{s.title}</span>
                        <StatusBadge status={s.status} />
                        {s.isOfficialExample && <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>官方示例</Badge>}
                        {s.isHomeRecommended && <Badge className="text-[10px]" style={{ background: "#FFD21E", color: "#1F1F1F" }}>首页推荐</Badge>}
                      </div>
                      <div className="flex items-center gap-1">
                        {s.status === "approved" && <Link href={`/services/db-${s.id}`}><Button size="sm" variant="outline">查看</Button></Link>}
                        <Button size="sm" variant="outline" onClick={() => { resetForm(s); setEditId(s.id); }}><Pencil className="h-3 w-3" /></Button>
                        <Button size="sm" variant="outline" className="text-destructive" onClick={() => { if (confirm("确认删除？")) delMutation.mutate(s.id); }}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-2 mb-1">{s.summary}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {s.category} · <span className="text-[#FF7A00] font-medium">{quoteText(s.quoteMode, s.startingPrice, s.fixedPrice)}</span> · {s.period || "周期未填"}
                    </div>
                    {s.auditNote && (
                      <div className="mt-2 p-2 rounded bg-amber-50 text-[11px] text-amber-700">审核备注：{s.auditNote}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="bg-white border rounded-xl px-4 py-4 space-y-4" style={{ paddingBottom: 16, marginBottom: "calc(env(safe-area-inset-bottom) + 80px)" }}>
            <div>
              <div className="text-sm font-bold">{editId === "new" ? "新建服务包" : "编辑服务包"}</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">提交后进入审核。请用真实能交付的内容；禁止伪造数据。</p>
            </div>

            {/* 主输入 */}
            <div className="space-y-3">
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value.slice(0, 80) }))}
                placeholder="服务名，例如：ComfyUI 安装与排错" className="h-11 text-base" />
              <Textarea rows={2} value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value.slice(0, 200) }))}
                placeholder="一段话说明：客户能拿到什么、解决什么问题（≤200 字） *" />
              <Textarea rows={2} value={form.deliverables} onChange={e => setForm(f => ({ ...f, deliverables: e.target.value.slice(0, 500) }))}
                placeholder="交付物：客户最终拿到什么 *" />
            </div>

            {/* 报价方式 - 横排药丸 + 单色边框 */}
            <div>
              <div className="text-sm font-medium mb-2">报价方式 <span className="text-[#FF4D4F]">*</span> <span className="text-[10px] text-muted-foreground font-normal">（平台不定价，你自己选）</span></div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {QUOTE_MODE_OPTIONS.map(opt => (
                  <button key={opt.value} type="button"
                    onClick={() => setForm(f => ({ ...f, quoteMode: opt.value }))}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      form.quoteMode === opt.value ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200 hover:border-[#1677FF]/40"
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {form.quoteMode === "starting" && (
                <Input type="number" min={1} value={form.startingPrice}
                  onChange={e => setForm(f => ({ ...f, startingPrice: e.target.value }))} placeholder="起步价（元，整数）" className="h-10" />
              )}
              {form.quoteMode === "fixed" && (
                <Input type="number" min={1} value={form.fixedPrice}
                  onChange={e => setForm(f => ({ ...f, fixedPrice: e.target.value }))} placeholder="固定服务价（元，整数）" className="h-10" />
              )}
              {(form.quoteMode === "starting" || form.quoteMode === "fixed") && (
                <Input value={form.quoteNote} onChange={e => setForm(f => ({ ...f, quoteNote: e.target.value.slice(0, 200) }))}
                  placeholder="补充说明，例如：含 2 次免费修改" className="h-10 mt-2" />
              )}
              {form.quoteMode === "staged" && (
                <div className="text-[11px] text-muted-foreground">前台显示「按阶段报价」，具体阶段在私聊里和买家确认。</div>
              )}
              {form.quoteMode === "negotiable" && (
                <div className="text-[11px] text-muted-foreground">前台显示「沟通后报价」，买家联系后再报价。</div>
              )}
            </div>

            {/* 分类 + 周期 - 细长条 */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="text-xs text-muted-foreground mb-1">分类 <span className="text-[#FF4D4F]">*</span></div>
                <select className="w-full h-10 px-2 border rounded-md text-sm bg-white" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">交付周期 <span className="text-[#FF4D4F]">*</span></div>
                <Input value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value.slice(0, 50) }))} placeholder="如 1-3 天" className="h-10" />
              </div>
            </div>

            {/* 素材 */}
            <div>
              <div className="text-sm font-medium mb-2">服务包封面 / 案例素材 <span className="text-xs text-muted-foreground font-normal">（强烈建议）</span></div>
              <MediaUpload value={serviceMedia} onChange={setServiceMedia} maxItems={6}
                label="添加图片 / 截图 / 视频展示这个服务包" sourcePage="services.post" />
            </div>

            {/* 高级选项 - 折叠 */}
            <details className="border-t border-b py-2 -mx-4 px-4 group">
              <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
                <span>更多选项（需要买家提供 / 修改次数 / 技能 / 作品链接）</span>
                <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
                <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
              </summary>
              <div className="mt-3 space-y-3">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">需要买家提供</div>
                  <Textarea rows={2} value={form.needBuyerProvide} onChange={e => setForm(f => ({ ...f, needBuyerProvide: e.target.value.slice(0, 500) }))} placeholder="操作系统、报错截图、是否能远程协助" />
                </div>
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">修改次数</div>
                    <Input type="number" value={form.revisionCount} onChange={e => setForm(f => ({ ...f, revisionCount: e.target.value }))} className="h-10" />
                  </div>
                  <label className="flex items-center gap-2 text-sm pb-2">
                    <Checkbox checked={form.supportPhased} onCheckedChange={(v) => setForm(f => ({ ...f, supportPhased: !!v }))} />
                    <span>支持分阶段交付</span>
                  </label>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">技能标签（英文逗号分隔，≤10 个）</div>
                  <Input value={form.skills} onChange={e => setForm(f => ({ ...f, skills: e.target.value }))} placeholder="ComfyUI, Stable Diffusion" className="h-10" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">作品链接（每行一个，≤5 条）</div>
                  <Textarea rows={2} value={form.workLinks} onChange={e => setForm(f => ({ ...f, workLinks: e.target.value }))} placeholder="https://..." />
                </div>
              </div>
            </details>

            <div className="text-[11px] text-muted-foreground">
              请勿在描述中放微信、QQ、电话等外部联系方式；不实信息会被驳回。
            </div>

            {!quoteOk && (
              <div className="text-[11px] text-[#FF4D4F]">
                {form.quoteMode === "starting" ? "请填写起步价" : form.quoteMode === "fixed" ? "请填写固定服务价" : ""}
              </div>
            )}

            {/* sticky 底部 */}
            <div className="fixed left-0 right-0 z-40 bg-white border-t px-4 pt-3"
              style={{ bottom: 0, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
              <div className="max-w-3xl mx-auto grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-12" onClick={() => setEditId(null)}>取消</Button>
                <Button className="h-12 text-base font-bold text-white border-none"
                  style={{ background: "#1677FF" }}
                  disabled={!form.title || !form.summary || !form.period || !form.deliverables || !quoteOk || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}>
                  {saveMutation.isPending ? "提交中..." : "提交并送审"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
