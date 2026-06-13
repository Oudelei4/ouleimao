import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Heart, Share2, Flame, Pin, Search, Plus, Loader2, X } from "lucide-react";
import { useAuth, useLoginGate } from "@/lib/auth";
import { RiskBanner, RiskMatchedHint } from "@/components/RiskBanner";
import { UserAvatar } from "@/components/UserAvatar";
import { MediaThumb } from "@/components/MediaThumb";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";

const CHANNELS = [
  { id: "all", label: "全部" },
  { id: "help", label: "灵感求助" },
  { id: "works", label: "作品晒晒" },
  { id: "tools", label: "工具交流" },
  { id: "exp", label: "接单经验" },
  { id: "buyer", label: "买家避坑" },
  { id: "creator", label: "创作者避坑" },
  { id: "video", label: "AI视频交流" },
  { id: "auto", label: "自动化工作流" },
  { id: "study", label: "学习资料" },
  { id: "biz", label: "本地商家AI" },
  { id: "partner", label: "找搭子" },
  { id: "diag", label: "需求诊断" },
];

const CHANNEL_LABEL: Record<string, string> = Object.fromEntries(CHANNELS.map(c => [c.id, c.label]));

interface Post {
  id: number; userId: number; channel: string; title: string; content: string;
  tags: string[]; likes: number; replies: number;
  isPinned: boolean; isOfficial: boolean; isHot: boolean;
  author: string; avatar: string | null; createdAt: string;
}

