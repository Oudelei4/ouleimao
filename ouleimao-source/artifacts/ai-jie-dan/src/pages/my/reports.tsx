import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { MobileHeader } from "@/components/MobileHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Flag } from "lucide-react";
import { useAuth } from "@/lib/auth";

const STATUS_BADGE: Record<string, string> = {
  pending: "badge-warning", reviewing: "badge-info",
  resolved: "badge-success", rejected: "badge-default",
  malicious: "badge-danger",
};

export default function MyReports() {
  const { user, loading } = useAuth();
  const { data, isLoading } = useQuery<{ total: number; list: any[] }>({
    queryKey: ["/api/my/reports"],
    queryFn: async () => {
      const r = await fetch("/api/my/reports", { credentials: "include" });
      if (!r.ok) return { total: 0, list: [] };
      return r.json();
    },
    enabled: !!user,
  });

  if (!loading && !user) {
    return (
      <>
        <MobileHeader title="我的举报" back="/my" />
        <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">
          请先<Link href="/login?next=/my/reports" className="text-[#1677FF] underline">登录</Link>查看你的举报记录
        </div>
      </>
    );
  }

  return (
    <>
      <MobileHeader title="我的举报" back="/my" />
      <div className="container mx-auto px-4 py-4 max-w-2xl space-y-3">
        <div className="text-xs text-muted-foreground">
          共 {data?.total ?? 0} 条举报记录 · 平台 24 小时内核查处理
        </div>
        {isLoading ? (
          <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
        ) : (data?.list ?? []).length === 0 ? (
          <Card className="py-20 text-center text-muted-foreground">
            <Flag className="mx-auto h-10 w-10 mb-3 opacity-30" />
            <div>暂无举报记录</div>
          </Card>
        ) : (
          (data!.list).map((r: any) => (
            <Card key={r.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs text-muted-foreground">举报 #{r.id}</div>
                <Badge className={`${STATUS_BADGE[r.status] ?? "badge-default"} text-xs`}>{r.statusLabel}</Badge>
              </div>
              <div className="text-sm font-medium">
                {r.targetType} #{r.targetId} · <span className="text-[#FF7A00]">{r.category}</span>
              </div>
              <div className="text-sm text-muted-foreground line-clamp-2">{r.description}</div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t">
                <span>证据 {r.mediaCount} 份</span>
                <span>{new Date(r.createdAt).toLocaleString("zh-CN")}</span>
              </div>
              {r.adminNote && (
                <div className="text-xs bg-amber-50 border border-amber-200 rounded p-2">
                  <span className="font-medium">平台回复：</span>{r.adminNote}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </>
  );
}
