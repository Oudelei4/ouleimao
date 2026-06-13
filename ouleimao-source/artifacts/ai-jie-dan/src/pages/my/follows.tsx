import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/UserAvatar";
import { MobileHeader } from "@/components/MobileHeader";
import { HandleSearchBox } from "@/components/HandleSearchBox";
import { useToast } from "@/hooks/use-toast";
import { ChevronRight, UserMinus, MessageSquare, Loader2 } from "lucide-react";

type FollowUser = {
  id: number; nickname: string; avatar: string | null; handle: string;
  role: string; bio: string | null; isFollowing: boolean; followedAt?: string;
};

function roleLabel(role: string): string {
  if (role === "admin" || role === "super_admin") return "管理员";
  if (role === "creator") return "创作者";
  if (role === "official") return "官方";
  return "用户";
}

function UserRow({ u, showUnfollow }: { u: FollowUser; showUnfollow: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const unfollow = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/users/${u.id}/follow`, { method: "DELETE", credentials: "include" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "操作失败");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/my/follows"] });
      qc.invalidateQueries({ queryKey: [`/api/users/${u.id}/follow-status`] });
      toast({ title: "已取消关注" });
    },
    onError: (e: any) => toast({ title: e?.message ?? "操作失败，请重试", variant: "destructive" }),
    onSettled: () => setBusy(false),
  });

  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-b-0">
      <Link href={`/profile/${u.id}`}><UserAvatar src={u.avatar} size={44} /></Link>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link href={`/profile/${u.id}`}>
            <span className="text-sm font-medium hover:text-primary truncate">{u.nickname}</span>
          </Link>
          <Badge className="badge-default text-[10px] px-1.5 h-4">{roleLabel(u.role)}</Badge>
        </div>
        <div className="text-[11px] text-[#1677FF] font-mono mt-0.5">接单号：{u.handle}</div>
        {u.bio && <div className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{u.bio}</div>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Link href={`/messages?to=${u.id}`}>
          <Button size="sm" variant="outline" className="h-8 gap-1"><MessageSquare className="h-3.5 w-3.5" />私信</Button>
        </Link>
        <Link href={`/profile/${u.id}`}>
          <Button size="sm" variant="ghost" className="h-8 gap-0.5">主页<ChevronRight className="h-3.5 w-3.5" /></Button>
        </Link>
        {showUnfollow && (
          <Button size="sm" variant="outline" className="h-8 gap-1" disabled={busy || unfollow.isPending}
            onClick={() => { if (busy) return; setBusy(true); unfollow.mutate(); }}>
            {busy || unfollow.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserMinus className="h-3.5 w-3.5" />}
            取消关注
          </Button>
        )}
      </div>
    </div>
  );
}

export default function MyFollows() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<"following" | "followers">("following");

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/follows");
  }, [user, loading, navigate]);

  const { data: followingData, isLoading: lf } = useQuery<{ list: FollowUser[]; total: number }>({
    queryKey: ["/api/my/follows", "following"],
    queryFn: async () => {
      const r = await fetch("/api/my/follows?type=following", { credentials: "include" });
      return r.json();
    },
    enabled: !!user,
  });
  const { data: followersData, isLoading: lr } = useQuery<{ list: FollowUser[]; total: number }>({
    queryKey: ["/api/my/follows", "followers"],
    queryFn: async () => {
      const r = await fetch("/api/my/follows?type=followers", { credentials: "include" });
      return r.json();
    },
    enabled: !!user,
  });

  if (!user) return null;

  const following = followingData?.list ?? [];
  const followers = followersData?.list ?? [];

  return (
    <>
      <MobileHeader title="我的关注 / 粉丝" subtitle="管理你的关注与粉丝" />
      <div className="container mx-auto px-4 py-5 max-w-2xl pb-24 md:pb-6">
        <Card className="mb-4">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-2">按接单号找人</div>
            <HandleSearchBox />
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="w-full">
            <TabsTrigger value="following" className="flex-1">我的关注 ({following.length})</TabsTrigger>
            <TabsTrigger value="followers" className="flex-1">我的粉丝 ({followers.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="following" className="mt-3">
            <Card>
              <CardContent className="p-4">
                {lf ? (
                  <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
                ) : following.length === 0 ? (
                  <div className="text-center py-10 text-sm text-muted-foreground">
                    你还没有关注任何人
                    <div className="mt-3"><Link href="/creators"><Button size="sm" variant="outline">去发现创作者</Button></Link></div>
                  </div>
                ) : (
                  following.map(u => <UserRow key={u.id} u={u} showUnfollow />)
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="followers" className="mt-3">
            <Card>
              <CardContent className="p-4">
                {lr ? (
                  <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
                ) : followers.length === 0 ? (
                  <div className="text-center py-10 text-sm text-muted-foreground">暂时还没有粉丝</div>
                ) : (
                  followers.map(u => <UserRow key={u.id} u={u} showUnfollow={false} />)
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
