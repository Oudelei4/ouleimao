import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";

const PLATFORMS = ["抖音", "小红书", "快手", "其他"];

type MySubmission = {
  id: number; platform: string; postUrl: string; likesCount: number;
  accountName: string; status: string; statusLabel: string;
  adminNote: string | null; rewardAmount: number;
  createdAt: string; paidAt: string | null;
};

const STATUS_COLOR: Record<string, string> = {
  pending: "#FF7A00", approved: "#52C41A", rejected: "#FF4D4F",
  paid: "#1677FF", void: "#999",
};

export default function CreatorBoostPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [platform, setPlatform] = useState("抖音");
  const [accountName, setAccountName] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);

  const { data: mine = [] } = useQuery<MySubmission[]>({
    queryKey: ["/api/creator-boost/my"],
    queryFn: async () => {
      if (!user) return [];
      const r = await fetch("/api/creator-boost/my", { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  const submit = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/creator-boost/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          platform,
          accountName: accountName.trim() || null,
          mediaIds: media.map(m => m.id),
          contact: contact.trim() || null,
          note: note.trim() || null,
        }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || "提交失败，请稍后重试");
      }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已提交，平台将人工审核", description: "我们会在 3 个工作日内反馈" });
      setAccountName(""); setContact(""); setNote(""); setMedia([]);
      qc.invalidateQueries({ queryKey: ["/api/creator-boost/my"] });
    },
    onError: (e: any) => toast({ title: e?.message || "提交失败", variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ title: "请先登录", description: "登录后才能提交投稿" });
      navigate(`/login?redirect=${encodeURIComponent("/creator-boost")}`);
      return;
    }
    if (media.length === 0 && !note.trim()) {
      toast({ title: "请至少上传一张截图或填写说明", variant: "destructive" });
      return;
    }
    submit.mutate();
  };

  return (
    <>
      <MobileHeader title="开服共创计划" back="/" />
      <div className="min-h-[100dvh] pb-24 md:pb-10" style={{ background: "#FFF7F3" }}>
        {/* V7.6-B6 暖红橙活动色：#FFF7F3 底 / #FF7A00 主 / #FF5A3D 强调 */}
        <section className="px-4 pt-6 pb-5 border-b" style={{ background: "#FFF7F3", borderColor: "#FFE0CC" }}>
          <div className="container mx-auto max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full mb-3 border"
              style={{ color: "#FF5A3D", borderColor: "#FFD1BF", background: "#FFEEE5" }}>
              共创激励 · 人工审核
            </div>
            <h1 className="text-xl md:text-2xl font-bold leading-snug mb-2 text-foreground">
              欧雷猫开服共创计划
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              在抖音 / 小红书 / 快手等平台发布原创内容介绍 欧雷猫，前 5 名达 5000 赞的参与者，每人获得
              <span className="font-bold" style={{ color: "#FF5A3D" }}> 318 元 </span>现金奖励。
            </p>
          </div>
        </section>

        <div className="container mx-auto max-w-3xl px-4 py-5 space-y-4">

          {/* 合并卡：活动说明 + 奖励 + 审核要求 + 提示 */}
          <Card className="border">
            <CardContent className="p-4 space-y-3">
              <div>
                <div className="text-sm font-bold mb-1">活动玩法</div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  用你自己的方式介绍 欧雷猫——平台玩法、接单机会、AI资源库、想象成片、AI 需求发布、创作者入驻都可以；
                  形式不限：教程、测评、体验、观点、Vlog 均可。
                </p>
              </div>

              <div className="rounded-lg p-3" style={{ background: "#FFEEE5", border: "1px solid #FFD1BF" }}>
                <div className="text-sm font-bold mb-1 text-[#1F1F1F]">奖励规则</div>
                <p className="text-xs leading-relaxed text-[#1F1F1F]">
                  单条原创内容点赞达到 <span className="font-bold" style={{ color: "#FF5A3D" }}>5000+</span>，通过平台人工审核的
                  <span className="font-bold" style={{ color: "#FF5A3D" }}> 前 5 名 </span>参与者，每人获得
                  <span className="font-bold" style={{ color: "#FF5A3D" }}> 318 元 </span>现金。
                </p>
              </div>

              <div>
                <div className="text-sm font-bold mb-1.5">基础审核要求</div>
                {[
                  "内容必须与 欧雷猫相关",
                  "作品公开可见，平台能通过链接核验",
                  "截图账号、内容、点赞量需与原平台一致",
                  "点赞量需真实，禁止 AI 生成 / P 图 / 伪造",
                  "不得冒充 欧雷猫官方账号",
                  "不得使用违法、侵权、诈骗、低俗等方式传播",
                  "同一用户 / 账号 / 收款方仅可领取一次",
                ].map((t, i) => (
                  <div key={i} className="text-xs leading-relaxed text-muted-foreground">· {t}</div>
                ))}
              </div>

              <div className="text-[11px] text-muted-foreground leading-relaxed border-t pt-2">
                提交截图仅作辅助证明，最终以平台人工核验为准。
              </div>
            </CardContent>
          </Card>

          {/* 投稿表单（极简：平台 + 账号 + 截图 + 联系方式 + 备注） */}
          <Card className="border">
            <CardContent className="p-4">
              <div className="text-sm font-bold mb-3">投稿表单</div>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">发布平台</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PLATFORMS.map(p => (
                      <button key={p} type="button" onClick={() => setPlatform(p)}
                        className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                          platform === p
                            ? "text-white border-transparent font-medium"
                            : "bg-white border-border text-muted-foreground hover:border-[#1677FF]"
                        }`}
                        style={platform === p ? { background: "#1677FF" } : {}}>
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">平台账号昵称（选填）</label>
                  <Input value={accountName} onChange={e => setAccountName(e.target.value)}
                    placeholder="你在抖音/小红书的昵称，便于核验" />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">作品截图 / 点赞截图（最多 6 张）</label>
                  <MediaUpload value={media} onChange={setMedia} maxItems={6}
                    label="上传作品截图 / 点赞截图"
                    hint="建议同时上传作品页与点赞数截图，便于人工核验"
                    sourcePage="creator-boost" />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">欧雷猫账号</label>
                  <Input value={user?.nickname ?? "未登录"} disabled className="bg-muted/30" />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">联系方式（可选）</label>
                  <Input value={contact} onChange={e => setContact(e.target.value)}
                    placeholder="便于平台联系你（站内私信优先）" />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">作品链接 / 备注说明</label>
                  <Textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
                    placeholder="可粘贴作品链接、说明创作背景或其他需要平台了解的信息" />
                </div>

                <Button type="submit" disabled={submit.isPending}
                  className="w-full text-white border-none font-bold"
                  style={{ background: "#FF7A00" }}>
                  {submit.isPending ? "提交中..." : "提交投稿"}
                </Button>
                {!user && (
                  <p className="text-[11px] text-center text-muted-foreground">
                    未登录将自动跳转登录页
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          {/* 我的投稿 */}
          {user && mine.length > 0 && (
            <Card className="border">
              <CardContent className="p-4">
                <div className="text-sm font-bold mb-3">我的投稿（{mine.length}）</div>
                <div className="space-y-3">
                  {mine.map(s => (
                    <div key={s.id} className="rounded-xl border p-3">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="font-medium text-sm">{s.platform}{s.accountName ? ` · ${s.accountName}` : ""}</div>
                        <Badge className="text-[10px] border-none text-white shrink-0"
                          style={{ background: STATUS_COLOR[s.status] ?? "#999" }}>
                          {s.statusLabel}
                        </Badge>
                      </div>
                      {s.postUrl && (
                        <div className="text-xs text-muted-foreground break-all mb-1">
                          <a href={s.postUrl} target="_blank" rel="noopener noreferrer" className="text-[#1677FF] underline">
                            {s.postUrl}
                          </a>
                        </div>
                      )}
                      <div className="text-[11px] text-muted-foreground">
                        {s.likesCount > 0 && <>当前点赞 {s.likesCount} · </>}
                        提交于 {new Date(s.createdAt).toLocaleString("zh-CN")}
                        {s.paidAt && ` · 已发放 ¥${s.rewardAmount} 于 ${new Date(s.paidAt).toLocaleDateString("zh-CN")}`}
                      </div>
                      {s.adminNote && (
                        <div className="mt-2 text-[11px] p-2 rounded bg-muted/50 text-foreground">
                          管理员备注：{s.adminNote}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="text-[11px] text-center text-muted-foreground py-3 space-x-2">
            <Link href={`/support/contact?type=${encodeURIComponent("投稿活动")}&relatedType=creator_boost_submission`} className="text-[#FF7A00] font-bold underline">
              投稿或奖励有问题？联系官方客服
            </Link>
            <span>·</span>
            <Link href="/rules" className="text-[#1677FF] underline">查看平台规则</Link>
          </div>
        </div>
      </div>
    </>
  );
}
