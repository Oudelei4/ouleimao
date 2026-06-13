import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, Package, MessageSquare, Star, Info, CheckCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { MobileHeader } from "@/components/MobileHeader";

const TYPE_ICON: Record<string, any> = {
  application: Package,
  message: MessageSquare,
  order: Package,
  review: Star,
  system: Info,
};
const TYPE_COLOR: Record<string, string> = {
  application: "bg-primary/10 text-primary",
  message: "bg-purple-100 text-purple-600",
  order: "bg-amber-100 text-amber-600",
  review: "bg-yellow-100 text-yellow-500",
  system: "bg-gray-100 text-gray-500",
};

type Filter = "all" | "unread" | "application" | "message" | "order" | "system";
const FILTERS: { v: Filter; label: string }[] = [
  { v: "all", label: "全部" },
  { v: "unread", label: "未读" },
  { v: "application", label: "方案" },
  { v: "message", label: "私信" },
  { v: "order", label: "订单" },
  { v: "system", label: "系统" },
];

const PAGE_SIZE = 15;

function linkFor(n: any): string | null {
  switch (n.relatedType) {
    case "task": return n.relatedId ? `/tasks/${n.relatedId}` : null;
    case "order": return n.relatedId ? `/orders/${n.relatedId}` : null;
    case "payment_order": return n.relatedId ? `/orders/${n.relatedId}` : "/my/orders";
    case "intent":
    case "order_intent": return n.relatedId ? `/order-intents/${n.relatedId}` : null;
    case "application": return n.relatedId ? `/tasks/${n.relatedId}?tab=applications` : null;
    case "message":
    case "conversation": return n.relatedId ? `/messages/${n.relatedId}` : "/messages";
    case "review": return n.relatedId ? `/orders/${n.relatedId}` : null;
    case "report": return "/my/reports";
    default: return null;
  }
}

function fallbackFor(n: any): string {
  switch (n.type) {
    case "application": return "/my/applications";
    case "message": return "/messages";
    case "order": return "/my/orders";
    case "report": return "/my/reports";
    default: return "/notifications";
  }
}

