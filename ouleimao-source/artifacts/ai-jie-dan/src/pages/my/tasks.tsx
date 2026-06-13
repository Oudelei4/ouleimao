import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, ChevronRight, Clock, Users } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  "招募中": "badge-success",
  "沟通中": "badge-info",
  "进行中": "badge-warning",
  "已完成": "badge-default",
  "已关闭": "badge-default",
  "已选择服务方": "badge-info",
};

export default function MyTasks() {
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["/api/tasks/my"],
    queryFn: async () => { const r = await fetch("/api/tasks/my", { credentials: "include" }); if (!r.ok) return []; return r.json(); },
  });

  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">我发布的需求</h1>
        <Link href="/publish"><Button className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">+ 发布需求</Button></Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-4 space-y-2"><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-32" /></CardContent></Card>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <FileText className="mx-auto h-12 w-12 mb-4 opacity-30" />
          <p className="font-medium mb-4">还没有发布过需求</p>
          <Link href="/publish"><Button className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">立即发布需求</Button></Link>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task: any) => {
            const budget = formatBudget(task);
            return (
              <Link key={task.id} href={`/tasks/${task.id}`}>
                <Card className="hover:shadow-md transition-all cursor-pointer">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-sm flex-1 mr-3 line-clamp-2">{task.title}</h3>
                      <Badge className={`${STATUS_BADGE[task.status] ?? 'badge-default'} text-xs shrink-0`}>{task.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{task.deadline}</span>
                        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{task.applicationCount}人申请</span>
                      </div>
                      <span className={`font-bold ${task.budgetType === 'negotiable' ? 'text-muted-foreground' : 'text-[#FF7A00]'}`}>{budget}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
