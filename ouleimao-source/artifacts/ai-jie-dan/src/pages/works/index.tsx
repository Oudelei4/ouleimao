import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MobileHeader } from "@/components/MobileHeader";
import { ContactButton } from "@/components/ContactButton";
import { Users, Package } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

type WorkItem = {
  id: number;
  userId: number;
  title: string;
  workType: string;
  description: string;
  workUrl: string | null;
  aiTools: string | null;
  media: Array<{ mediaUrl: string; kind: string }>;
  ownerNickname: string;
  ownerAvatar: string | null;
  createdAt: string;
};

const TYPE_EMOJI: Record<string, string> = {
  "AI视频": "🎬", "AI图片": "🖼️", "AI写作": "✍️", "AI头像写真": "👤",
  "AI数字人": "🤖", "AI短剧": "🎭", "AI自动化": "⚙️", "AI网站/工具": "🛠️",
  "想象成片": "✨",
};

const TYPE_FILTERS = ["全部", "AI视频", "AI图片", "AI写作", "AI头像写真", "AI自动化", "AI网站/工具", "想象成片"];

function WorkCard({ work }: { work: WorkItem }) {
  const thumb = work.media?.find(m => m.kind === "image" || m.kind === "photo")?.mediaUrl
    ?? work.media?.[0]?.mediaUrl;
  const emoji = TYPE_EMOJI[work.workType] ?? "📦";
  return (
    <div className="bg-white rounded-2xl border overflow-hidden hover:shadow-sm transition-shadow flex flex-col">
      <Link href={`/works/${work.id}`}>
        {thumb ? (
          <div className="w-full h-40 bg-gray-100 overflow-hidden shrink-0 cursor-pointer">
            <img src={thumb} alt={work.title} className="w-full h-full object-cover" loading="lazy" />
          </div>
        ) : (
          <div className="w-full h-24 bg-gradient-to-br from-[#F0F7FF] to-[#FFF5F0] flex items-center justify-center shrink-0 cursor-pointer">
            <span className="text-3xl">{emoji}</span>
          </div>
        )}
      </Link>
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-1.5">
          <Badge className="badge-info text-[10px] shrink-0">{work.workType}</Badge>
          <span className="text-[10px] text-muted-foreground truncate ml-auto">{work.ownerNickname}</span>
        </div>
        <Link href={`/works/${work.id}`}>
          <div className="font-bold text-sm leading-snug mb-1 line-clamp-1 hover:text-[#1677FF] cursor-pointer">{work.title}</div>
        </Link>
        <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2 mb-2 flex-1">{work.description}</p>
        {work.aiTools && (
          <div className="text-[10px] text-[#1677FF] mb-2 truncate">用到：{work.aiTools}</div>
        )}

        {/* 成交入口 */}
        <div className="space-y-1.5 mt-auto">
          <ContactButton
            targetUserId={work.userId}
            ownerNickname={work.ownerNickname}
            label="找 TA 做类似作品"
            fullWidth
            size="sm"
          />
          <div className="flex gap-1.5">
            <Link href={`/profile/${work.userId}`} className="flex-1">
              <Button variant="outline"
                className="w-full h-8 text-[11px] border-gray-200 flex items-center justify-center gap-1">
                <Users className="h-3 w-3 shrink-0" />
                查看创作者
              </Button>
            </Link>
            <Link href={`/profile/${work.userId}?tab=services`} className="flex-1">
              <Button variant="outline"
                className="w-full h-8 text-[11px] border-gray-200 flex items-center justify-center gap-1">
                <Package className="h-3 w-3 shrink-0" />
                查看服务包
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WorksIndex() {
  const [activeFilter, setActiveFilter] = useState("全部");

  const { data: works = [], isLoading } = useQuery<WorkItem[]>({
    queryKey: ["/api/works-showcase"],
    queryFn: async () => {
      const r = await fetch("/api/works-showcase", { credentials: "include" });
      if (!r.ok) throw new Error("加载失败");
      return r.json();
    },
    staleTime: 30_000,
  });

  const filtered = activeFilter === "全部" ? works : works.filter(w => w.workType === activeFilter);

  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh] pb-20">
      <PageMeta
        title="作品橱窗 — AI 创作者作品展示"
        description="浏览 AI 创作者发布的真实作品：AI视频、AI图片、自动化工具、网站等。看作品找创作者，直接对话下单。"
        canonicalPath="/works"
      />
      <MobileHeader title="作品橱窗" subtitle="浏览创作者作品 · 直接对话下单" />
      <div className="container mx-auto px-4 py-4 max-w-5xl">

        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-base font-bold">AI 作品橱窗</h1>
            <p className="text-xs text-muted-foreground">通过作品找到创作者，直接沟通下单</p>
          </div>
          <Link href="/works/post">
            <Button className="h-9 text-white border-none text-xs font-bold shrink-0" style={{ background: "#1677FF" }}>
              + 发布作品
            </Button>
          </Link>
        </div>

        {/* 类型筛选 */}
        <div className="overflow-x-auto scrollbar-none -mx-4 px-4 mb-4">
          <div className="flex items-center gap-2 whitespace-nowrap pb-1">
            {TYPE_FILTERS.map(f => (
              <button key={f} onClick={() => setActiveFilter(f)}
                className={`px-3 py-1.5 rounded-full text-xs border transition-colors shrink-0 ${
                  activeFilter === f
                    ? "bg-[#1677FF] text-white border-[#1677FF]"
                    : "bg-white border-gray-200 text-foreground hover:border-[#1677FF]/40"
                }`}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border h-72 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-4">🎨</div>
            <div className="text-sm text-muted-foreground mb-2">
              {activeFilter === "全部" ? "还没有作品，成为第一个发布的创作者！" : `暂无「${activeFilter}」类型作品`}
            </div>
            <div className="text-xs text-muted-foreground mb-5">发布作品可以让需求方看到你的实力，直接联系你</div>
            <Link href="/works/post">
              <Button className="h-10 text-white border-none font-bold" style={{ background: "#1677FF" }}>
                发布我的作品
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map(w => <WorkCard key={w.id} work={w} />)}
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-8 rounded-2xl border bg-[#FFF5F0]/60 p-4 flex items-center gap-4"
            style={{ borderColor: "#FFE0CC" }}>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold">你也有作品？发布出来接单</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">上传作品后，需求方可以直接找你沟通下单</div>
            </div>
            <Link href="/works/post">
              <Button className="h-9 text-white border-none text-xs font-bold shrink-0" style={{ background: "#1677FF" }}>
                发布作品
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
