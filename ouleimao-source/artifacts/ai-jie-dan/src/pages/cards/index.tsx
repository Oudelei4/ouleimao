import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { Shield, MessageSquare, Plus, Clock } from "lucide-react";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";
import { HandleSearchBox } from "@/components/HandleSearchBox";
import { MediaThumb } from "@/components/MediaThumb";
import { PageMeta } from "@/components/PageMeta";

export default function CardsList() {
  const { data: list = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/cards"],
    queryFn: async () => { const r = await fetch("/api/cards"); return r.json(); },
  });

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <PageMeta
        title="创作者名片 — AI 接单者主页"
        description="浏览欧雷猫创作者名片：技能标签、接单状态、代表作品一览。找到合适的 AI 创作者，直接发起合作。"
        canonicalPath="/cards"
      />
      <div className="flex items-start justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold mb-1">找创作者</h1>
          <p className="text-xs text-muted-foreground">浏览所有 AI 创作者的主页与作品，按擅长方向、报价挑选合适的人</p>
        </div>
        <Link href="/works/post"><Button className="bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"><Plus className="h-4 w-4"/>发布作品</Button></Link>
      </div>

      <div className="mb-4">
        <HandleSearchBox placeholder="按接单号找创作者，例如 jd00043" />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-52 w-full" />)}
        </div>
      ) : list.length === 0 ? (
        <Card><CardContent className="text-center py-16 text-sm text-muted-foreground">
          还没有匹配的创作者
          <div className="mt-4">
            <Link href="/works/post"><Button className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">发布我的作品</Button></Link>
          </div>
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {list.map(c => (
            <Card key={c.id} className="hover:border-[#FFD21E] hover:shadow-sm transition-all">
              <CardContent className="p-4">
                <div className="flex items-start gap-3 mb-3">
                  <UserAvatar src={c.avatar} size={44} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Link href={`/cards/${c.id}`}>
                        <div className="font-semibold text-sm hover:underline cursor-pointer">{c.nickname}</div>
                      </Link>
                      <AcceptStatusBadge value={c.acceptStatus} />
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5"><Clock className="h-3 w-3"/>响应快</div>
                  </div>
                  <div className="text-[#FF7A00] font-bold text-sm shrink-0">{c.priceMin ? `¥${c.priceMin}起` : "面议"}</div>
                </div>

                <div className="flex flex-wrap gap-1 mb-3">
                  {(c.skills?.length > 0 ? c.skills : c.expertise || []).slice(0, 4).map((t: string) => (
                    <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-[#FFF9D6] text-[#FF7A00]">{t}</span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1 mb-3">
                  {c.supportPhased && <Badge className="badge-info text-[10px] px-1.5 h-4">分阶段</Badge>}
                  {c.willingDeposit && <Badge className="badge-success text-[10px] px-1.5 h-4 gap-0.5"><Shield className="h-2.5 w-2.5"/>愿缴保证金</Badge>}
                  {c.supportLongVideo && <Badge className="badge-info text-[10px] px-1.5 h-4">长视频</Badge>}
                </div>

                {c.media?.length > 0 && <MediaThumb items={c.media} max={3} />}
                <div className="flex gap-1.5 mt-2">
                  <Link href={`/cards/${c.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full h-7 text-xs">名片详情</Button>
                  </Link>
                  {c.userId && (
                    <Link href={`/messages?to=${c.userId}`} className="flex-1">
                      <Button size="sm" className="w-full h-7 text-xs bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"><MessageSquare className="h-3 w-3"/>私信</Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