export default function Notifications() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/notifications");
  }, [loading, user, navigate]);

  // Reset visible count when filter changes
  useEffect(() => { setPageSize(PAGE_SIZE); }, [filter]);

  const { data: notifs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/notifications"],
    queryFn: async () => {
      const r = await fetch("/api/notifications");
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  const readOne = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/notifications"] });
      qc.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    },
  });

  const readAll = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/notifications/read-all", { method: "POST" });
      if (!r.ok) throw new Error("失败");
    },
    onSuccess: () => {
      toast({ title: "已全部标为已读" });
      qc.invalidateQueries({ queryKey: ["/api/notifications"] });
      qc.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    },
    onError: () => toast({ title: "操作失败", description: "请稍后再试", variant: "destructive" }),
  });

  const unread = notifs.filter((n: any) => !n.isRead);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: notifs.length, unread: unread.length, application: 0, message: 0, order: 0, system: 0 };
    for (const n of notifs) if (c[n.type] !== undefined && !n.isRead) c[n.type]++;
    return c;
  }, [notifs, unread.length]);

  const filtered = useMemo(() => {
    if (filter === "all") return notifs;
    if (filter === "unread") return notifs.filter((n: any) => !n.isRead);
    return notifs.filter((n: any) => n.type === filter);
  }, [notifs, filter]);

  const visible = filtered.slice(0, pageSize);
  const hasMore = filtered.length > visible.length;

  const handleClick = (n: any) => {
    const href = linkFor(n) ?? fallbackFor(n);
    if (!n.isRead) readOne.mutate(n.id);
    if (href) navigate(href);
  };

  if (!user) return null;

  return (
    <>
      <MobileHeader title="通知" />
      <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-6">
        <div className="hidden md:flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">通知</h1>
            {unread.length > 0 && <Badge className="badge-danger">{unread.length} 条未读</Badge>}
          </div>
          {unread.length > 0 && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
              <CheckCheck className="h-4 w-4" />全部已读
            </Button>
          )}
        </div>

        {/* Mobile inline action row */}
        <div className="md:hidden flex items-center justify-between mb-3">
          <span className="text-xs text-muted-foreground">{unread.length > 0 ? `${unread.length} 条未读` : "全部已读"}</span>
          {unread.length > 0 && (
            <Button variant="outline" size="sm" className="gap-1 h-8 text-xs" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
              <CheckCheck className="h-3.5 w-3.5" />全部已读
            </Button>
          )}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 -mx-1 px-1 scrollbar-hide">
          {FILTERS.map(f => {
            const active = filter === f.v;
            const badgeNum = f.v === "all" ? counts.all : f.v === "unread" ? counts.unread : counts[f.v];
            return (
              <button
                key={f.v}
                onClick={() => setFilter(f.v)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs border transition-colors flex items-center gap-1 ${active ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background hover:border-primary/50"}`}
              >
                {f.label}
                {f.v === "unread" && badgeNum > 0 && (
                  <span className={`text-[10px] px-1 rounded-full ${active ? "bg-white/20" : "bg-destructive text-white"}`}>{badgeNum}</span>
                )}
                {f.v !== "all" && f.v !== "unread" && badgeNum > 0 && (
                  <span className={`text-[10px] px-1 rounded-full ${active ? "bg-white/20" : "bg-muted text-muted-foreground"}`}>{badgeNum}</span>
                )}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}><CardContent className="p-4 flex gap-3"><Skeleton className="w-10 h-10 rounded-full" /><div className="space-y-2 flex-1"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-full" /></div></CardContent></Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Bell className="mx-auto h-12 w-12 mb-4 opacity-30" />
            <p className="font-medium mb-1">{filter === "all" ? "暂无通知" : filter === "unread" ? "没有未读通知" : "该分类下暂无通知"}</p>
            <p className="text-sm">{filter === "all" ? "有方案、私信、订单意向变化时会在这里提醒你。" : "切换到其他分类看看。"}</p>
            {filter === "all" && (
              <div className="flex justify-center gap-2 mt-5">
                <Link href="/tasks"><Button variant="outline" size="sm">去需求大厅</Button></Link>
                <Link href="/messages"><Button variant="outline" size="sm">查看私信</Button></Link>
              </div>
            )}
            {filter !== "all" && (
              <div className="flex justify-center gap-2 mt-5">
                <Button variant="outline" size="sm" onClick={() => setFilter("all")}>查看全部</Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {visible.map((n: any) => {
                const Icon = TYPE_ICON[n.type] ?? Bell;
                const colorClass = TYPE_COLOR[n.type] ?? "bg-gray-100 text-gray-500";
                return (
                  <Card
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleClick(n)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleClick(n); }
                    }}
                    className={`transition-all cursor-pointer hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 ${n.isRead ? 'opacity-70' : 'border-primary/20 bg-blue-50/20'}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium text-sm flex items-center gap-1.5">
                                {n.title}
                                {!n.isRead && <span className="w-2 h-2 bg-primary rounded-full inline-block shrink-0" />}
                              </div>
                              <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{n.content}</p>
                            </div>
                            <div className="text-xs text-muted-foreground shrink-0">
                              {new Date(n.createdAt).toLocaleDateString("zh-CN")}
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            {hasMore && (
              <div className="flex justify-center mt-4">
                <Button variant="outline" size="sm" onClick={() => setPageSize(s => s + PAGE_SIZE)}>
                  加载更多（剩余 {filtered.length - visible.length} 条）
                </Button>
              </div>
            )}
            {!hasMore && filtered.length > PAGE_SIZE && (
              <div className="text-center text-xs text-muted-foreground mt-4">— 已显示全部 {filtered.length} 条 —</div>
            )}
          </>
        )}
      </div>
    </>
  );
}
