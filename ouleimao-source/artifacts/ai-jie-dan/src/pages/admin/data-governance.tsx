import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, EyeOff, RotateCcw, Trash2, Shield } from "lucide-react";

function StatBlock({ title, data }: { title: string; data: Record<string, any> }) {
  return (
    <Card>
      <CardContent className="p-3">
        <p className="text-xs font-semibold mb-2">{title}</p>
        <div className="grid grid-cols-2 gap-1 text-xs">
          {Object.entries(data ?? {}).map(([k, v]) => (
            <div key={k} className="flex justify-between">
              <span className="text-muted-foreground">{k}</span>
              <span className="font-bold">{String(v)}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDataGovernance() {
  const qc = useQueryClient();
  const [confirmText, setConfirmText] = useState("");
  const [showDanger, setShowDanger] = useState(false);
  const [lastResult, setLastResult] = useState<string>("");

  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/data-governance/stats"],
    queryFn: async () => {
      const r = await fetch("/api/admin/data-governance/stats", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
  });

  const action = (op: "hide" | "restore" | "delete", body?: any) => useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/admin/data-governance/${op === "hide" ? "hide-mock" : op === "restore" ? "restore-mock" : "delete-mock"}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "失败");
      return j;
    },
    onSuccess: (j) => {
      setLastResult(JSON.stringify(j));
      qc.invalidateQueries({ queryKey: ["/api/admin/data-governance/stats"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/founder-summary"] });
    },
    onError: (e: any) => { setLastResult("错误：" + e.message); },
  });

  const hideMutation = action("hide");
  const restoreMutation = action("restore");
  const deleteMutation = action("delete", { confirm: confirmText });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-1 flex items-center gap-2"><Shield className="h-5 w-5 text-primary" />数据治理 / 上线清理</h1>
        <p className="text-sm text-muted-foreground">
          统计真实/官方示例/[内测演示]/已隐藏 数据；提供一键隐藏、恢复、彻底删除（仅 [内测演示] 前缀，不动官方示例和真实用户）。
        </p>
        <p className="text-xs text-[#FF7A00] mt-1">
          ⚠️ 操作范围：本页一键隐藏 / 恢复 / 删除当前仅作用于 <strong>tasks</strong> 与 <strong>submissions</strong> 两张主表。circle_posts / works_showcase / services / resources 中如有少量演示数据，请到对应后台页面手动隐藏。
        </p>
      </div>

      <Card className="border-[#FFD21E] bg-[#FFFBE6]">
        <CardContent className="p-4 space-y-2 text-xs">
          <p><strong>识别口径：</strong></p>
          <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
            <li>官方示例 = <code>is_official_example = true</code> / <code>is_official = true</code> — <strong>不会被隐藏或删除</strong></li>
            <li>[内测演示] = 标题以 <code>[内测演示]</code> 开头 — 一键隐藏/删除作用范围</li>
            <li>真实用户内容 = 既非官方示例也非 [内测演示] — <strong>绝对不动</strong></li>
            <li>已隐藏 = <code>status = '已隐藏'</code> 或 <code>is_hidden = true</code></li>
          </ul>
        </CardContent>
      </Card>

      {/* 统计 */}
      <section>
        <h2 className="text-base font-bold mb-3">数据来源统计</h2>
        {isLoading ? <Skeleton className="h-32 w-full" /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <StatBlock title="AI需求 tasks" data={data?.tasks} />
            <StatBlock title="需求草稿 submissions" data={data?.submissions} />
            <StatBlock title="1元内容 resources" data={data?.resources} />
            <StatBlock title="服务包 services" data={data?.services} />
            <StatBlock title="圈子帖子 circle_posts" data={data?.circlePosts} />
            <StatBlock title="接单名片 provider_applications" data={data?.providerApplications} />
            <StatBlock title="作品橱窗 works_showcase" data={data?.worksShowcase} />
            <StatBlock title="方案 applications" data={data?.applications} />
            <StatBlock title="意向单 order_intents" data={data?.orderIntents} />
            <StatBlock title="正式订单 orders" data={data?.orders} />
          </div>
        )}
      </section>

      {/* 安全操作 */}
      <section className="space-y-3">
        <h2 className="text-base font-bold">安全操作（推荐）</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <EyeOff className="h-4 w-4 text-[#FF7A00]" />
                <p className="font-medium text-sm">一键隐藏 [内测演示] 数据</p>
              </div>
              <p className="text-xs text-muted-foreground">将所有 <code>[内测演示]</code> 前缀的 tasks/submissions 标记为已隐藏，不影响数据库记录。可恢复。会写入 audit_logs。</p>
              <button
                onClick={() => hideMutation.mutate()}
                disabled={hideMutation.isPending}
                className="px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-50"
                style={{ background: "#1677FF" }}
              >
                {hideMutation.isPending ? "处理中…" : "执行隐藏"}
              </button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#52C41A]" />
                <p className="font-medium text-sm">恢复显示</p>
              </div>
              <p className="text-xs text-muted-foreground">把之前隐藏的 [内测演示] tasks/submissions 恢复回前台展示。会写入 audit_logs。</p>
              <button
                onClick={() => restoreMutation.mutate()}
                disabled={restoreMutation.isPending}
                className="px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-50"
                style={{ background: "#52C41A" }}
              >
                {restoreMutation.isPending ? "处理中…" : "执行恢复"}
              </button>
            </CardContent>
          </Card>
        </div>

        {lastResult && <pre className="bg-muted/40 p-2 rounded text-[11px] whitespace-pre-wrap">{lastResult}</pre>}
      </section>

      {/* 危险区 */}
      <section className="space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2 text-[#FF4D4F]">
          <AlertTriangle className="h-4 w-4" />危险操作（默认折叠，二次确认）
        </h2>
        <Card className="border-[#FF4D4F]/40">
          <CardContent className="p-4 space-y-3">
            {!showDanger ? (
              <button onClick={() => setShowDanger(true)} className="text-sm text-[#FF4D4F] underline">
                展开 · 我了解风险，需要彻底删除 mock 数据
              </button>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <Trash2 className="h-4 w-4 text-[#FF4D4F]" />
                  <p className="font-medium text-sm">彻底物理删除 [内测演示] tasks / submissions</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  仅删除 <code>title LIKE '[内测演示]%'</code> 且 <code>is_official_example = false</code> 的记录。<strong>真实用户数据 + 官方示例 + 官方引导绝对不会被删除。</strong> 不可恢复。会写入 audit_logs。
                </p>
                <p className="text-xs">请输入 <code className="bg-muted px-1 rounded">DELETE MOCK DATA</code> 以确认：</p>
                <input
                  type="text"
                  value={confirmText}
                  onChange={e => setConfirmText(e.target.value)}
                  placeholder="DELETE MOCK DATA"
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => deleteMutation.mutate()}
                    disabled={confirmText !== "DELETE MOCK DATA" || deleteMutation.isPending}
                    className="px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-30"
                    style={{ background: "#FF4D4F" }}
                  >
                    {deleteMutation.isPending ? "删除中…" : "确认彻底删除"}
                  </button>
                  <button onClick={() => { setShowDanger(false); setConfirmText(""); }} className="px-4 py-2 rounded-lg border text-sm">取消</button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
