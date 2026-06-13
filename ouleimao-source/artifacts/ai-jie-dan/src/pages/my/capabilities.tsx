import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MobileHeader } from "@/components/MobileHeader";
import { CheckCircle2, Zap, ChevronLeft } from "lucide-react";
import { Link } from "wouter";
import { CAPABILITY_TYPES } from "@/lib/demand-intent";

export default function MyCapabilities() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/capabilities");
  }, [user, loading, navigate]);

  const { data: existing, isLoading } = useQuery({
    queryKey: ["/api/my/capabilities"],
    queryFn: async () => {
      const r = await fetch("/api/my/capabilities", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!user,
  });

  const [selected, setSelected] = useState<string[]>([]);
  const [intro, setIntro] = useState("");
  const [priceHint, setPriceHint] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [caseUrl, setCaseUrl] = useState("");
  const [receiveMatches, setReceiveMatches] = useState(true);

  useEffect(() => {
    if (existing) {
      setSelected((existing.capabilityTypes as string[]) ?? []);
      setIntro(existing.intro ?? "");
      setPriceHint(existing.priceHint ?? "");
      setDeliveryTime(existing.deliveryTime ?? "");
      setCaseUrl(existing.caseUrl ?? "");
      setReceiveMatches(existing.receiveMatches ?? true);
    }
  }, [existing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/my/capabilities", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capabilityTypes: selected, intro, priceHint, deliveryTime, caseUrl, receiveMatches }),
      });
      if (!r.ok) throw new Error("保存失败");
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/my/capabilities"] });
      toast({ title: "能力配置已保存", description: "平台将根据你的能力为你推荐匹配需求" });
    },
    onError: () => toast({ title: "保存失败，请重试", variant: "destructive" }),
  });

  const toggleCap = (cap: string) => {
    setSelected(prev => prev.includes(cap) ? prev.filter(c => c !== cap) : [...prev, cap]);
  };

  const DELIVERY_PRESETS = ["当天交付", "3天内", "7天内", "14天内", "面议"];

  if (loading || isLoading) return (
    <div className="container mx-auto px-4 py-6 max-w-xl">
      <div className="h-8 bg-muted rounded w-40 mb-6 animate-pulse" />
      <div className="space-y-4">
        {[1,2,3].map(i => <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />)}
      </div>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-5 max-w-xl pb-24">
      <MobileHeader title="我的能力配置" />

      <div className="flex items-center gap-2 mb-5">
        <Link href="/my">
          <button className="text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="h-5 w-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-lg font-bold">我的能力</h1>
          <p className="text-xs text-muted-foreground mt-0.5">告诉平台你擅长什么，我们帮你找到匹配的需求</p>
        </div>
      </div>

      {/* 能力类型 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">我擅长做什么 <span className="text-destructive">*</span></CardTitle>
          <p className="text-xs text-muted-foreground">可多选，选好后平台会推荐与你匹配的需求</p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {CAPABILITY_TYPES.map(cap => (
              <button key={cap} onClick={() => toggleCap(cap)}
                className={`px-3 py-1.5 rounded-full text-sm border transition-all ${
                  selected.includes(cap)
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border bg-white text-muted-foreground hover:border-primary/50"
                }`}>
                {selected.includes(cap) && <CheckCircle2 className="h-3 w-3 inline mr-1 text-primary" />}
                {cap}
              </button>
            ))}
          </div>
          {selected.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selected.map(s => (
                <Badge key={s} className="badge-success text-xs">{s}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 简介 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">我能交付什么</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={intro}
            onChange={e => setIntro(e.target.value)}
            placeholder="例如：我擅长用 AI 工具快速生成短视频脚本，通常 2 天内交付，有 20+ 案例可参考"
            rows={3}
            maxLength={300}
          />
          <div className="text-xs text-muted-foreground mt-1 text-right">{intro.length}/300</div>
        </CardContent>
      </Card>

      {/* 参考价格 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">参考价格</CardTitle>
          <p className="text-xs text-muted-foreground">仅供买家参考，不参与实际支付</p>
        </CardHeader>
        <CardContent>
          <Input
            value={priceHint}
            onChange={e => setPriceHint(e.target.value)}
            placeholder="例如：100-500元/个，具体视需求而定"
            maxLength={100}
          />
        </CardContent>
      </Card>

      {/* 交付时间 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">最快交付时间</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-3">
            {DELIVERY_PRESETS.map(p => (
              <button key={p} onClick={() => setDeliveryTime(p)}
                className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                  deliveryTime === p ? "border-primary bg-primary/10 text-primary font-medium" : "border-border"
                }`}>{p}</button>
            ))}
          </div>
          <Input value={deliveryTime} onChange={e => setDeliveryTime(e.target.value)}
            placeholder="或自定义，例如：3-5天" maxLength={50} />
        </CardContent>
      </Card>

      {/* 案例链接 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">案例链接 / 作品说明 <span className="text-muted-foreground text-xs font-normal">（可选）</span></CardTitle>
        </CardHeader>
        <CardContent>
          <Input value={caseUrl} onChange={e => setCaseUrl(e.target.value)}
            placeholder="例如：https://xxx.com/my-work 或 作品橱窗链接" maxLength={300} />
        </CardContent>
      </Card>

      {/* 接收匹配 */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">接收匹配需求推送</Label>
              <p className="text-xs text-muted-foreground mt-0.5">开启后平台会为你推荐能力匹配的近期需求</p>
            </div>
            <Switch checked={receiveMatches} onCheckedChange={setReceiveMatches} />
          </div>
        </CardContent>
      </Card>

      {/* 匹配需求入口提示 */}
      {selected.length > 0 && receiveMatches && (
        <Link href="/my/matched-tasks">
          <div className="mb-4 p-3 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-3 cursor-pointer hover:bg-primary/10 transition-all">
            <Zap className="h-5 w-5 text-primary shrink-0" />
            <div className="flex-1">
              <div className="text-sm font-medium text-primary">查看与你能力匹配的需求</div>
              <div className="text-xs text-muted-foreground">基于「{selected.slice(0,2).join("、")}」等能力为你推荐</div>
            </div>
          </div>
        </Link>
      )}

      <Button
        className="w-full text-white border-none font-bold"
        style={{ background: "#FF7A00" }}
        disabled={selected.length === 0 || saveMutation.isPending}
        onClick={() => saveMutation.mutate()}>
        {saveMutation.isPending ? "保存中…" : "保存能力配置"}
      </Button>
    </div>
  );
}
