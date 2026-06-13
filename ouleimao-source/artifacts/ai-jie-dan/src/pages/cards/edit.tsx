import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { MobileHeader } from "@/components/MobileHeader";
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { ACCEPT_STATUS_OPTIONS, AcceptStatusBadge } from "@/components/AcceptStatusBadge";
import { RECOMMENDED_TAGS, ADVANCED_TOOL_TAGS } from "@/lib/recommended-tags";

export default function CardEditPage() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: card, isLoading } = useQuery<any>({
    queryKey: ["/api/my/card"],
    queryFn: async () => {
      const r = await fetch("/api/my/card", { credentials: "include" });
      if (r.status === 401) return null;
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!user,
  });

  const [skills, setSkills] = useState<string[]>([]);
  const [taskTypes, setTaskTypes] = useState<string[]>([]);
  const [portfolioMedia, setPortfolioMedia] = useState<MediaItem[]>([]);
  const [portfolioLinks, setPortfolioLinks] = useState("");
  const [selfIntro, setSelfIntro] = useState("");
  const [supportLongVideo, setSupportLongVideo] = useState(false);
  const [supportPhased, setSupportPhased] = useState(false);
  const [acceptStatus, setAcceptStatus] = useState<string>("open");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/card");
  }, [user, loading, navigate]);

  // 没有名片 → 跳到创建页
  useEffect(() => {
    if (!isLoading && card === null && user) navigate("/cards/post");
  }, [isLoading, card, user, navigate]);

  // 数据回填一次
  useEffect(() => {
    if (card && !hydrated) {
      setSkills(card.skills?.length ? card.skills : (card.expertise ?? []));
      setTaskTypes(card.taskTypes ?? []);
      setPortfolioMedia((card.media ?? []).map((m: any) => ({ id: m.id, kind: m.kind, mediaUrl: m.mediaUrl, mimeType: m.mimeType })));
      const pl = card.portfolioLinks ?? "";
      setPortfolioLinks(/^\[已上传 \d+ 项作品素材\]$/.test(pl) ? "" : pl);
      setSelfIntro(card.selfIntro ?? "");
      setSupportLongVideo(!!card.supportLongVideo);
      setSupportPhased(!!card.supportPhased);
      setAcceptStatus(card.acceptStatus ?? "open");
      setHydrated(true);
    }
  }, [card, hydrated]);

  const toggleSkill = (t: string) =>
    setSkills(s => s.includes(t) ? s.filter(x => x !== t) : [...s, t]);

  const m = useMutation({
    mutationFn: async () => {
      const portfolioForBackend = portfolioLinks.trim()
        || (portfolioMedia.length > 0 ? `[已上传 ${portfolioMedia.length} 项作品素材]` : "");
      const body = {
        skills,
        expertise: skills,
        aiTools: skills.filter(s => (ADVANCED_TOOL_TAGS as readonly string[]).includes(s)).join(" / "),
        taskTypes,
        portfolioLinks: portfolioForBackend,
        selfIntro,
        supportVideo: skills.includes("AI视频") || skills.includes("AI短剧") || skills.includes("AI数字人"),
        supportLongVideo,
        supportPhased,
        acceptStatus,
        mediaIds: portfolioMedia.map(x => x.id),
      };
      const r = await fetch("/api/my/card", {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || "保存失败"); }
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/my/card"] });
      qc.invalidateQueries({ queryKey: ["/api/cards"] });
      qc.invalidateQueries({ queryKey: ["/api/creators"] });
      toast({ title: "已保存" });
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  if (loading || isLoading || !card) {
    return (
      <>
        <MobileHeader title="编辑创作者信息" back="/my" />
        <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-10 space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </>
    );
  }

  const customSkills = skills.filter(s => !(RECOMMENDED_TAGS as readonly string[]).includes(s) && !(ADVANCED_TOOL_TAGS as readonly string[]).includes(s));

  return (
    <>
      <MobileHeader title="编辑创作者信息" back="/my" />
      <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-10">
        <div className="mb-5">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-[#1677FF] text-sm font-medium px-3 py-1.5 rounded-full mb-3 border border-blue-200">💼 我的创作者信息</div>
          <h1 className="text-xl font-bold mb-1 flex items-center gap-2">
            {card.nickname}
            <AcceptStatusBadge value={acceptStatus} size="md" />
          </h1>
          <p className="text-muted-foreground text-xs">审核状态：<span className="font-medium" style={{ color: "#1F1F1F" }}>{card.status}</span>。所有沟通走站内私信，请勿在信息里留私人微信、电话。</p>
        </div>

        <div className="space-y-4">
          {/* 接单状态 优先放最上面，让创作者一进来就能改 */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">接单状态</CardTitle></CardHeader>
            <CardContent>
              <div className="flex gap-2 flex-wrap">
                {ACCEPT_STATUS_OPTIONS.map(o => (
                  <button key={o.v} onClick={() => setAcceptStatus(o.v)}
                    className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${acceptStatus === o.v ? "font-bold" : ""}`}
                    style={acceptStatus === o.v
                      ? { background: o.bg, color: o.color, borderColor: o.color }
                      : { borderColor: "#E5E5E5" }}>
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground mt-2">「只接合适需求」适合接单饱和但仍想露出；「暂停接单」时名片仍展示但会有灰色标识。</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">擅长标签</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <div className="text-[11px] text-muted-foreground mb-1.5">推荐标签（多选）</div>
                <div className="flex flex-wrap gap-1.5">
                  {RECOMMENDED_TAGS.map(t => (
                    <button key={t} onClick={() => toggleSkill(t)}
                      className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${skills.includes(t) ? "text-[#1F1F1F] border-transparent" : "bg-white border-border hover:border-primary/50"}`}
                      style={skills.includes(t) ? { background: "#FFD21E" } : {}}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <details className="group">
                <summary className="cursor-pointer text-xs text-muted-foreground select-none">进阶 / 工具标签 ›</summary>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ADVANCED_TOOL_TAGS.map(t => (
                    <button key={t} onClick={() => toggleSkill(t)}
                      className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${skills.includes(t) ? "text-white border-transparent" : "bg-white border-border hover:border-primary/50"}`}
                      style={skills.includes(t) ? { background: "#1677FF" } : {}}>
                      {t}
                    </button>
                  ))}
                </div>
              </details>
              <div>
                <div className="text-[11px] text-muted-foreground mb-1.5">没找到？自定义标签</div>
                <CustomTagsInput value={customSkills} onChange={custom => {
                  const presets = skills.filter(s => (RECOMMENDED_TAGS as readonly string[]).includes(s) || (ADVANCED_TOOL_TAGS as readonly string[]).includes(s));
                  setSkills([...presets, ...custom]);
                }} />
              </div>
              {skills.length > 0 && <div className="text-[11px] text-muted-foreground">已选 {skills.length} 个</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">可接任务类型</CardTitle></CardHeader>
            <CardContent>
              <div className="text-[11px] text-muted-foreground mb-1.5">不限，自由填写（≤10 个）</div>
              <CustomTagsInput value={taskTypes} onChange={setTaskTypes} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">作品 / 案例素材</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <MediaUpload value={portfolioMedia} onChange={setPortfolioMedia} maxItems={6}
                label="添加图片/截图 / 视频展示你的作品" sourcePage="cards.edit" />
              <div>
                <div className="text-[11px] text-muted-foreground mb-1">参考链接（可选）</div>
                <Textarea rows={2} value={portfolioLinks} onChange={e => setPortfolioLinks(e.target.value)}
                  placeholder="如有 B 站 / 抖音 / 网盘 / 小红书等链接，可在此贴上（避免留个人微信 / QQ / 电话）" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">服务说明 / 自我介绍</CardTitle></CardHeader>
            <CardContent>
              <Textarea rows={4} value={selfIntro} onChange={e => setSelfIntro(e.target.value.slice(0, 500))}
                placeholder="经验、案例、风格、交付速度……" />
              <div className="text-[11px] text-muted-foreground mt-1.5">{selfIntro.length}/500</div>
            </CardContent>
          </Card>

          <Card><CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between"><div className="text-sm">支持长视频(&gt;60s)</div><Switch checked={supportLongVideo} onCheckedChange={setSupportLongVideo} /></div>
            <div className="flex items-center justify-between"><div className="text-sm">支持分阶段交付</div><Switch checked={supportPhased} onCheckedChange={setSupportPhased} /></div>
          </CardContent></Card>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <Button variant="outline" className="h-12" onClick={() => navigate(card.id ? `/cards/${card.id}` : "/cards")}>
              查看公开效果
            </Button>
            <Button className="h-12 text-base font-bold text-white border-none" style={{ background: "#1677FF" }}
              disabled={m.isPending} onClick={() => m.mutate()}>
              {m.isPending ? "保存中..." : "保存修改"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
