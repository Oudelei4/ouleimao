import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle } from "lucide-react";

interface RiskLog {
  id: number; conversationId: number | null; senderId: number; receiverId: number | null;
  content: string; riskLevel: string; matchedWords: string[]; status: string; createdAt: string;
}

export default function AdminRisk() {
  const { data: logs = [], isLoading } = useQuery<RiskLog[]>({
    queryKey: ["/api/admin/risk-logs"],
    queryFn: async () => { const r = await fetch("/api/admin/risk-logs", { credentials: "include" }); return r.json(); },
  });

  const high = logs.filter(l => l.riskLevel === "high").length;
  const medium = logs.filter(l => l.riskLevel === "medium").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><AlertTriangle className="h-6 w-6 text-[#FF7A00]" /> 私信风控记录</h1>
        <p className="text-muted-foreground text-sm">命中违禁词或外部联系方式的私信会被记录在这里</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="p-5"><div className="text-3xl font-bold text-[#FF4D4F]">{high}</div><div className="text-sm text-muted-foreground mt-1">高风险（已拦截）</div></Card>
        <Card className="p-5"><div className="text-3xl font-bold text-[#FF7A00]">{medium}</div><div className="text-sm text-muted-foreground mt-1">中风险（已警告）</div></Card>
        <Card className="p-5"><div className="text-3xl font-bold">{logs.length}</div><div className="text-sm text-muted-foreground mt-1">全部记录</div></Card>
      </div>

      <Card className="divide-y">
        {isLoading ? (
          <div className="p-5 space-y-3">{Array.from({length:5}).map((_,i)=><Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm">暂无风险记录</div>
        ) : logs.map(l => (
          <div key={l.id} className="p-4 flex items-start gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5 text-xs text-muted-foreground">
                <Badge className={l.riskLevel === "high" ? "badge-danger text-xs" : "badge-warning text-xs"}>
                  {l.riskLevel === "high" ? "高风险（已拦截）" : "中风险（已警告）"}
                </Badge>
                <span>会话 #{l.conversationId ?? "-"}</span>
                <span>发送方 #{l.senderId}{l.receiverId ? ` → 接收方 #${l.receiverId}` : ""}</span>
                <span>{new Date(l.createdAt).toLocaleString("zh-CN")}</span>
              </div>
              <div className="text-sm bg-orange-50 rounded-lg px-3 py-2 mb-2 break-words">
                {l.content.length > 200 ? l.content.slice(0, 200) + "…" : l.content}
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="text-muted-foreground">命中：</span>
                {l.matchedWords.map((w, i) => <span key={i} className="px-1.5 py-0.5 rounded bg-red-50 text-[#FF4D4F]">{w}</span>)}
              </div>
            </div>
            <Badge variant="outline" className="text-xs">{l.status}</Badge>
          </div>
        ))}
      </Card>
    </div>
  );
}
