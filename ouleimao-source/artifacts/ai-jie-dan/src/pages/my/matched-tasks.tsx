import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useEffect } from "react";
import { formatBudget } from "@/lib/money";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileHeader } from "@/components/MobileHeader";
import { Zap, ChevronLeft, Clock, Users } from "lucide-react";

function budgetLabel(t: any) {
  return formatBudget(t);
}

export default function MyMatchedTasks() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/matched-tasks");
  }, [user, loading, navigate]);

  const { data, isLoading } = useQuery({
    queryKey: ["/api/my/matched-tasks"],
    queryFn: async () => {
      const r = await fetch("/api/my/matched-tasks", { credentials: "include" });
      if (!r.ok) return { tasks: [] };
      return r.json();
    },
    enabled: !!user,
  });

  const { data: cap } = useQuery({
    queryKey: ["/api/my/capabilities"],
    queryFn: async () => {
      const r = await fetch("/api/my/capabilities", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!user,
  });

  const tasks = data?.tasks ?? [];

  return (
    <div className="container mx-auto px-4 py-5 max-w-xl pb-24">
      <MobileHeader title="能力匹配需求" />

      <div className="flex items-center gap-2 mb-5">
        <Link href="/my">
          <button className="text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-5 w-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-lg font-bold">与你能力匹配的需求</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {cap?.capabilityTypes?.length > 0
              ? `基于你的能力：${(cap.capabilityTypes as string[]).slice(0,3).join("、")}`
              : "配置能力后查看推荐需求"}
          </p>
        </div>
      </div>

      {!cap && !isLoading && (
        <Card className="mb-4 border-dashed">
          <CardContent className="p-6 text-center">
            <Zap className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <div className="font-medium mb-1">还没有配置能力</div>
            <p className="text-sm text-muted-foreground mb-4">先告诉平台你擅长什么，我们帮你找需求</p>
            <Link href="/my/capabilities">
              <Button className="text-white border-none" style={{ background: "#FF7A00" }}>去配置我的能力</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {isLoading && (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <Card key={i}><CardContent className="p-4 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </CardContent></Card>
          ))}
        </div>
      )}

      {!isLoading && cap && tasks.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="p-6 text-center">
            <Zap className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <div className="font-medium mb-1">暂时没有匹配的需求</div>
            <p className="text-sm text-muted-foreground mb-4">平台在持续收集新需求，已标注匹配标签的需求会自动出现在这里</p>
            <Link href="/tasks">
              <Button variant="outline">浏览全部需求大厅</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <div className="space-y-3">
          {tasks.map((task: any) => (
            <Card key={task.id} className="hover:shadow-md transition-all">
              <CardContent className="p-4">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h3 className="font-bold text-sm leading-snug line-clamp-2 flex-1">{task.title}</h3>
                  <span className="font-bold text-sm shrink-0 whitespace-nowrap"
                    style={{ color: task.budgetType === "negotiable" ? undefined : "#FF7A00" }}>
                    {budgetLabel(task)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mb-2.5">
                  <Zap className="h-3 w-3 text-primary shrink-0" />
                  <span className="text-xs text-primary">{task.matchReason}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{task.deadline}</span>
                  <Badge variant="outline" className="badge-default text-xs">{task.category}</Badge>
                </div>
                <Link href={`/tasks/${task.id}`}>
                  <Button size="sm" className="w-full text-white border-none font-bold" style={{ background: "#FF7A00" }}>
                    查看需求 / 提交方案
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
          <p className="text-center text-xs text-muted-foreground py-2">共 {tasks.length} 条匹配需求</p>
        </div>
      )}
    </div>
  );
}