export default function Circle() {
  const [activeChannel, setActiveChannel] = useState("all");
  const [search, setSearch] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [sort, setSort] = useState("latest");
  const { user } = useAuth();
  const gate = useLoginGate();
  const [, navigate] = useLocation();

  const { data: posts = [], isLoading } = useQuery<Post[]>({
    queryKey: ["/api/circle/posts", activeChannel, sort],
    queryFn: async () => {
      const r = await fetch(`/api/circle/posts?channel=${activeChannel}&sort=${sort}`, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const filtered = posts.filter(p => !search || p.title.includes(search) || p.content.includes(search));

  const handlePost = () => { if (!gate("/circle")) return; setShowCompose(true); };

  return (
    <div className="container mx-auto px-4 py-5 max-w-4xl pb-24 md:pb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold">AI 圈子</h1>
          <p className="text-xs text-muted-foreground mt-1">分享经验 · 晒作品 · 找搭子 · 需求诊断</p>
        </div>
        <Button size="sm" onClick={handlePost} className="text-white border-none font-bold" style={{ background: "#FF7A00" }}>
          发帖
        </Button>
      </div>

      <RiskBanner className="mb-4" />

      <div className="relative mb-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索帖子标题、内容..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-2 -mx-4 px-4 scrollbar-hide">
        {CHANNELS.map(ch => (
          <button key={ch.id} onClick={() => setActiveChannel(ch.id)}
            className={`chip ${activeChannel === ch.id ? "chip-active" : ""}`}>
            {ch.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 mb-4">
        {(["latest","hot"] as const).map(k => {
          const LABEL: Record<string,string> = { latest:"最新", hot:"最热" };
          return (
            <button key={k} onClick={() => setSort(k)}
              className={`px-3 py-1 rounded text-xs transition-colors ${sort === k ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted"}`}>
              {LABEL[k]}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground text-sm">
          这个频道还没有帖子，<button className="text-primary underline" onClick={handlePost}>来发第一条</button>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => (
            <div key={p.id} onClick={() => navigate(`/circle/${p.id}`)} style={{ cursor: "pointer" }}>
              <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {p.isPinned && <Badge className="bg-orange-100 text-orange-700 border-0 text-[10px] gap-0.5"><Pin className="h-3 w-3" />置顶</Badge>}
                    {p.isOfficial && <Badge className="bg-[#FFF9D6]0 text-white border-0 text-[10px]">官方</Badge>}
                    {p.isHot && <Badge className="bg-red-100 text-red-700 border-0 text-[10px] gap-0.5"><Flame className="h-3 w-3" />热门</Badge>}
                    <Badge variant="outline" className="text-[10px]">{CHANNEL_LABEL[p.channel] || p.channel}</Badge>
                  </div>
                  <h3 className="font-semibold text-sm mb-1.5 leading-snug">{p.title}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed">{p.content}</p>
                  {p.tags?.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mb-3">
                      {p.tags.map((t, i) => <span key={i} className="text-[10px] text-primary">#{t}</span>)}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <Link href={`/profile/${(p as any).userId}`} onClick={e => e.stopPropagation()} className="flex items-center gap-2 hover:text-primary">
                      <UserAvatar src={p.avatar} size={24} />
                      <span>{p.author}</span>
                    </Link>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5" />{p.likes}</span>
                      <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{p.replies}</span>
                      <Share2 className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  {(p as any).media?.length > 0 && <MediaThumb items={(p as any).media} />}
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {showCompose && user && <ComposeModal onClose={() => setShowCompose(false)} defaultChannel={activeChannel === "all" ? "help" : activeChannel} />}
    </div>
  );
}

function ComposeModal({ onClose, defaultChannel }: { onClose: () => void; defaultChannel: string }) {
  const qc = useQueryClient();
  const [channel, setChannel] = useState(defaultChannel);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const mediaIds = mediaItems.map(m => m.id);
  const [risk, setRisk] = useState<{ matched: string[]; riskLevel: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/circle/posts", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, title, content, tags: tags.split(/[,，\s]+/).filter(Boolean), mediaIds }),
      });
      const data = await r.json();
      if (!r.ok) { setRisk(data.risk || null); throw new Error(data.error || "发布失败"); }
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/circle/posts"] });
      onClose();
    },
    onError: (e: any) => setErr(e.message),
  });

  const checkText = async (t: string) => {
    if (!t || t.length < 4) { setRisk(null); return; }
    const r = await fetch("/api/circle/check", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t }),
    });
    if (r.ok) {
      const d = await r.json();
      setRisk(d.matched.length > 0 ? d : null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full max-w-lg rounded-t-2xl md:rounded-2xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* 顶部细头 */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div>
            <div className="font-bold text-base">发帖</div>
            <div className="text-[11px] text-muted-foreground">分享灵感 / 问题 / 经验</div>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100" aria-label="关闭"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <RiskBanner />

          {/* 频道横排药丸 */}
          <div className="flex flex-wrap gap-1.5">
            {CHANNELS.filter(c => c.id !== "all").map(c => (
              <button key={c.id} type="button" onClick={() => setChannel(c.id)}
                className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${channel === c.id ? "bg-[#1677FF] text-white border-[#1677FF]" : "bg-white border-gray-200 text-foreground hover:border-[#1677FF]/40"}`}>
                {c.label}
              </button>
            ))}
          </div>

          {/* 主输入 */}
          <input value={title} onChange={e => { setTitle(e.target.value); checkText(e.target.value + content); }} maxLength={80}
            className="w-full px-3 h-11 border rounded-lg text-base" placeholder="一句话标题" />
          <textarea value={content} onChange={e => { setContent(e.target.value); checkText(title + e.target.value); }} maxLength={2000} rows={6}
            className="w-full px-3 py-2 border rounded-lg text-sm resize-none" placeholder="详细描述你的想法 / 问题 / 经验……" />

          {/* 图片/视频上传（可选，最多 9 张） */}
          <div className="border-t pt-3">
            <div className="text-sm font-medium mb-2">添加图片/视频 <span className="text-xs text-muted-foreground font-normal">（可选，最多 9 张）</span></div>
            <MediaUpload value={mediaItems} onChange={setMediaItems} maxItems={9} sourcePage="circle-post" />
          </div>

          {/* 标签 - 折叠 */}
          <details className="border-t pt-2 group">
            <summary className="text-sm cursor-pointer list-none flex items-center justify-between py-1">
              <span>添加标签 <span className="text-xs text-muted-foreground">（可选）</span></span>
              <span className="text-xs text-muted-foreground group-open:hidden">展开</span>
              <span className="text-xs text-muted-foreground hidden group-open:inline">收起</span>
            </summary>
            <input value={tags} onChange={e => setTags(e.target.value)}
              className="w-full px-3 h-10 border rounded-lg text-sm mt-2" placeholder="空格或逗号分隔，例如 AI视频 接单 报价" />
          </details>

          {risk && <RiskMatchedHint matched={risk.matched} />}
          {err && <div className="text-xs text-[#FF4D4F] bg-red-50 border border-red-100 rounded px-2.5 py-2">{err}</div>}
        </div>

        {/* sticky 底部按钮 */}
        <div className="border-t bg-white px-4 pt-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={onClose} className="h-11">取消</Button>
            <Button onClick={() => mut.mutate()} disabled={!title || !content || mut.isPending}
              className="h-11 text-base font-bold text-white border-none" style={{ background: "#FF7A00" }}>
              {mut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "发布"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
