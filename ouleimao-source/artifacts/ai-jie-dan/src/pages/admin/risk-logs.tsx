import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Filter, ExternalLink, Search } from "lucide-react";

export default function AdminRiskLogs() {
  const [riskLevel, setRiskLevel] = useState<string>("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ riskLevel: "", q: "" });

  const params = new URLSearchParams();
  if (filters.riskLevel) params.set("riskLevel", filters.riskLevel);
  if (filters.q) params.set("q", filters.q);
  params.set("page", String(page));

  const { data, isLoading } = useQuery<any>({
    queryKey: [`/api/admin/risk-logs-v2?${params.toString()}`],
    queryFn: async () => {
      const r = await fetch(`/api/admin/risk-logs-v2?${params.toString()}`, { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const apply = () => { setFilters({ riskLevel, q }); setPage(1); };
  const setLevel = (v: string) => { setRiskLevel(v); setFilters(f => ({ ...f, riskLevel: v })); setPage(1); };

  const logs = data?.logs ?? [];
  const summary = data?.summary ?? { high: 0, medium: 0, low: 0 };
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 50;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><AlertTriangle className="h-6 w-6 text-[#FF7A00]" />风控记录</h1>
          <p className="text-muted-foreground text-sm">私信命中违禁词或外部联系方式时自动记录，可一键跳违禁词管理</p>
        </div>
        <Link href="~/admin/profanity"><Button variant="outline" size="sm"><Filter className="h-3.5 w-3.5 mr-1" />违禁词管理</Button></Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="cursor-pointer" onClick={() => setLevel(riskLevel === "high" ? "" : "high")}>
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-[#FF4D4F]">{summary.high}</div>
            <div className="text-xs text-muted-foreground mt-1">高风险（已拦截）{filters.riskLevel === "high" && " · 已选"}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer" onClick={() => setLevel(riskLevel === "medium" ? "" : "medium")}>
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-[#FF7A00]">{summary.medium}</div>
            <div className="text-xs text-muted-foreground mt-1">中风险（已警告）{filters.riskLevel === "medium" && " · 已选"}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer" onClick={() => setLevel(riskLevel === "low" ? "" : "low")}>
          <CardContent className="p-4">
            <div className="text-3xl font-bold">{summary.low}</div>
            <div className="text-xs text-muted-foreground mt-1">低风险 / 提示{filters.riskLevel === "low" && " · 已选"}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[200px]"><label className="text-xs text-muted-foreground">关键词搜索（命中内容）</label><Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜内容片段" /></div>
            <Button onClick={apply}><Search className="h-3.5 w-3.5 mr-1" />筛选</Button>
            <Button variant="outline" onClick={() => { setQ(""); setRiskLevel(""); setFilters({ riskLevel: "", q: "" }); setPage(1); }}>重置</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="divide-y">
        {isLoading ? (
          <div className="p-5 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm">暂无符合条件的风控记录</div>
        ) : logs.map((l: any) => (
          <div key={l.id} className="p-4">
            <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground flex-wrap">
              <Badge className={l.riskLevel === "high" ? "badge-danger text-xs" : l.riskLevel === "medium" ? "badge-warning text-xs" : "badge-default text-xs"}>
                {l.riskLevel === "high" ? "高风险" : l.riskLevel === "medium" ? "中风险" : "低/提示"}
              </Badge>
              <Badge className="badge-info text-xs">私信</Badge>
              {l.conversationId && (
                <Link href={`~/messages/${l.conversationId}`} className="text-primary hover:underline inline-flex items-center gap-0.5 text-xs">
                  会话 #{l.conversationId} <ExternalLink className="h-3 w-3" />
                </Link>
              )}
              <span>
                <Link href={`~/profile/${l.senderId}`} className="text-primary hover:underline">{l.senderNickname} #{l.senderId}</Link>
                {l.receiverId && <> → <Link href={`~/profile/${l.receiverId}`} className="text-primary hover:underline">{l.receiverNickname} #{l.receiverId}</Link></>}
              </span>
              <span className="ml-auto">{new Date(l.createdAt).toLocaleString("zh-CN")}</span>
            </div>
            <div className="text-sm bg-orange-50 rounded-lg px-3 py-2 mb-2 break-words">
              {l.content.length > 200 ? l.content.slice(0, 200) + "…" : l.content}
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs items-center">
              <span className="text-muted-foreground">命中：</span>
              {l.matchedWords.length === 0 ? <span className="text-muted-foreground">（无）</span> : l.matchedWords.map((w: string, i: number) => (
                <span key={i} className="px-1.5 py-0.5 rounded bg-red-50 text-[#FF4D4F]">{w}</span>
              ))}
              <Link href="~/admin/profanity" className="ml-auto text-[11px] text-primary hover:underline">→ 加入/管理违禁词</Link>
            </div>
          </div>
        ))}
        <div className="p-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>共 {total} 条 · 第 {page}/{totalPages} 页</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
