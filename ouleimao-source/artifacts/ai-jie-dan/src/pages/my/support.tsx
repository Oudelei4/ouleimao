import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";
import { Headphones, Plus, MessageSquare } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  pending: "badge-warning",
  processing: "badge-info",
  resolved: "badge-success",
  closed: "badge-default",
};

export default function MySupport() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/support");
  }, [user, loading, navigate]);

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/support/tickets/my"],
    queryFn: async () => {
      const r = await fetch("/api/support/tickets/my", { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] pb-24 md:pb-10">
      <MobileHeader title="我的客服记录" back="/my" />
      <div className="container mx-auto px-4 py-5 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2"><Headphones className="h-5 w-5 text-[#FF7A00]" />我的客服记录</h1>
            <p className="text-xs text-muted-foreground mt-1">工单处理，结果会在这里展示回复</p>
          </div>
          <Link href="/support/contact">
            <Button className="text-white border-none" style={{ background: "#1677FF" }}>
              <Plus className="h-4 w-4 mr-1" />新建工单
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="text-center py-10 text-sm text-muted-foreground">加载中…</div>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <MessageSquare className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground mb-4">还没有提交过客服工单</p>
              <Link href="/support/contact">
                <Button className="text-white border-none" style={{ background: "#1677FF" }}>联系官方客服</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map(it => (
              <Card key={it.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className="badge-info text-xs">{it.type}</Badge>
                      <Badge className={`text-xs ${STATUS_BADGE[it.status] ?? "badge-default"}`}>{it.statusLabel}</Badge>
                      <span className="text-[11px] text-muted-foreground">#{it.id}</span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(it.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  <div className="text-sm font-bold mb-1.5">{it.title}</div>
                  <div className="text-xs text-muted-foreground whitespace-pre-line line-clamp-3 leading-relaxed">{it.content}</div>
                  {it.media && it.media.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {it.media.slice(0, 4).map((m: any) => (
                        m.kind === "image"
                          ? <img key={m.id} src={m.mediaUrl} alt="" className="w-14 h-14 object-cover rounded border" />
                          : <div key={m.id} className="w-14 h-14 bg-black/70 rounded border flex items-center justify-center text-white text-[10px]">视频</div>
                      ))}
                      {it.media.length > 4 && <div className="w-14 h-14 bg-muted rounded border flex items-center justify-center text-xs text-muted-foreground">+{it.media.length - 4}</div>}
                    </div>
                  )}
                  {it.adminReply && (
                    <div className="mt-3 bg-[#F5F9FF] border border-[#D4E6FF] rounded-xl p-3">
                      <div className="text-[11px] font-bold text-[#1F4FA8] mb-1">官方回复{it.handledAt ? ` · ${new Date(it.handledAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}</div>
                      <div className="text-xs text-foreground whitespace-pre-line leading-relaxed">{it.adminReply}</div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
