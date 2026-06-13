import { useRoute, Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileHeader } from "@/components/MobileHeader";
import { UserAvatar } from "@/components/UserAvatar";
import { ExternalLink, MessageSquare } from "lucide-react";
import { ContactButton } from "@/components/ContactButton";
import { ReportDialog } from "@/components/ReportDialog";
import { MediaGallery } from "@/components/MediaGallery";
import { OwnerActions } from "@/components/OwnerActions";
import { useAuth } from "@/lib/auth";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";

export default function ResourceDetail() {
  const [, params] = useRoute("/resources/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const id = params?.id;
  const { data, isLoading } = useQuery<any>({
    queryKey: [`/api/resources/${id}`],
    queryFn: async () => {
      const r = await fetch(`/api/resources/${id}`);
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!id,
  });

  if (isLoading) return (
    <>
      <MobileHeader title="资料详情" back="/resources" />
      <div className="container mx-auto px-4 py-6 max-w-2xl space-y-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </>
  );
  if (!data) return (
    <>
      <PageMeta noindex title="资料不存在" canonicalPath="/resources" />
      <MobileHeader title="资料详情" back="/resources" />
      <div className="container mx-auto px-4 py-12 text-center text-sm text-muted-foreground">
        资料不存在或未通过审核
        <div className="mt-4"><Link href="/resources"><Button variant="outline">返回资料区</Button></Link></div>
      </div>
    </>
  );

  return (
    <>
      <PageMeta
        title={data.title}
        description={data.summary?.slice(0, 150) ?? "欧雷猫 AI 资源库资料"}
        canonicalPath={`/resources/${data.id}`}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              "itemListElement": [
                { "@type": "ListItem", "position": 1, "name": "首页", "item": "https://ouleimao.top" },
                { "@type": "ListItem", "position": 2, "name": "AI 资源库", "item": "https://ouleimao.top/resources" },
                { "@type": "ListItem", "position": 3, "name": data.title, "item": `https://ouleimao.top/resources/${data.id}` }
              ]
            },
            {
              "@type": "CreativeWork",
              "@id": `https://ouleimao.top/resources/${data.id}`,
              "url": `https://ouleimao.top/resources/${data.id}`,
              "name": data.title,
              "description": data.summary ?? "",
              "keywords": (data.tags ?? []).join(", "),
              "author": {
                "@type": "Person",
                "name": data.ownerNickname
              },
              "isPartOf": { "@id": "https://ouleimao.top/#website" }
            }
          ]
        })}</script>
      </Helmet>
      <MobileHeader title="资料详情" back="/resources" />
      <div className="bg-[#FFF9D6]/20 min-h-[100dvh] pb-24 md:pb-10">
        <div className="container mx-auto px-4 py-5 max-w-2xl space-y-4">
          {!data.isOfficialExample && user?.id === data.ownerId && (
            <OwnerActions
              kind="resources"
              id={data.id}
              isHidden={data.isHidden}
              editHref={`/resources/${data.id}/edit`}
              backHref="/resources"
              invalidateKeys={[`/api/resources/${data.id}`, "/api/resources/mine/all"]}
            />
          )}
          {/* Header */}
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#FFF9D6", color: "#1F1F1F" }}>{data.resourceType}</Badge>
                {data.isOfficialExample && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#E6F4FF", color: "#1677FF" }}>官方示例</Badge>}
                {data.isOneYuan && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#FF7A00", color: "#fff" }}>¥1 体验</Badge>}
              </div>
              <h1 className="text-lg font-bold leading-snug mb-2">{data.title}</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">{data.summary}</p>
              {data.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {data.tags.map((t: string) => (
                    <span key={t} className="text-[11px] px-2 py-0.5 rounded bg-muted text-muted-foreground">#{t}</span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Owner */}
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <UserAvatar src={data.ownerAvatar} size={40} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{data.ownerNickname}</div>
                <div className="text-[11px] text-muted-foreground">资料发布者 · {new Date(data.createdAt).toLocaleDateString("zh-CN")}</div>
              </div>
              {data.allowDm && (
                <ContactButton targetUserId={data.ownerId} isOfficialExample={!!data.isOfficialExample} size="sm" variant="outline" label="私信" />
              )}
            </CardContent>
            {!data.isOfficialExample && (
              <div className="px-4 pb-3 flex gap-2">
                <ReportDialog targetType="resource" targetId={data.id} buttonLabel="举报内容" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
                {data.ownerId && <ReportDialog targetType="user" targetId={data.ownerId} buttonLabel="举报发布者" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />}
              </div>
            )}
          </Card>

          {data.suitableFor && (
            <Card><CardContent className="p-5">
              <div className="text-xs font-bold text-muted-foreground mb-1.5">适合谁</div>
              <div className="text-sm leading-relaxed">{data.suitableFor}</div>
            </CardContent></Card>
          )}

          {data.content && (
            <Card><CardContent className="p-5">
              <div className="text-xs font-bold text-muted-foreground mb-2">详细内容</div>
              <div className="text-sm leading-relaxed whitespace-pre-wrap">{data.content}</div>
            </CardContent></Card>
          )}

          {data.media?.length > 0 && (
            <Card><CardContent className="p-5">
              <MediaGallery items={data.media} label="资料素材" />
            </CardContent></Card>
          )}

          {data.resourceLinks?.length > 0 && (
            <Card><CardContent className="p-5">
              <div className="text-xs font-bold text-muted-foreground mb-2">资料链接</div>
              <div className="space-y-2">
                {data.resourceLinks.map((url: string, i: number) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-[#1677FF] hover:underline break-all">
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    {url}
                  </a>
                ))}
              </div>
            </CardContent></Card>
          )}

          {data.isOneYuan && (
            <Card className="border-[#FFD21E]" style={{ background: "#FFF9D6" }}>
              <CardContent className="p-4 text-xs text-[#7A4000] leading-relaxed">
                <strong>¥1 体验区：</strong>支付 1 元即可解锁完整资料，可通过私信与作者直接沟通获取。
              </CardContent>
            </Card>
          )}

          <div className="text-[11px] text-muted-foreground text-center">
            内容由创作者发布，平台审核展示。请勿脱离平台私下交易。
          </div>
        </div>
      </div>
    </>
  );
}
