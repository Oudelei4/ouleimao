import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Inbox, ArrowRight } from "lucide-react";

const KIND_LABELS: Record<string, { label: string; color: string }> = {
  support: { label: "客服", color: "badge-warning" },
  creator_boost: { label: "投稿", color: "badge-info" },
  report: { label: "举报", color: "badge-danger" },
  feedback: { label: "反馈", color: "badge-default" },
  task: { label: "需求", color: "badge-info" },
  resource: { label: "1元内容", color: "badge-success" },
  provider: { label: "接单名片", color: "badge-info" },
};

export default function AdminInbox() {
  const [filter, setFilter] = useState<"all" | "pending" | string>("all");
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/inbox"],
    queryFn: async () => {
      const r = await fetch("/api/admin/inbox?limit=200", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });

  const items = useMemo(() => {
    const all = data?.items ?? [];
    if (filter === "all") return all;
    if (filter === "pending") return all.filter((it: any) => it.pending);
    return all.filter((it: any) => it.kind === filter);
  }, [data, filter]);

  const kinds = ["all", "pending", "support", "creator_boost", "report", "feedback", "task", "resource", "provider"];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2"><Inbox className="h-5 w-5 text-primary" />运营收件箱</h1>
          <p className="text-sm text-muted-foreground">聚合客服 / 投稿 / 举报 / 反馈 / 需求 / 1元内容 / 接单名片，统一查看与跳转。</p>
        </div>
        {data && (
          <Badge className={data.pendingTotal > 0 ? "badge-danger" : "badge-success"}>
            待处理 {data.pendingTotal} 条
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {kinds.map(k => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3 py-1 rounded-full text-xs border transition ${
              filter === k ? "bg-primary text-white border-primary" : "bg-card hover:bg-muted"
            }`}
          >
            {k === "all" ? "全部" : k === "pending" ? "仅待处理" : KIND_LABELS[k]?.label ?? k}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">最近 {items.length} 条</CardTitle></CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">暂无记录</div>
          ) : items.map((it: any) => {
            const meta = KIND_LABELS[it.kind] ?? { label: it.kindLabel, color: "badge-default" };
            return (
              <Link key={`${it.kind}-${it.id}`} href={it.href}>
                <div className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0 hover:bg-muted/40 cursor-pointer">
                  <Badge className={`${meta.color} text-[10px] shrink-0`}>{meta.label}</Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{it.title}</p>
                    <p className="text-[11px] text-muted-foreground">{it.userNickname}（uid:{it.userId ?? "—"}） · {new Date(it.createdAt).toLocaleString("zh-CN")}</p>
                  </div>
                  <Badge className={it.pending ? "badge-danger text-xs" : "badge-default text-xs"}>{it.status}</Badge>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
