import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2 } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import { RECOMMENDED_TAGS, ADVANCED_TOOL_TAGS } from "@/lib/recommended-tags";
import { ACCEPT_STATUS_OPTIONS } from "@/components/AcceptStatusBadge";

export default function CardPostPage() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [done, setDone] = useState(false);

  // V6.6: 大幅瘦身——昵称取自登录账号；删除报价范围、保证金、联系方式（站内私信即可）；
  // 擅长方向 + 技能合并为「擅长标签」；可接任务类型支持自定义。
  const [skills, setSkills] = useState<string[]>([]);
  const [taskTypes, setTaskTypes] = useState<string[]>([]);
  const [portfolioMedia, setPortfolioMedia] = useState<MediaItem[]>([]);
  const [portfolioLinks, setPortfolioLinks] = useState("");
  const [selfIntro, setSelfIntro] = useState("");
  const [supportLongVideo, setSupportLongVideo] = useState(false);
  const [supportPhased, setSupportPhased] = useState(false);
  const [acceptStatus, setAcceptStatus] = useState("open");

  const toggleSkill = (t: string) =>
    setSkills(s => s.includes(t) ? s.filter(x => x !== t) : [...s, t]);

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/cards/post");
  }, [user, loading, navigate]);

  // V6.6.6: 一人一名片——已存在则跳到编辑
  const { data: myCard } = useQuery<any>({
    queryKey: ["/api/my/card"],
    queryFn: async () => {
      const r = await fetch("/api/my/card", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });
  useEffect(() => {
    if (myCard) navigate("/my/card");
  }, [myCard, navigate]);

  const m = useMutation({
    mutationFn: async () => {
      const nickname = (user?.nickname ?? "").trim();
      if (!nickname) throw new Error("请先到「我的 → 编辑资料」补全昵称再来发名片");
      // V6.6.3：媒体已落对象存储，作品链接非必填——但后端仍校验 portfolioLinks 非空，仅有素材时填占位串。
      const portfolioForBackend = portfolioLinks.trim()
        || (portfolioMedia.length > 0 ? `[已上传 ${portfolioMedia.length} 项作品素材]` : "");
      const body = {
        nickname,
        teamOrIndividual: "individual",
        expertise: skills,
        skills,
        aiTools: skills.filter(s => ADVANCED_TOOL_TAGS.includes(s)).join(" / "),
        portfolioLinks: portfolioForBackend,
        taskTypes,
        priceMin: null,
        priceMax: null,
        supportVideo: skills.includes("AI视频") || skills.includes("AI短剧") || skills.includes("AI数字人"),
        supportLongVideo,
        supportPhased,
        contactWechat: null,
        contactPhone: null,
        contactEmail: null,
        willingDeposit: false,
        selfIntro,
        acceptStatus,
        mediaIds: portfolioMedia.map(m => m.id),
      };
      const r = await fetch("/api/provider-applications", {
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
      <MobileHeader title="申请成为创作者" back="/my" />
      <div className="container mx-auto px-4 py-12 max-w-lg pb-24 md:pb-10">
        <div className="text-center mb-6">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">创作者申请已提交！</h1>
          <p className="text-muted-foreground text-sm">平台审核后，你的信息会出现在创作者大厅，需求方将通过站内私信联系你。</p>
        </div>
        {/* V6.6.1: 想获得更多展示？4 步引导 */}
        <Card className="mb-4 border-[#FFD21E]" style={{ background: "#FFFDF4" }}>
          <CardContent className="p-4">
            <div className="text-sm font-bold text-foreground mb-1">想获得更多展示？</div>
            <p className="text-[11px] text-muted-foreground mb-3">资料完整、作品清楚、活跃沟通的创作者，更容易获得展示机会。</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { step: "1", title: "完善创作者信息", sub: "再补充擅长方向 + 自我介绍", href: "/cards/post" },
                { step: "2", title: "上传作品/截图", sub: "让买家看到你的水平", href: "/works/post" },
                { step: "3", title: "上传到资源库", sub: "模板 / 脚本 / 教程 · 展示专业度", href: "/resources" },
                { step: "4", title: "去需求大厅提交方案", sub: "选感兴趣的需求写方案", href: "/tasks" },
              ].map(s => (
                <div key={s.step} onClick={() => navigate(s.href)}
                  className="rounded-xl p-3 border bg-white hover:border-[#FFD21E] cursor-pointer transition-all" style={{ borderColor: "#EEE7C8" }}>
                  <div className="text-[11px] text-[#FF7A00] font-bold">第 {s.step} 步</div>
                  <div className="font-bold text-sm leading-snug mt-0.5">{s.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{s.sub}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={() => navigate("/my")}>返回我的</Button>
          <Button className="text-white border-none" style={{ background: "#1677FF" }} onClick={() => navigate("/creators")}>看其他创作者</Button>
        </div>
      </div>
    </>
  );

  const customSkills = skills.filter(s => !RECOMMENDED_TAGS.includes(s) && !ADVANCED_TOOL_TAGS.includes(s));
  const customTaskTypes = taskTypes;

  return (
    <>
    <MobileHeader title="申请成为创作者" back="/my" />
    <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-10">
      <div className="mb-5">
        <div className="inline-flex items-center gap-2 bg-blue-50 text-[#1677FF] text-sm font-medium px-3 py-1.5 rounded-full mb-3 border border-blue-200">💼 申请成为创作者</div>
        <h1 className="text-xl font-bold mb-1">让需求方主动找你</h1>
        <p className="text-muted-foreground text-xs">信息署名为账号昵称：<span className="text-foreground font-medium">{user?.nickname || "（未设置）"}</span>。填的越清楚，被选中概率越高。所有沟通走站内私信，不要在信息里留微信、电话。</p>
        {user && !user.nickname?.trim() && (
          <div className="mt-2 p-2 rounded-lg bg-[#FFF1F0] border border-[#FFCCC7] text-xs text-[#FF4D4F]">
            你的账号还没设置昵称，请先到「我的 → 编辑资料」补全后再申请。
          </div>
        )}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">擅长标签 *
            <span className="ml-2 text-xs font-normal text-muted-foreground">勾的越准，越容易被推荐</span>
          </CardTitle></CardHeader>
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
              <CustomTagsInput
                value={customSkills}
                onChange={custom => {
                  const presets = skills.filter(s => RECOMMENDED_TAGS.includes(s) || ADVANCED_TOOL_TAGS.includes(s));
                  setSkills([...presets, ...custom]);
                }} />
            </div>
            {skills.length > 0 && (
              <div className="text-[11px] text-muted-foreground">已选 {skills.length} 个</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">可接任务类型</CardTitle></CardHeader>
          <CardContent>
            <div className="text-[11px] text-muted-foreground mb-1.5">不限，自由填写（≤10 个）</div>
            <CustomTagsInput value={customTaskTypes} onChange={setTaskTypes} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">作品 / 案例素材 *
            <span className="ml-2 text-xs font-normal text-muted-foreground">直接上传图片/视频，或贴链接</span>
          </CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <MediaUpload value={portfolioMedia} onChange={setPortfolioMedia} maxItems={6}
              label="添加图片/截图 / 视频展示你的作品" sourcePage="cards.post" />
            <div>
              <div className="text-[11px] text-muted-foreground mb-1">参考链接（可选）</div>
              <Textarea rows={2} value={portfolioLinks} onChange={e => setPortfolioLinks(e.target.value)}
                placeholder="如有 B 站 / 抖音 / 网盘 / 小红书等链接，可在此贴上（避免留个人微信 / QQ / 电话）" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">自我介绍</CardTitle></CardHeader>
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

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">接单状态</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-2">
              {ACCEPT_STATUS_OPTIONS.map(o => (
                <button key={o.v} onClick={() => setAcceptStatus(o.v)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${acceptStatus===o.v?"font-bold":""}`}
                  style={acceptStatus===o.v ? { background: o.bg, color: o.color, borderColor: o.color } : { borderColor: "#E5E5E5" }}>
                  {o.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs leading-relaxed">
          <span className="text-muted-foreground font-bold">·</span>
          <span>需求方将通过站内私信找你沟通。<span className="text-[#FF4D4F] font-medium">请勿在名片里留私人联系方式</span>，平台外交易出现问题平台无法介入。</span>
        </div>

        <Button
          className="w-full h-12 text-base font-bold"
          style={{ background: "#1677FF", color: "#fff" }}
          disabled={m.isPending || (!portfolioLinks.trim() && portfolioMedia.length === 0) || skills.length === 0 || !user?.nickname?.trim()}
          onClick={() => m.mutate()}>
          {m.isPending ? "提交中..." : "提交创作者申请"}
        </Button>
      </div>
    </div>
    </>
  );
}
