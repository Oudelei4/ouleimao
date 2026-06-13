import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileHeader } from "@/components/MobileHeader";
import { BookOpen, Plus, FileText } from "lucide-react";
import { MediaThumb } from "@/components/MediaThumb";

const TYPES = ["全部", "教程", "需求模板", "分镜模板", "提示词包", "选题包", "避坑清单", "工具清单", "接单手册", "工作流模板", "案例拆解"];

type Resource = {
  media?: Array<{ id: number; mediaUrl: string; kind: string }>;
  id: number; title: string; resourceType: string; summary: string;
  tags: string[]; isOneYuan: boolean; isOfficialExample: boolean; isHomeRecommended: boolean;
  ownerNickname: string; createdAt: string;
};

export default function ResourcesIndex() {
  const { user } = useAuth();
  const [type, setType] = useState("全部");
  const { data = [], isLoading } = useQuery<Resource[]>({
    queryKey: ["/api/resources"],
    queryFn: async () => {
      const r = await fetch("/api/resources");
      if (!r.ok) return [];
      return r.json();
    },
  });
  const filtered = type === "全部" ? data : data.filter(r => r.resourceType === type);

  return (
    <>
      <MobileHeader title="1 元专区" back="/" />
      <div className="bg-[#F7F8FA] min-h-[100dvh] pb-20 md:pb-10">
        {/* Hero */}
        <section className="px-4 pt-6 pb-5 border-b bg-white">
          <div className="container mx-auto max-w-4xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full mb-3 border"
              style={{ color: "#1F1F1F", borderColor: "#e5e7eb", background: "#fff" }}>
              <BookOpen className="h-3 w-3" />
              创作者发布 · 平台审核
            </div>
            <h1 className="text-xl md:text-2xl font-bold leading-snug mb-1.5 text-foreground">
              AI资料库 · 1 元体验
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              教程、模板、提示词包、安装步骤、AI 工具清单、副业资料包……都是创作者整理的内容。
            </p>
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-[11px]">
                <span className="font-bold text-[#FF7A00]">¥1 体验</span>
                <span className="text-muted-foreground">支付功能未开放</span>
              </div>
              <div className="text-[11px] text-muted-foreground">当前可收藏、查看说明，或在站内联系发布者</div>
              <Link href={`/support/contact?type=${encodeURIComponent("其他问题")}`} className="text-[11px] text-[#FF7A00] font-bold underline ml-2">
                有问题？联系客服
              </Link>
            </div>
          </div>
        </section>

        {/* Type filter */}
        <section className="container mx-auto px-4 pt-4 max-w-5xl">
          <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-2 no-scrollbar">
            {TYPES.map(t => (
              <button key={t} onClick={() => setType(t)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs border transition-colors ${type === t ? "text-[#1F1F1F] border-transparent font-medium" : "bg-white border-border text-muted-foreground"}`}
                style={type === t ? { background: "#FFD21E" } : {}}>
                {t}
              </button>
            ))}
          </div>
        </section>

        {/* List */}
        <section className="container mx-auto px-4 py-4 max-w-5xl">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
            </div>
          ) : filtered.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
              这个分类下暂时还没有审核通过的资料
              {user && (
                <div className="mt-4">
                  <Link href="/resources/post"><Button variant="outline" size="sm">我有资料想分享</Button></Link>
                </div>
              )}
            </CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map(r => (
                <Link key={r.id} href={`/resources/${r.id}`}>
                  <Card className="hover:shadow-md hover:border-[#FFD21E] transition-all cursor-pointer h-full">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                        <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#F0F0F0", color: "#555" }}>{r.resourceType}</Badge>
                        {r.isOfficialExample && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#E6F4FF", color: "#1677FF" }}>官方示例</Badge>}
                        {r.isHomeRecommended && <Badge className="text-[10px] px-1.5 h-4 badge-warning">推荐</Badge>}
                        {r.isOneYuan && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#FF7A00", color: "#fff" }}>¥1</Badge>}
                      </div>
                      <div className="font-bold text-sm mb-1 line-clamp-2">{r.title}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2 mb-2">{r.summary}</div>
                      {r.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {r.tags.slice(0, 4).map(t => (
                            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{t}</span>
                          ))}
                        </div>
                      )}
                      <div className="text-[11px] text-muted-foreground">来自 @{r.ownerNickname}</div>
                      {r.media && r.media.length > 0 && <MediaThumb items={r.media} />}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* CTA */}
        <section className="container mx-auto px-4 pb-4 max-w-5xl">
          <Card className="border border-gray-200 bg-white">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="font-bold mb-1">你也有实战经验？</div>
                <div className="text-xs text-muted-foreground">把整理好的模板、提示词、避坑清单分享出来，帮到别人也建立专业形象</div>
              </div>
              <Link href={user ? "/resources/post" : "/login?next=/resources/post"}>
                <Button className="text-white border-none" style={{ background: "#1677FF" }}>
                  <Plus className="h-4 w-4 mr-1" />发布资料
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>

        {/* V7.0-lite: 开服共创计划轻入口 */}
        <section className="container mx-auto px-4 pb-8 max-w-5xl">
          <Link href="/creator-boost">
            <Card className="border border-gray-200 bg-white cursor-pointer hover:shadow-sm transition-all">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-foreground">开服共创计划 · 最高 318 元激励</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">在抖音 / 小红书 / 快手介绍 欧雷猫，5000 赞达标即可投稿</div>
                </div>
                <span className="text-xs text-[#FF7A00] font-bold shrink-0">去投稿 ›</span>
              </CardContent>
            </Card>
          </Link>
        </section>
      </div>
    </>
  );
}
