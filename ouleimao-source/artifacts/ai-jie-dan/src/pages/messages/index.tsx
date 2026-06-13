import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, Shield, Grid3X3, Users } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth } from "@/lib/auth";
import { MobileHeader } from "@/components/MobileHeader";

function ConvSkeleton() {
  return (
    <div className="flex items-center gap-3 p-4 border-b">
      <Skeleton className="w-12 h-12 rounded-full shrink-0" />
      <div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-full" /></div>
    </div>
  );
}

export default function Messages() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/messages");
  }, [loading, user, navigate]);

  const { data: convs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/conversations"],
    queryFn: async () => {
      const r = await fetch("/api/conversations");
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  if (!user) return null;

  return (
    <>
      <MobileHeader title="私信" />
      <div className="container mx-auto px-4 py-6 max-w-2xl pb-24 md:pb-6">
      <div className="hidden md:flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">消息</h1>
        <span className="text-sm text-muted-foreground">{convs.filter((c: any) => c.unreadCount > 0).length} 条未读</span>
      </div>

      <Card>
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <ConvSkeleton key={i} />)
        ) : convs.length === 0 ? (
          <CardContent className="py-16 text-center text-muted-foreground">
            <MessageSquare className="mx-auto h-12 w-12 mb-4 opacity-30" />
            <p className="font-medium mb-2 text-foreground">还没有私信</p>
            <p className="text-sm leading-relaxed mb-5 max-w-xs mx-auto">
              你可以去需求大厅找需求，<br />或进入创作者主页私信聊聊。
            </p>
            <div className="flex justify-center gap-2">
              <Link href="/tasks">
                <Button variant="outline" size="sm" className="gap-1.5"><Grid3X3 className="h-4 w-4" />去需求大厅</Button>
              </Link>
              <Link href="/creators">
                <Button variant="outline" size="sm" className="gap-1.5"><Users className="h-4 w-4" />看创作者</Button>
              </Link>
            </div>
          </CardContent>
        ) : (
          <div>
            {convs.map((conv: any) => (
              <Link key={conv.id} href={`/messages/${conv.id}`}>
                <div className={`flex items-center gap-3 p-4 border-b hover:bg-muted/50 transition-colors cursor-pointer ${conv.unreadCount > 0 ? 'bg-blue-50/30' : ''}`}>
                  <div className="relative shrink-0">
                    <UserAvatar src={conv.otherUserAvatar} size={48} />
                    {conv.otherUserHasDeposit && (
                      <Shield className="h-4 w-4 text-[#52C41A] absolute -bottom-0.5 -right-0.5 bg-white rounded-full" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-sm">{conv.otherUserNickname}</span>
                        {conv.conversationStatus === "报价中" && <Badge className="badge-warning text-[10px] h-4 px-1">报价中</Badge>}
                        {conv.conversationStatus === "待验收" && <Badge className="badge-info text-[10px] h-4 px-1">待验收</Badge>}
                        {conv.conversationStatus === "仲裁中" && <Badge className="badge-danger text-[10px] h-4 px-1">仲裁中</Badge>}
                        {conv.isEscrowed && <Badge className="badge-success text-[10px] h-4 px-1">已托管</Badge>}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {new Date(conv.lastMessageAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {conv.relatedTaskTitle && (
                      <div className="text-xs text-primary mb-0.5 truncate">📋 {conv.relatedTaskTitle}</div>
                    )}
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground truncate pr-4">{conv.lastMessage}</p>
                      {conv.unreadCount > 0 && (
                        <span className="bg-destructive text-white text-[10px] px-1.5 rounded-full min-w-[18px] text-center shrink-0">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
      </div>
    </>
  );
}
