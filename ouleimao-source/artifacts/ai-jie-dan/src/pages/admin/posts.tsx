import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, Trash2, AlertTriangle } from "lucide-react";
import { ConfirmButton } from "@/components/ConfirmButton";

interface AdminPost {
  id: number; userId: number; channel: string; title: string; content: string;
  isPinned: boolean; isOfficial: boolean; isHidden: boolean; isDeleted: boolean;
  riskLevel: string; createdAt: string;
}

export default function AdminPosts() {
  const qc = useQueryClient();
  const { data: posts = [] } = useQuery<AdminPost[]>({
    queryKey: ["/api/admin/posts"],
    queryFn: async () => (await fetch("/api/admin/posts", { credentials: "include" })).json(),
  });

  const act = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "hide" | "unhide" | "delete" }) => {
      await fetch(`/api/admin/posts/${id}/${action}`, { method: "POST", credentials: "include" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/admin/posts"] }),
  });

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold">圈子帖子管理</h2>
        <p className="text-sm text-muted-foreground mt-1">删除、隐藏违规帖子，处理高风险内容</p>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "全部帖子", value: posts.length, color: "text-foreground" },
          { label: "高风险", value: posts.filter(p => p.riskLevel === "high").length, color: "text-red-600" },
          { label: "已隐藏/删除", value: posts.filter(p => p.isHidden || p.isDeleted).length, color: "text-orange-600" },
        ].map(s => (
          <Card key={s.label}><CardContent className="p-4">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </CardContent></Card>
        ))}
      </div>
      <div className="space-y-3">
        {posts.map(p => (
          <Card key={p.id} className={p.isDeleted ? "opacity-50" : p.isHidden ? "bg-muted/30" : p.riskLevel === "high" ? "border-red-200 bg-red-50/30" : ""}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px]">{p.channel}</Badge>
                    {p.isPinned && <Badge className="bg-orange-100 text-orange-700 border-0 text-[10px]">置顶</Badge>}
                    {p.isOfficial && <Badge className="bg-orange-500 text-white border-0 text-[10px]">官方</Badge>}
                    {p.riskLevel === "high" && <Badge className="bg-red-100 text-red-700 border-0 text-[10px] gap-0.5"><AlertTriangle className="h-3 w-3" />高风险</Badge>}
                    {p.riskLevel === "medium" && <Badge className="bg-orange-100 text-orange-700 border-0 text-[10px]">中风险</Badge>}
                    {p.isHidden && <Badge className="bg-gray-200 text-gray-700 border-0 text-[10px]">已隐藏</Badge>}
                    {p.isDeleted && <Badge className="bg-red-100 text-red-700 border-0 text-[10px]">已删除</Badge>}
                    <span className="text-xs text-muted-foreground ml-auto">用户#{p.userId} · {new Date(p.createdAt).toLocaleString("zh-CN")}</span>
                  </div>
                  <div className="font-semibold text-sm mb-1">{p.title}</div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{p.content}</p>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  {!p.isDeleted && (
                    p.isHidden
                      ? <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => act.mutate({ id: p.id, action: "unhide" })}><Eye className="h-3.5 w-3.5" />显示</Button>
                      : <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => act.mutate({ id: p.id, action: "hide" })}><EyeOff className="h-3.5 w-3.5" />隐藏</Button>
                  )}
                  {!p.isDeleted && (
                    <ConfirmButton
                      size="sm" variant="outline" className="text-xs gap-1 text-red-600 border-red-200 hover:bg-red-50"
                      confirmTitle="确认删除该帖子？"
                      confirmDescription={<>该操作将删除帖子「{p.title}」，删除后用户无法再看到，且无法恢复。</>}
                      confirmActionText="确认删除" destructive
                      onConfirm={() => act.mutate({ id: p.id, action: "delete" })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />删除
                    </ConfirmButton>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {posts.length === 0 && <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">暂无帖子</CardContent></Card>}
      </div>
    </div>
  );
}
