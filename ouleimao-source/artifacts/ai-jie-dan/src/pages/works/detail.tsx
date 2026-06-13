import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MobileHeader } from "@/components/MobileHeader";
import { ContactButton } from "@/components/ContactButton";
import { ExternalLink, Users, Package, ChevronLeft } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";

type WorkDetail = {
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

export default function WorksDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: work, isLoading, isError } = useQuery<WorkDetail>({
    queryKey: [`/api/works-showcase/${id}`],
    queryFn: async () => {
      const r = await fetch(`/api/works-showcase/${id}`, { credentials: "include" });
      if (!r.ok) throw new Error("作品不存在");
      return r.json();
    },
    enabled: !!id,
    staleTime: 30_000,
  });

  if (isLoading) return (
    <div className="bg-[#F7F8FA] min-h-[100dvh]">
      <MobileHeader title="作品详情" />
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">加载中…</div>
    </div>
  );

  if (isError || !work) return (
    <div className="bg-[#F7F8FA] min-h-[100dvh]">
      <PageMeta noindex title="作品不存在" canonicalPath="/works" />
      <MobileHeader title="作品详情" />
      <div className="text-center py-20">
        <div className="text-3xl mb-3">🔍</div>
        <div className="text-sm text-muted-foreground mb-4">作品不存在或已隐藏</div>
        <Link href="/works">
          <Button variant="outline" className="h-9 text-xs">
            <ChevronLeft className="h-3.5 w-3.5 mr-1" /> 返回作品橱窗
          </Button>
        </Link>
      </div>
    </div>
  );

  const images = work.media?.filter(m => m.kind === "image" || m.kind === "photo" || m.kind === "video") ?? [];
  const coverImage = images[0]?.mediaUrl;

  return (
    <div className="bg-[#F7F8FA] min-h-[100dvh] pb-24">
      <PageMeta
        title={`${work.title} — ${work.workType}`}
        description={`${work.description?.slice(0, 120) ?? ""}${(work.description?.length ?? 0) > 120 ? "…" : ""} 创作者：${work.ownerNickname}，欧雷猫 AI 作品橱窗`}
        canonicalPath={`/works/${work.id}`}
        image={coverImage}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              "itemListElement": [
                { "@type": "ListItem", "position": 1, "name": "首页", "item": "https://ouleimao.top" },
                { "@type": "ListItem", "position": 2, "name": "作品橱窗", "item": "https://ouleimao.top/works" },
                { "@type": "ListItem", "position": 3, "name": work.title, "item": `https://ouleimao.top/works/${work.id}` }
              ]
            },
            {
              "@type": "CreativeWork",
              "@id": `https://ouleimao.top/works/${work.id}`,
              "url": `https://ouleimao.top/works/${work.id}`,
              "name": work.title,
              "description": work.description ?? "",
              "genre": work.workType,
              "author": {
                "@type": "Person",
                "name": work.ownerNickname
              },
              ...(work.aiTools ? { "keywords": work.aiTools } : {}),
              ...(coverImage ? { "image": coverImage } : {}),
              ...(work.workUrl ? { "sameAs": work.workUrl } : {}),
              "isPartOf": { "@id": "https://ouleimao.top/#website" }
            }
          ]
        })}</script>
      </Helmet>
      <MobileHeader title="作品详情" />
      <div className="container mx-auto px-4 py-4 max-w-2xl space-y-4">

        {/* 媒体展示 */}
        {images.length > 0 && (
          <div className="bg-white rounded-2xl border overflow-hidden">
            <div className="w-full overflow-hidden max-h-80 bg-gray-100">
              <img src={images[0].mediaUrl} alt={work.title} className="w-full object-cover max-h-80" />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 p-3 overflow-x-auto scrollbar-none">
                {images.slice(1).map((m, i) => (
                  <img key={i} src={m.mediaUrl} alt=""
                    className="h-16 w-16 rounded-lg object-cover shrink-0 border cursor-pointer" />
                ))}
              </div>
            )}
          </div>
        )}

        {/* 基本信息 */}
        <div className="bg-white rounded-2xl border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Badge className="badge-info text-xs">{work.workType}</Badge>
          </div>
          <h1 className="text-lg font-bold mb-3 leading-snug">{work.title}</h1>
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{work.description}</p>
          {work.aiTools && (
            <div className="mt-3 pt-3 border-t text-xs text-[#1677FF]">
              使用的 AI 工具：{work.aiTools}
            </div>
          )}
          {work.workUrl && (
            <div className="mt-3 pt-3 border-t">
              <a href={work.workUrl} target="_blank" rel="noreferrer"
                className="flex items-center gap-1 text-xs text-[#1677FF] hover:underline">
                <ExternalLink className="h-3 w-3" /> 查看作品原链接
              </a>
            </div>
          )}
        </div>

        {/* 创作者 + 成交入口 */}
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs text-muted-foreground mb-3 font-medium">关于创作者</div>
          <div className="flex items-center gap-3 mb-4">
            {work.ownerAvatar ? (
              <img src={work.ownerAvatar} alt={work.ownerNickname}
                className="h-11 w-11 rounded-full object-cover border shrink-0" />
            ) : (
              <div className="h-11 w-11 rounded-full bg-[#1677FF] flex items-center justify-center text-white font-bold shrink-0">
                {work.ownerNickname.slice(0, 1)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm truncate">{work.ownerNickname}</div>
              <div className="text-[11px] text-muted-foreground">AI 创作者</div>
            </div>
            <Link href={`/profile/${work.userId}`}>
              <Button variant="outline" className="h-8 px-3 text-[11px] border-gray-200 shrink-0">
                主页
              </Button>
            </Link>
          </div>

          {/* 3 个成交入口 */}
          <div className="space-y-2">
            <ContactButton
              targetUserId={work.userId}
              ownerNickname={work.ownerNickname}
              label="找 TA 做类似作品"
              fullWidth
              size="default"
            />
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/profile/${work.userId}`} className="flex-1">
                <Button variant="outline"
                  className="w-full h-9 text-xs border-gray-200 flex items-center justify-center gap-1">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  查看创作者主页
                </Button>
              </Link>
              <Link href={`/profile/${work.userId}?tab=services`} className="flex-1">
                <Button variant="outline"
                  className="w-full h-9 text-xs border-gray-200 flex items-center justify-center gap-1">
                  <Package className="h-3.5 w-3.5 shrink-0" />
                  查看相关服务包
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
          请通过平台内私信沟通并确认方案，保留站内记录有助于保障双方权益。
        </div>

        <Link href="/works">
          <Button variant="outline" className="w-full h-9 text-xs border-gray-200">
            ← 返回作品橱窗
          </Button>
        </Link>
      </div>
    </div>
  );
}
