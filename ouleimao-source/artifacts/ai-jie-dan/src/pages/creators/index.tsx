import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { Shield, MessageSquare, Star, Sparkles } from "lucide-react";
import { AcceptStatusBadge } from "@/components/AcceptStatusBadge";
import { HandleSearchBox } from "@/components/HandleSearchBox";
import { PageMeta } from "@/components/PageMeta";

const SKILL_FILTERS = ["全部", "OpenClaw", "Dify", "Coze", "n8n", "ComfyUI", "API 接入", "AI 视频", "工具排错", "商家宣传", "自动化工作流"];

export default function CreatorsList() {
  const [skill, setSkill] = useState("全部");
  const { data: list = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/creators", skill],
    queryFn: async () => {
      const url = skill === "全部" ? "/api/creators" : `/api/creators?skill=${encodeURIComponent(skill)}`;
      const r = await fetch(url);
      return r.json();
    },
  });

  // V6.3.1: 内测期真实创作者较少时，给出更友好的兜底文案；只统计真实入驻（非示例）
  const realCount = list.filter((c: any) => c.userId).length;
  const isSparse = !isLoading && realCount < 5;

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <PageMeta
        title="找 AI 创作者"
        description="欧雷猫创作者广场：浏览会 AI 视频、自动化、工具开发的创作者。查看作品集、能力标签，直接沟通下单。"
        canonicalPath="/creators"
      />
      <div className="mb-5">
        <h1 className="text-xl font-bold mb-1">AI 创作者</h1>
        <p className="text-xs text-muted-foreground">入驻接单人 · 按方向找对应的人 · 平台内私信沟通，不要走平台外</p>
      </div>

      {isSparse && (
        <div className="mb-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 md:p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4 text-[#1F1F1F]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm mb-1">创作者招募中</div>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                平台正在招募各方向创作者。如果你会 AI 视频、AI 图片/海报、自动化工作流等，欢迎发布作品，让需求方主动找到你。
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/works/post"><Button size="sm" className="h-8 text-xs bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">发布作品</Button></Link>
                <Link href="/tasks"><Button size="sm" variant="ghost" className="h-8 text-xs">先去需求大厅看看</Button></Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-4">
        <HandleSearchBox placeholder="按接单号找创作者，例如 jd00043" />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {SKILL_FILTERS.map(s => (
          <button key={s} onClick={() => setSkill(s)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-all ${skill === s ? "border-[#1677FF] bg-blue-50 text-[#1677FF] font-medium" : "bg-white hover:border-[#1677FF]/40"}`}>
            {s}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-44 w-full" />)}
        </div>
      ) : list.length === 0 ? (
        <Card><CardContent className="text-center py-16 text-sm text-muted-foreground">
          <Sparkles className="h-10 w-10 mx-auto mb-3 text-[#FFD21E]" />
          <div className="font-medium text-foreground mb-1">创作者招募中</div>
          <p className="text-xs">「{skill}」方向暂无入驻创作者，欢迎成为第一个。</p>
          <div className="mt-4 flex flex-wrap gap-2 justify-center">
            <Link href="/works/post"><Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">发布作品</Button></Link>
            {skill !== "全部" && <Button size="sm" variant="ghost" onClick={() => setSkill("全部")}>查看全部</Button>}
          </div>
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map(c => (
            <Card key={c.id} className="hover:border-[#FFD21E] transition-all">
              <CardContent className="p-4">
                <div className="flex items-start gap-3 mb-3">
                  <UserAvatar src={c.avatar} size={48} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm mb-1 flex items-center gap-1.5 flex-wrap">
                      <Link href={`/creators/${c.id}`}><span className="hover:underline cursor-pointer">{c.nickname}</span></Link>
                      <AcceptStatusBadge value={c.acceptStatus} />
                      {!c.userId && <Badge className="text-[10px] px-1.5 h-4 text-white border-none" style={{background:"#1677FF"}}>示例</Badge>}
                      {c.teamOrIndividual === "team" && <Badge className="badge-info text-[10px] px-1.5 h-4">团队</Badge>}
                      {c.willingDeposit && <Badge className="badge-success text-[10px] px-1.5 h-4 gap-0.5"><Shield className="h-2.5 w-2.5"/>愿缴保证金</Badge>}
                    </div>
                    {/* V6.6.1: 创作者信任轻徽（来源真实，不做等级系统） */}
                    <div className="flex flex-wrap gap-1 mb-1">
                      {c.userId && <Badge className="text-[10px] px-1.5 h-4 border-none" style={{background:"#E6F4FF", color:"#1677FF"}}>真实创作者</Badge>}
                      {(c.skills?.length > 0 || c.expertise?.length > 0) && (c.portfolioLinks || c.workCount > 0) && <Badge className="text-[10px] px-1.5 h-4 border-none" style={{background:"#F0F0F0", color:"#555"}}>资料完整</Badge>}
                      {c.workCount > 0 && <Badge className="text-[10px] px-1.5 h-4 border-none" style={{background:"#F6FFED", color:"#52C41A"}}>已上传作品 {c.workCount}</Badge>}
                      {c.isHomeRecommended && <Badge className="text-[10px] px-1.5 h-4 border-none" style={{background:"#1677FF", color:"#fff"}}>平台推荐</Badge>}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      接单 <strong className="text-foreground">{c.selectedCount > 0 ? c.selectedCount : "—"}</strong>
                      <span className="mx-1">·</span>评价 暂无
                      <span className="mx-1">·</span>作品 {c.workCount}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[#FF7A00] font-bold text-sm">{c.priceMin ? `¥${c.priceMin}起` : "面议"}</div>
                    {c.priceMax && <div className="text-[10px] text-muted-foreground">最高 ¥{c.priceMax}</div>}
                  </div>
                </div>
                {c.selfIntro && <p className="text-xs text-muted-foreground line-clamp-2 mb-2 leading-relaxed">{c.selfIntro}</p>}
                <div className="flex flex-wrap gap-1 mb-3">
                  {(c.skills?.length > 0 ? c.skills : c.expertise || []).slice(0, 6).map((t: string) => (
                    <span key={t} className="text-[11px] px-2 py-0.5 rounded bg-[#FFF9D6] text-[#FF7A00]">{t}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3 text-[10px]">
                  {c.supportPhased && <Badge className="badge-info text-[10px] px-1.5 h-4">支持分阶段</Badge>}
                  {c.supportLongVideo && <Badge className="badge-info text-[10px] px-1.5 h-4">支持长视频</Badge>}
                  {c.supportVideo && <Badge className="badge-info text-[10px] px-1.5 h-4">AI 视频</Badge>}
                </div>
                <div className="flex gap-2">
                  <Link href={`/creators/${c.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full h-7 text-xs border-[#FFD21E]">查看主页</Button>
                  </Link>
                  {c.userId && (
                    <Link href={`/messages?to=${c.userId}`} className="flex-1">
                      <Button size="sm" className="w-full h-7 text-xs bg-[#1677FF] text-white border-none gap-1 hover:bg-[#1677FF]/90"><MessageSquare className="h-3 w-3"/>私信聊聊</Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-6 p-4 rounded-xl border bg-[#FFFDF4] text-xs text-muted-foreground">
        <Star className="inline h-3.5 w-3.5 text-[#FF7A00] mr-1" />
        平台内交易保障提示：通过平台私信沟通才能在出现问题时申请仲裁；私下交易（加微信、QQ、走第三方付款）无法获得资金保障与售后支持。
      </div>
    </div>
  );
}
