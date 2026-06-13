import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Power } from "lucide-react";
import { ConfirmButton } from "@/components/ConfirmButton";

interface Word { id: number; word: string; category: string; severity: string; enabled: boolean; createdAt: string; }

export default function AdminProfanity() {
  const qc = useQueryClient();
  const [w, setW] = useState(""); const [cat, setCat] = useState("引流"); const [sev, setSev] = useState("medium");

  const { data: words = [] } = useQuery<Word[]>({
    queryKey: ["/api/admin/profanity"],
    queryFn: async () => (await fetch("/api/admin/profanity", { credentials: "include" })).json(),
  });

  const add = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/profanity", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: w, category: cat, severity: sev }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "添加失败");
    },
    onSuccess: () => { setW(""); qc.invalidateQueries({ queryKey: ["/api/admin/profanity"] }); },
  });
  const del = useMutation({
    mutationFn: async (id: number) => { await fetch(`/api/admin/profanity/${id}`, { method: "DELETE", credentials: "include" }); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/admin/profanity"] }),
  });
  const toggle = useMutation({
    mutationFn: async (id: number) => { await fetch(`/api/admin/profanity/${id}/toggle`, { method: "POST", credentials: "include" }); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/admin/profanity"] }),
  });

  const sevColor = (s: string) => s === "high" ? "bg-red-100 text-red-700" : s === "medium" ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-700";
  const sevLabel = (s: string) => s === "high" ? "高" : s === "medium" ? "中" : "低";

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold">违禁词管理</h2>
        <p className="text-sm text-muted-foreground mt-1">用于前台发帖、私信、评论时的风险词检测</p>
      </div>

      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-2">
            <input value={w} onChange={e => setW(e.target.value)} placeholder="输入违禁词，例如：微信"
              className="flex-1 px-3 py-2 border rounded-lg text-sm" />
            <select value={cat} onChange={e => setCat(e.target.value)} className="px-3 py-2 border rounded-lg text-sm">
              <option value="引流">引流</option><option value="辱骂">辱骂</option><option value="政治">政治</option><option value="其他">其他</option>
            </select>
            <select value={sev} onChange={e => setSev(e.target.value)} className="px-3 py-2 border rounded-lg text-sm">
              <option value="high">高严重</option><option value="medium">中严重</option><option value="low">低严重</option>
            </select>
            <Button onClick={() => add.mutate()} disabled={!w} className="text-white gap-1" style={{ background: "#1677FF" }}>
              <Plus className="h-4 w-4" />添加
            </Button>
          </div>
          {add.error && <div className="text-xs text-red-600 mt-2">{(add.error as Error).message}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="text-left p-3">关键词</th><th className="text-left p-3">分类</th>
                <th className="text-left p-3">严重度</th><th className="text-left p-3">状态</th><th className="text-right p-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {words.map(row => (
                <tr key={row.id} className="border-t">
                  <td className="p-3 font-mono">{row.word}</td>
                  <td className="p-3"><Badge variant="outline" className="text-[10px]">{row.category}</Badge></td>
                  <td className="p-3"><Badge className={`text-[10px] ${sevColor(row.severity)} border-0`}>{sevLabel(row.severity)}</Badge></td>
                  <td className="p-3">{row.enabled ? <span className="text-green-600 text-xs">● 启用</span> : <span className="text-gray-400 text-xs">○ 禁用</span>}</td>
                  <td className="p-3 text-right">
                    <Button size="sm" variant="ghost" className="text-xs gap-1" onClick={() => toggle.mutate(row.id)}><Power className="h-3.5 w-3.5" />切换</Button>
                    <ConfirmButton
                      size="sm" variant="ghost" className="text-xs gap-1 text-red-600"
                      confirmTitle={`删除关键词「${row.word}」？`}
                      confirmDescription="删除后该词将不再参与发帖、私信、评论的风险检测。"
                      confirmActionText="确认删除" destructive
                      onConfirm={() => del.mutate(row.id)}
                    ><Trash2 className="h-3.5 w-3.5" />删除</ConfirmButton>
                  </td>
                </tr>
              ))}
              {words.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground text-sm">暂无违禁词</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
