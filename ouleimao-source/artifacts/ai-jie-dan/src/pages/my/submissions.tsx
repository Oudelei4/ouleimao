import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, ChevronLeft, EyeOff, ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth";

const STATUS_BADGE: Record<string, string> = {
  "待处理": "badge-warning",
  "跟进中": "badge-info",
  "已撮合": "badge-success",
  "已关闭": "badge-default",
};

export default function MySubmissions() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  useEffect(() => { if (!loading && !user) navigate("/login?next=/my/submissions"); }, [user, loading, navigate]);

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/submissions/mine"],
    queryFn: async () => { const r = await fetch("/api/submissions/mine", { credentials: "include" }); return r.json(); },
    enabled: !!user,
  });


  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <Link href="/my" className="flex items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" />返回</Link>
        <Link href="/publish"><Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">+ 发布需求</Button></Link>
      </div>
      <h1 className="text-2xl font-bold mb-1">我发布的 AI 需求</h1>
      <p className="text-sm text-muted-foreground mb-6">点击任意需求可进入详情页，查看创作者方案与对话。</p>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Card key={i}><CardContent className="p-4 space-y-2"><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-32" /></CardContent></Card>)}</div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <FileText className="mx-auto h-12 w-12 mb-4 opacity-30" />
          <p className="font-medium mb-4">还没有提交过需求</p>
          <Link href="/publish"><Button className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">立即发布</Button></Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((s) => {
            const isTaskGone = s.taskIsDeleted || (s.taskIsHidden && !s.taskId);
            const href = s.taskId && !s.taskIsDeleted ? `/tasks/${s.taskId}` : null;
            const inner = (
              <Card className={`${s.isHidden || isTaskGone ? "opacity-60" : ""} ${href ? "hover:border-[#1677FF] transition-colors cursor-pointer" : ""}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-xs text-muted-foreground">#{s.id}</span>
                    {s.taskId && !s.taskIsDeleted && <Badge className="badge-info text-xs">大厅 #{s.taskId}</Badge>}
                    <Badge className={`text-xs ${STATUS_BADGE[s.status] ?? "badge-default"}`}>{s.status}</Badge>
                    <Badge variant="outline" className="text-xs">{s.category}</Badge>
                    {s.needCommercial && <Badge className="badge-info text-xs">商用</Badge>}
                    {s.needExclusive && <Badge className="badge-warning text-xs">独家</Badge>}
                    {s.isHidden && <Badge className="badge-default text-xs"><EyeOff className="h-3 w-3 mr-0.5" />已隐藏</Badge>}
                    {s.taskIsDeleted && <Badge className="badge-danger text-xs">需求已下架</Badge>}
                  </div>
                  <div className="font-medium mb-1 flex items-center gap-1">
                    <span className="truncate">{s.title}</span>
                    {href && <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                  </div>
                  <div className="text-sm text-muted-foreground line-clamp-2 mb-3">{s.description}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>预算：<span className="text-[#FF7A00] font-medium">{formatBudget(s)}</span></span>
                    {s.deadline && <span>期望：{s.deadline}</span>}
                    <span>提交：{new Date(s.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                </CardContent>
              </Card>
            );
            return href ? <Link key={s.id} href={href}>{inner}</Link> : <div key={s.id}>{inner}</div>;
          })}
        </div>
      )}
    </div>
  );
}
