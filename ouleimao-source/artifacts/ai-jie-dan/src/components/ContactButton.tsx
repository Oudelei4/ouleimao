import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { MessageSquare } from "lucide-react";

interface Props {
  targetUserId: number | null | undefined;
  ownerNickname?: string;
  isOfficialExample?: boolean;
  variant?: "default" | "outline";
  size?: "sm" | "default" | "lg";
  className?: string;
  label?: string;
  fullWidth?: boolean;
  sourceType?: "task" | "service" | "resource" | "card" | "order";
  sourceId?: number;
}

export function ContactButton({
  targetUserId, ownerNickname, isOfficialExample,
  variant = "default", size = "default", className = "",
  label = "联系TA", fullWidth = false,
  sourceType, sourceId,
}: Props) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const isSelf = !!user && !!targetUserId && user.id === targetUserId;
  const disabled = !targetUserId || isSelf || isOfficialExample === true;

  const onClick = async () => {
    if (loading) return;
    if (!user) { navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`); return; }
    if (isOfficialExample) { toast({ title: "官方教学示例暂不支持私信" }); return; }
    if (!targetUserId) { toast({ title: "无法定位对方账号" }); return; }
    if (isSelf) { toast({ title: "这是你自己发布的内容" }); return; }
    setLoading(true);
    try {
      const r = await fetch("/api/conversations/start", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, sourceType, sourceId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "创建会话失败");
      navigate(`/messages/${j.id}`);
    } catch (e: any) {
      toast({ title: "私信失败", description: e.message || "请稍后再试", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (isSelf) {
    return (
      <Button variant="outline" size={size} className={`${fullWidth ? "w-full" : ""} ${className}`} disabled>
        <MessageSquare className="h-4 w-4 mr-1" />这是你发布的内容
      </Button>
    );
  }
  if (isOfficialExample) {
    return (
      <Button variant="outline" size={size} className={`${fullWidth ? "w-full" : ""} ${className}`} disabled>
        <MessageSquare className="h-4 w-4 mr-1" />官方教学示例暂不支持私信
      </Button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={`${fullWidth ? "w-full" : ""} gap-1 ${className}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      <MessageSquare className="h-4 w-4" />
      {loading ? "正在创建会话..." : label}
    </Button>
  );
}
