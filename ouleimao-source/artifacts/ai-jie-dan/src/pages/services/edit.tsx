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
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { QUOTE_MODE_OPTIONS, type QuoteMode } from "@/lib/quote";

export default function ServiceEdit() {
  const { id } = useParams<{ id: string }>();
  const dbId = id?.startsWith("db-") ? parseInt(id.slice(3), 10) : parseInt(id || "0", 10);
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const back = `/services/db-${dbId}`;

  const { data: svc, isLoading } = useQuery<any>({
    queryKey: [`/api/services/${dbId}`],
    queryFn: async () => { const r = await fetch(`/api/services/${dbId}`); if (!r.ok) return null; return r.json(); },
    enabled: !!dbId,
  });

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [summary, setSummary] = useState("");
  const [period, setPeriod] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [needBuyerProvide, setNeedBuyerProvide] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [quoteMode, setQuoteMode] = useState<QuoteMode>("negotiable");
  const [startingPrice, setStartingPrice] = useState("");
  const [fixedPrice, setFixedPrice] = useState("");
  const [quoteNote, setQuoteNote] = useState("");
  const [revisionCount, setRevisionCount] = useState("2");
  const [notIncluded, setNotIncluded] = useState("");
  const [commercialAllowed, setCommercialAllowed] = useState<boolean | null>(null);
  const [afterSaleNote, setAfterSaleNote] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { if (!authLoading && !user) navigate(`/login?next=/services/${dbId}/edit`); }, [user, authLoading, navigate, dbId]);

  useEffect(() => {
    if (svc && !hydrated) {
      setTitle(svc.title || "");
      setCategory(svc.category || "");
      setSummary(svc.summary || "");
      setPeriod(svc.period || "");
      setDeliverables(svc.deliverables || "");
      setNeedBuyerProvide(svc.needBuyerProvide || "");
      setSkills(svc.skills || []);
      setMedia((svc.media || []).map((m: any) => ({ id: m.id, kind: m.kind, mediaUrl: m.mediaUrl, mimeType: m.mimeType })));
      setQuoteMode((svc.quoteMode as QuoteMode) || "negotiable");
      setStartingPrice(svc.startingPrice ? String(svc.startingPrice) : "");
      setFixedPrice(svc.fixedPrice ? String(svc.fixedPrice) : "");
      setQuoteNote(svc.quoteNote || "");
      setRevisionCount(svc.revisionCount !== undefined ? String(svc.revisionCount) : "2");
      setNotIncluded(svc.notIncluded || "");
      setCommercialAllowed(svc.commercialAllowed ?? null);
      setAfterSaleNote(svc.afterSaleNote || "");
      setHydrated(true);
    }
  }, [svc, hydrated]);

  const m = useMutation({
    mutationFn: async () => {
      const body: any = {
        title: title.trim(), category, summary, period,
        deliverables, needBuyerProvide,
        revisionCount: parseInt(revisionCount, 10) || 2,
        notIncluded: notIncluded || null,
        commercialAllowed,
        afterSaleNote: afterSaleNote || null,
        priceMin: null,
        priceMax: null,
        quoteMode,
        startingPrice: quoteMode === "starting" && startingPrice ? parseInt(startingPrice, 10) : null,
        fixedPrice: quoteMode === "fixed" && fixedPrice ? parseInt(fixedPrice, 10) : null,
        quoteNote: quoteNote || null,
        skills, mediaIds: media.map(x => x.id),
      };
      const r = await fetch(`/api/services/${dbId}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/services/${dbId}`] });
      qc.invalidateQueries({ queryKey: ["/api/services/mine/all"] });
      qc.invalidateQueries({ queryKey: ["/api/services"] });
      toast({ title: "已保存", description: "重新提交后将进入待审核" });
      navigate(back);
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  if (isLoading || !svc) {
    return <><MobileHeader title="编辑服务包" back={back} /><div className="container mx-auto px-4 py-6 max-w-2xl"><Skeleton className="h-64 w-full" /></div></>;
  }
  if (user && svc.ownerId !== user.id) {
    return <><MobileHeader title="编辑服务包" back={back} /><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">无权限编辑该服务包<div className="mt-4"><Link href={back}><Button variant="outline">返回</Button></Link></div></div></>;
  }
  if (svc.isOfficialExample) {
    return <><MobileHeader title="编辑服务包" back={back} /><div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">官方示例不可编辑</div></>;
  }

  const quoteOk =
    quoteMode === "negotiable" || quoteMode === "staged" ||
    (quoteMode === "starting" && parseInt(startingPrice || "0", 10) > 0) ||
    (quoteMode === "fixed" && parseInt(fixedPrice || "0", 10) > 0);
  const canSave = title.trim().length >= 4 && summary.trim().length >= 10 && !!category && quoteOk && !m.isPending;

  return (
    <>
      <MobileHeader title="编辑服务包" back={back} />
      <div className="container mx-auto px-4 py-5 max-w-2xl pb-24 space-y-4">
        <div className="text-xs text-muted-foreground bg-gray-50 border border-gray-200 rounded-lg p-3">
          编辑保存后将重新提交平台审核（pending），审核通过后再次展示。
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">基本信息</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">标题</div>
              <Input value={title} onChange={e => setTitle(e.target.value.slice(0, 80))} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">分类</div>
              <Input value={category} onChange={e => setCategory(e.target.value.slice(0, 20))} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">一句话简介</div>
              <Textarea rows={3} value={summary} onChange={e => setSummary(e.target.value.slice(0, 500))} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">交付周期</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input placeholder="周期，如 3-7 天" value={period} onChange={e => setPeriod(e.target.value)} />
          </CardContent>
        </Card>

        <Card className="border-2 border-[#1677FF]/20 bg-blue-50/30">
          <CardHeader className="pb-2"><CardTitle className="text-sm">报价方式 <span className="text-[10px] text-muted-foreground font-normal">（平台不替你定价，你自己选）</span></CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {QUOTE_MODE_OPTIONS.map(opt => (
                <label key={opt.value}
                  className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-all ${
                    quoteMode === opt.value ? "border-[#1677FF] bg-white shadow-sm" : "border-gray-200 bg-white/60"
                  }`}>
                  <input type="radio" checked={quoteMode === opt.value}
                    onChange={() => setQuoteMode(opt.value)} className="mt-0.5 accent-[#1677FF]" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium">{opt.label}</div>
                    <div className="text-[10px] text-muted-foreground leading-snug">{opt.hint}</div>
                  </div>
                </label>
              ))}
            </div>
            {quoteMode === "starting" && (
              <div>
                <div className="text-xs font-medium mb-1">起步价（元，整数）*</div>
                <Input type="number" min={1} value={startingPrice} onChange={e => setStartingPrice(e.target.value)} placeholder="例：500" />
                <div className="text-[10px] text-muted-foreground mt-1">前台将显示「¥{startingPrice || "xxx"} 起」</div>
              </div>
            )}
            {quoteMode === "fixed" && (
              <div>
                <div className="text-xs font-medium mb-1">固定服务价（元，整数）*</div>
                <Input type="number" min={1} value={fixedPrice} onChange={e => setFixedPrice(e.target.value)} placeholder="例：300" />
                <div className="text-[10px] text-muted-foreground mt-1">前台将显示「¥{fixedPrice || "xxx"}」。当前未接真实支付，金额仅作展示。</div>
              </div>
            )}
            {quoteMode === "staged" && <div className="text-[11px] text-muted-foreground p-2 rounded bg-white border">前台将显示「按阶段报价」，具体阶段在私聊里和买家确认。</div>}
            {quoteMode === "negotiable" && <div className="text-[11px] text-muted-foreground p-2 rounded bg-white border">前台将显示「沟通后报价」，买家联系后再报价。</div>}
            <div>
              <div className="text-[11px] font-medium mb-1 text-muted-foreground">报价补充说明（可选）</div>
              <Input value={quoteNote} onChange={e => setQuoteNote(e.target.value.slice(0, 200))} placeholder="例如：含 2 次免费修改、超出按 ¥100/次" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">交付 / 需要买家提供</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">交付成果（买家会拿到什么）</div>
              <Textarea rows={4} placeholder="你会拿到什么" value={deliverables} onChange={e => setDeliverables(e.target.value.slice(0, 2000))} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">买家需要提供</div>
              <Textarea rows={3} placeholder="需要先准备好什么" value={needBuyerProvide} onChange={e => setNeedBuyerProvide(e.target.value.slice(0, 1000))} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">修改次数</div>
              <Input type="number" min={0} max={99} placeholder="默认 2 次" value={revisionCount} onChange={e => setRevisionCount(e.target.value)} className="w-32" />
              <div className="text-[10px] text-muted-foreground mt-1">超出次数按另行协商，建议在报价补充说明里写清楚</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">不包含 / 商用 / 售后</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">不包含内容（可选）</div>
              <Textarea rows={2} placeholder="例如：不包含配音、不包含原始工程文件、不含多平台格式适配" value={notIncluded} onChange={e => setNotIncluded(e.target.value.slice(0, 500))} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">是否支持商用</div>
              <div className="flex gap-2">
                {([
                  { v: null,  l: "不说明", s: "买家自行咨询" },
                  { v: true,  l: "支持商用", s: "含商业授权" },
                  { v: false, l: "不含商用", s: "如需商用另议" },
                ] as { v: boolean | null; l: string; s: string }[]).map(o => (
                  <button key={String(o.v)} type="button"
                    onClick={() => setCommercialAllowed(o.v)}
                    className={`flex-1 p-2 rounded-lg border text-left text-xs transition-colors ${
                      commercialAllowed === o.v ? "border-[#1677FF] bg-[#F0F7FF]" : "border-border bg-white"
                    }`}>
                    <div className={`font-medium ${commercialAllowed === o.v ? "text-[#1677FF]" : ""}`}>{o.l}</div>
                    <div className="text-[10px] text-muted-foreground">{o.s}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1.5">售后说明（可选）</div>
              <Textarea rows={2} placeholder="例如：验收后 3 天内如有小改动免费修，重大改动按新工作量报价" value={afterSaleNote} onChange={e => setAfterSaleNote(e.target.value.slice(0, 500))} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">技能 / 工具标签</CardTitle></CardHeader>
          <CardContent><CustomTagsInput value={skills} onChange={setSkills} /></CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">参考素材</CardTitle></CardHeader>
          <CardContent>
            <MediaUpload value={media} onChange={setMedia} maxItems={6} label="添加截图 / 视频" sourcePage="services.edit" />
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Link href={back}><Button variant="outline" className="w-full h-12">取消</Button></Link>
          <Button className="h-12 text-base font-bold text-white border-none" style={{ background: "#1677FF" }} disabled={!canSave} onClick={() => m.mutate()}>
            {m.isPending ? "保存中..." : "保存修改"}
          </Button>
        </div>
      </div>
    </>
  );
}
