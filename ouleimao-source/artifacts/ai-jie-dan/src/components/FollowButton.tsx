import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, UserCheck, Loader2 } from "lucide-react";

type Props = {
  targetUserId: number | null | undefined;
  /** 官方教学示例 / 系统占位用户 — 不显示按钮 */
  isOfficial?: boolean;
  size?: "default" | "sm" | "lg";
  variant?: "default" | "outline";
  className?: string;
};

type FollowStatus = {
  targetId: number;
  isFollowing: boolean;
  isSelf: boolean;
  followerCount: number;
  followingCount: number;
};

export function FollowButton({ targetUserId, isOfficial, size = "sm", variant = "default", className }: Props) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [pending, setPending] = useState(false);

  const enabled = !!targetUserId && !isOfficial;

  const { data, isLoading } = useQuery<FollowStatus>({
    queryKey: [`/api/users/${targetUserId}/follow-status`],
    queryFn: async () => {
      const r = await fetch(`/api/users/${targetUserId}/follow-status`, { credentials: "include" });
      return r.json();
    },
    enabled,
  });

  const mut = useMutation({
    mutationFn: async (action: "follow" | "unfollow") => {
      const r = await fetch(`/api/users/${targetUserId}/follow`, {
        method: action === "follow" ? "POST" : "DELETE",
        credentials: "include",
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "操作失败");
      return { action, ...j };
    },
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: [`/api/users/${targetUserId}/follow-status`] });
      qc.invalidateQueries({ queryKey: ["/api/my/follows"] });
      toast({ title: res.action === "follow" ? "已关注" : "已取消关注" });
    },
    onError: (e: any) => {
      toast({ title: e?.message ?? "操作失败，请重试", variant: "destructive" });
    },
    onSettled: () => setPending(false),
  });

  if (!enabled) return null;
  if (data?.isSelf) return null;

  const click = () => {
    if (pending || mut.isPending) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setPending(true);
    mut.mutate(data?.isFollowing ? "unfollow" : "follow");
  };

  const following = !!data?.isFollowing;
  const busy = isLoading || pending || mut.isPending;

  return (
    <Button
      type="button"
      size={size}
      variant={following ? "outline" : variant}
      onClick={click}
      disabled={busy}
      className={`gap-1 ${following ? "" : "bg-[#1677FF] hover:bg-[#0E5DD8] text-white border-none"} ${className ?? ""}`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : following ? (
        <UserCheck className="h-3.5 w-3.5" />
      ) : (
        <UserPlus className="h-3.5 w-3.5" />
      )}
      {following ? "已关注" : "关注"}
    </Button>
  );
}
