import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Users, Eye, Smartphone, Monitor, Tablet, HelpCircle } from "lucide-react";

interface AnalyticsResp {
  totalPv: number; totalUv: number;
  todayPv: number; todayUv: number;
  loggedInTodayPv: number; loggedInRatio: number;
  trend7d: { day: string; pv: number; uv: number }[];
  topPaths: { path: string; c: number }[];
  topReferrers: { referrer: string; c: number }[];
  devices: { device: string; c: number }[];
}

const DEVICE_ICON: Record<string, any> = { mobile: Smartphone, desktop: Monitor, tablet: Tablet, unknown: HelpCircle };

export default function AdminAnalytics() {
  const { data, isLoading, error } = useQuery<AnalyticsResp>({
    queryKey: ["/api/admin/analytics"],
    queryFn: async () => {
      const r = await fetch("/api/admin/analytics", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });

  if (isLoading) return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  if (error || !data) return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">数据加载失败</CardContent></Card>;

  const maxPv = Math.max(1, ...data.trend7d.map(t => t.pv));
  const totalDeviceCount = data.devices.reduce((s, d) => s + d.c, 0) || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="h-6 w-6 text-primary" />访客统计</h1>
        <p className="text-muted-foreground text-sm">数据来自 page_views 表，60 秒自动刷新</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Eye} label="今日 PV" value={data.todayPv} sub="今天页面浏览" />
        <StatCard icon={Users} label="今日 UV" value={data.todayUv} sub="今天独立访客" />
        <StatCard icon={Eye} label="累计 PV" value={data.totalPv} sub="历史总浏览" />
        <StatCard icon={Users} label="累计 UV" value={data.totalUv} sub="历史独立访客" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">最近 7 天访问趋势</CardTitle>
        </CardHeader>
        <CardContent>
          {data.trend7d.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">暂无访问数据，等待用户访问累计</p>
          ) : (
            <div className="flex items-end gap-2 h-40">
              {data.trend7d.map(t => {
                const day = new Date(t.day);
                const h = Math.round((t.pv / maxPv) * 100);
                return (
                  <div key={t.day} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <div className="text-[10px] text-muted-foreground">{t.pv}</div>
                    <div className="w-full bg-primary rounded-t" style={{ height: `${Math.max(2, h)}%` }} title={`PV ${t.pv} / UV ${t.uv}`}></div>
                    <div className="text-[10px] text-muted-foreground">{day.getMonth() + 1}/{day.getDate()}</div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-3">登录用户访问占比：<strong>{data.loggedInRatio}%</strong>（{data.loggedInTodayPv} / {data.todayPv}）</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">热门页面 Top 10（最近 7 天）</CardTitle></CardHeader>
          <CardContent>
            {data.topPaths.length === 0 ? (
              <p className="text-xs text-muted-foreground">暂无</p>
            ) : data.topPaths.map(p => (
              <div key={p.path} className="flex justify-between text-xs py-1.5 border-b last:border-b-0">
                <span className="truncate max-w-[70%] text-muted-foreground" title={p.path}>{p.path}</span>
                <span className="font-mono font-semibold">{p.c}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">来源 referrer Top 10（最近 7 天）</CardTitle></CardHeader>
          <CardContent>
            {data.topReferrers.length === 0 ? (
              <p className="text-xs text-muted-foreground">暂无外部来源（直接访问 / 站内跳转）</p>
            ) : data.topReferrers.map((r, i) => (
              <div key={i} className="flex justify-between text-xs py-1.5 border-b last:border-b-0">
                <span className="truncate max-w-[70%] text-muted-foreground" title={r.referrer}>{r.referrer}</span>
                <span className="font-mono font-semibold">{r.c}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">设备类型（最近 7 天）</CardTitle></CardHeader>
        <CardContent>
          {data.devices.length === 0 ? (
            <p className="text-xs text-muted-foreground">暂无</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {data.devices.map(d => {
                const Icon = DEVICE_ICON[d.device] ?? HelpCircle;
                const pct = Math.round((d.c / totalDeviceCount) * 100);
                return (
                  <div key={d.device} className="p-3 rounded-lg border">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-4 w-4" />{d.device}</div>
                    <div className="text-lg font-bold mt-1">{d.c}</div>
                    <div className="text-[11px] text-muted-foreground">{pct}%</div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub }: { icon: any; label: string; value: number; sub?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center"><Icon className="h-4 w-4 text-primary" /></div>
        </div>
      </CardContent>
    </Card>
  );
}
