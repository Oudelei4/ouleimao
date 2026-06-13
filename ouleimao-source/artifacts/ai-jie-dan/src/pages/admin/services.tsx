import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type AdminSvc = {
  id: number; ownerId: number; ownerNickname: string;
  title: string; category: string; summary: string;
  priceMin: number | null; priceMax: number | null; period: string;
  deliverables: string; needBuyerProvide: string; revisionCount: number; supportPhased: boolean;
  skills: string[]; workLinks: string[]; publishTpl: string | null;
  status: string; isOfficialExample: boolean; isHomeRecommended: boolean; auditNote: string | null;
  createdAt: string;
};

const TABS: { v: string; l: string }[] = [
  { v: "pending", l: "待审核" },
  { v: "approved", l: "已通过" },
  { v: "hidden", l: "已隐藏" },
  { v: "all", l: "全部" },
];

export default function AdminServices() {
  const [tab, setTab] = useState<string>("pending");
  const [noteMap, setNoteMap] = useState<Record<number, string>>({});
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data = [], isLoading } = useQuery<AdminSvc[]>({
    queryKey: ["/api/admin/services", tab],
    queryFn: async () => {
      const url = tab === "all" ? "/api/admin/services" : `/api/admin/services?status=${tab}`;
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: any }) => {
      const r = await fetch(`/api/admin/services/${id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error("操作失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已操作" });
      qc.invalidateQueries({ queryKey: ["/api/admin/services"] });
    },
    onError: (e: any) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold mb-1">服务包审核</h1>
        <p className="text-xs text-muted-foreground">审核创作者提交的服务包：通过 / 隐藏 / 标记官方示例 / 首页推荐 / 备注</p>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {TABS.map(t => (
          <button key={t.v} onClick={() => setTab(t.v)}
            className={`px-3 py-1.5 rounded-full text-xs border transition-all ${tab === t.v ? "bg-[#1F1F1F] text-white border-[#1F1F1F]" : "bg-white border"}`}>
            {t.l}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-sm text-muted-foreground">加载中...</div>
      ) : data.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">暂无数据</div>
      ) : (
        <div className="space-y-3">
          {data.map(s => (
            <div key={s.id} className="bg-white rounded-xl border p-4">
              <div className="flex items-start justify-between gap-2 flex-wrap mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm">{s.title}</span>
                  <Badge className={
                    s.status === "approved" ? "badge-success text-[10px]" :
                    s.status === "hidden" ? "badge-default text-[10px]" : "badge-warning text-[10px]"
                  }>{s.status}</Badge>
                  {s.isOfficialExample && <Badge className="text-[10px] text-white border-none" style={{ background: "#1677FF" }}>官方示例</Badge>}
                  {s.isHomeRecommended && <Badge className="text-[10px]" style={{ background: "#FFD21E", color: "#1F1F1F" }}>首页推荐</Badge>}
                </div>
                <span className="text-[11px] text-muted-foreground">by {s.ownerNickname} · #{s.id}</span>
              </div>
              <div className="text-xs text-muted-foreground mb-2">{s.summary}</div>
              <div className="grid md:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground mb-2">
                <div>分类：{s.category}</div>
                <div>周期：{s.period || "—"}</div>
                <div className="text-[#FF7A00]">报价：沟通后报价（V7.4 起前台不再展示价格）</div>
                <div>修改次数：{s.revisionCount} {s.supportPhased && "· 支持分阶段"}</div>
                <div className="md:col-span-2">交付物：{s.deliverables}</div>
                {s.needBuyerProvide && <div className="md:col-span-2">需买家提供：{s.needBuyerProvide}</div>}
                {s.skills?.length > 0 && <div className="md:col-span-2">技能：{s.skills.join(" / ")}</div>}
                {s.workLinks?.length > 0 && (
                  <div className="md:col-span-2">作品：{s.workLinks.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noreferrer" className="text-[#1677FF] hover:underline mr-2 break-all">{u}</a>
                  ))}</div>
                )}
                {s.auditNote && <div className="md:col-span-2 text-amber-700">审核备注：{s.auditNote}</div>}
              </div>

              <div className="flex flex-col md:flex-row gap-2 pt-2 border-t">
                <Input placeholder="审核备注（可选）" className="md:flex-1 h-8 text-xs"
                  value={noteMap[s.id] ?? s.auditNote ?? ""}
                  onChange={e => setNoteMap(m => ({ ...m, [s.id]: e.target.value }))} />
                <div className="flex flex-wrap gap-1.5">
                  {s.status !== "approved" && (
                    <Button size="sm" className="h-8 text-white border-none" style={{ background: "#52C41A" }}
                      onClick={() => update.mutate({ id: s.id, body: { action: "approve", auditNote: noteMap[s.id] ?? s.auditNote ?? null } })}>
                      通过
                    </Button>
                  )}
                  {s.status !== "hidden" && (
                    <Button size="sm" variant="outline" className="h-8"
                      onClick={() => update.mutate({ id: s.id, body: { action: "hide", auditNote: noteMap[s.id] ?? s.auditNote ?? null } })}>
                      隐藏
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-8"
                    onClick={() => update.mutate({ id: s.id, body: { isOfficialExample: !s.isOfficialExample } })}>
                    {s.isOfficialExample ? "取消官方示例" : "标官方示例"}
                  </Button>
                  <Button size="sm" variant="outline" className="h-8"
                    onClick={() => update.mutate({ id: s.id, body: { isHomeRecommended: !s.isHomeRecommended } })}>
                    {s.isHomeRecommended ? "取消首页推荐" : "首页推荐"}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
