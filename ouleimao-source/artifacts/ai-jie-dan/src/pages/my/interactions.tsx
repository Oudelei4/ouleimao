import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth";
import { Heart, Bookmark, MessageCircle } from "lucide-react";

type Tab = "liked" | "favorited" | "commented";

export default function MyInteractions() {
  const [tab, setTab] = useState<Tab>("liked");
  const { user, loading } = useAuth();

  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/my/interactions"],
    queryFn: async () => {
      const r = await fetch("/api/my/interactions", { credentials: "include" });
      if (!r.ok) throw new Error("加载失败");
      return r.json();
    },
    enabled: !!user,
  });

  if (loading) return <div className="max-w-2xl mx-auto p-4"><Skeleton className="h-32 w-full" /></div>;
  if (!user) return (
    <div className="max-w-2xl mx-auto p-6 text-center space-y-2">
      <p className="text-sm text-muted-foreground">请先登录后查看你的互动记录</p>
      <Link href="/login?next=/my/interactions" className="inline-block px-4 py-2 rounded-lg text-white text-sm" style={{ background: "#1677FF" }}>去登录</Link>
    </div>
  );

  const items: any[] = data?.[tab] ?? [];
  const tabs: { key: Tab; label: string; icon: any; color: string }[] = [
    { key: "liked", label: "我点赞的", icon: Heart, color: "#FF4D4F" },
    { key: "favorited", label: "我收藏的", icon: Bookmark, color: "#FF7A00" },
    { key: "commented", label: "我评论过的", icon: MessageCircle, color: "#1677FF" },
  ];

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div>
        <h1 className="text-xl font-bold mb-1">我的互动</h1>
        <p className="text-xs text-muted-foreground">点赞 / 收藏 / 评论过的 AI 圈子帖子</p>
      </div>

      <div className="flex gap-2 border-b">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition ${
              tab === t.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="h-4 w-4" style={tab === t.key ? { color: t.color } : {}} />
            {t.label}
            <span className="text-[11px] opacity-70">({data?.[t.key]?.length ?? 0})</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : items.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">暂无{tabs.find(t => t.key === tab)?.label.replace("我", "")}记录，去 <Link href="/circle" className="text-primary hover:underline">AI 圈子</Link> 逛逛</CardContent></Card>
      ) : items.map((it: any, i: number) => (
        <Link key={`${it.postId}-${i}`} href={`/circle/${it.postId}`}>
          <Card className="hover:shadow-md transition cursor-pointer">
            <CardContent className="p-3 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {it.post.isOfficial && <Badge className="badge-info text-[10px]">官方</Badge>}
                {it.post.isHidden && <Badge className="badge-default text-[10px]">已隐藏</Badge>}
                <span className="text-[11px] text-muted-foreground">#{it.post.channel}</span>
              </div>
              <p className="text-sm font-medium truncate">{it.post.title}</p>
              {tab === "commented" && it.content && (
                <p className="text-xs text-muted-foreground bg-muted/40 px-2 py-1 rounded mt-1 line-clamp-2">我说：{it.content}</p>
              )}
              <p className="text-[11px] text-muted-foreground">{new Date(it.at).toLocaleString("zh-CN")}</p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
