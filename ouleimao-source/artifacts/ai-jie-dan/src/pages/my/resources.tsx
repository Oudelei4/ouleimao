import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileHeader } from "@/components/MobileHeader";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, FileText } from "lucide-react";

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  pending: { label: "待审核", cls: "bg-[#FFF9D6] text-[#7A5A00]" },
  approved: { label: "已通过", cls: "bg-green-50 text-[#52C41A]" },
  hidden: { label: "已隐藏", cls: "bg-muted text-muted-foreground" },
};

export default function MyResources() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  useEffect(() => { if (!loading && !user) navigate("/login?next=/my/resources"); }, [user, loading, navigate]);

  const { data = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/resources/mine/all"],
    queryFn: async () => {
      const r = await fetch("/api/resources/mine/all", { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user,
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/resources/${id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error("删除失败");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/resources/mine/all"] });
      toast({ title: "已删除" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <>
      <MobileHeader title="我的资料" back="/my" />
      <div className="container mx-auto px-4 py-5 max-w-2xl pb-24 md:pb-10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-bold">我发布的资料</h1>
            <p className="text-xs text-muted-foreground">共 {data.length} 条</p>
          </div>
          <Link href="/resources/post">
            <Button className="text-white border-none" style={{ background: "#1677FF" }}>
              <Plus className="h-4 w-4 mr-1" />新发布
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-3">{[1,2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        ) : data.length === 0 ? (
          <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
            <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
            还没发布过资料
            <div className="mt-4">
              <Link href="/resources/post"><Button variant="outline">发布第一份资料</Button></Link>
            </div>
          </CardContent></Card>
        ) : (
          <div className="space-y-3">
            {data.map(r => {
              const st = STATUS_LABEL[r.status] ?? STATUS_LABEL.pending;
              return (
                <Card key={r.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                      <Badge className={`text-[10px] px-1.5 h-4 ${st.cls}`}>{st.label}</Badge>
                      <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#F0F0F0", color: "#555" }}>{r.resourceType}</Badge>
                      {r.isOfficialExample && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#E6F4FF", color: "#1677FF" }}>官方示例</Badge>}
                      {r.isOneYuan && <Badge className="text-[10px] px-1.5 h-4" style={{ background: "#FF7A00", color: "#fff" }}>¥1</Badge>}
                    </div>
                    <Link href={`/resources/${r.id}`}>
                      <div className="font-bold text-sm mb-1 hover:text-primary cursor-pointer">{r.title}</div>
                    </Link>
                    <div className="text-xs text-muted-foreground line-clamp-2 mb-2">{r.summary}</div>
                    {r.auditNote && (
                      <div className="text-[11px] bg-muted p-2 rounded mb-2">审核备注：{r.auditNote}</div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{new Date(r.createdAt).toLocaleString("zh-CN")}</span>
                      <button
                        onClick={() => { if (confirm("确认删除该资料？")) del.mutate(r.id); }}
                        className="ml-auto text-destructive hover:underline inline-flex items-center gap-1">
                        <Trash2 className="h-3 w-3" />删除
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
