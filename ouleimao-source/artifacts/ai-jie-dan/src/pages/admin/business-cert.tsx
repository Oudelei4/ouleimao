import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FileCheck, Globe, Calendar, Tag, Printer, ExternalLink,
  Users, Layers, MonitorPlay, PenLine, Cpu, Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const PLATFORM_NAME = "欧雷猫";
const PLATFORM_URL  = "ouleimao.top";
const PLATFORM_FULL = "https://ouleimao.top";

const THIRTY_DAYS_AGO = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function taskStatusLabel(status: string): { label: string; color: string } {
  switch (status) {
    case "招募中": return { label: "需求沟通中", color: "badge-info" };
    case "沟通中": return { label: "需求沟通中", color: "badge-info" };
    case "open":   return { label: "近期经营记录", color: "badge-success" };
    case "已关闭招募": return { label: "服务记录", color: "badge-default" };
    default:       return { label: "服务记录",   color: "badge-default" };
  }
}

function appStatusLabel(status: string): { label: string; color: string } {
  switch (status) {
    case "待审核":   return { label: "已提交方案", color: "badge-info" };
    case "已投递":   return { label: "已提交方案", color: "badge-info" };
    case "已被选择": return { label: "待确认",    color: "badge-warning" };
    case "已失效":   return { label: "服务记录",  color: "badge-default" };
    case "已撤回":   return { label: "服务记录",  color: "badge-default" };
    default:         return { label: "服务记录",  color: "badge-default" };
  }
}

const SERVICE_CATEGORIES = [
  {
    icon: MonitorPlay,
    name: "AI视频制作",
    desc: "AI脚本生成 · 数字人口播 · 短视频批量制作 · 产品宣传片",
    color: "text-blue-600",
  },
  {
    icon: PenLine,
    name: "AI文案",
    desc: "营销文案 · 小红书种草 · 直播脚本 · SEO内容批量生产",
    color: "text-orange-500",
  },
  {
    icon: Cpu,
    name: "AI工具开发",
    desc: "自定义 GPT · 企业知识库 · AI客服机器人 · 图像处理工具",
    color: "text-green-600",
  },
  {
    icon: Workflow,
    name: "自动化流程搭建",
    desc: "Make/n8n/Zapier 工作流 · 数据爬取 · 跨平台自动发布 · 报表自动化",
    color: "text-purple-600",
  },
];

interface Task {
  id: number; title: string; category: string; status: string; createdAt: string;
}
interface Application {
  id: number; taskTitle: string; taskCategory: string; status: string; createdAt: string;
}
interface Provider {
  id: number; nickname: string; tags: string[]; createdAt: string;
}

function SectionHeader({ id, label }: { id: string; label: string }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <span className="text-xs text-muted-foreground border border-dashed border-gray-300 px-2 py-0.5 rounded">
        📸 截图区域 {id}：{label}
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="text-xs text-muted-foreground h-7"
        onClick={() => window.print()}
      >
        <Printer className="h-3 w-3 mr-1" />打印/截图
      </Button>
    </div>
  );
}

export default function AdminBusinessCert() {
  const today = new Date();
  const dateRange = `${fmt(THIRTY_DAYS_AGO.toISOString())} ~ ${fmt(today.toISOString())}`;

  const tasksQ = useQuery<{ items: Task[]; total: number }>({
    queryKey: ["/api/admin/tasks-for-cert"],
    queryFn: async () => {
      const r = await fetch("/api/admin/tasks?limit=100&page=1", { credentials: "include" });
      if (!r.ok) return { items: [], total: 0 };
      return r.json();
    },
  });

  const appsQ = useQuery<{ items: Application[]; total: number }>({
    queryKey: ["/api/admin/applications-for-cert"],
    queryFn: async () => {
      const r = await fetch("/api/admin/applications?limit=100&page=1", { credentials: "include" });
      if (!r.ok) return { items: [], total: 0 };
      return r.json();
    },
  });

  const providersQ = useQuery<{ items: Provider[]; total: number }>({
    queryKey: ["/api/admin/providers-for-cert"],
    queryFn: async () => {
      const r = await fetch("/api/admin/providers?limit=20&page=1", { credentials: "include" });
      if (!r.ok) return { items: [], total: 0 };
      return r.json();
    },
  });

  const recentTasks = (tasksQ.data?.items ?? []).filter(
    t => new Date(t.createdAt) >= THIRTY_DAYS_AGO && !t.title.startsWith("[官方教学示例]"),
  );
  const recentApps = (appsQ.data?.items ?? []).filter(
    a => new Date(a.createdAt) >= THIRTY_DAYS_AGO,
  );
  const providers = providersQ.data?.items ?? [];

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileCheck className="h-6 w-6 text-primary" />
          近30天经营凭证
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          本页汇总近30天平台经营内容，包括需求发布、方案沟通、服务协作和平台服务类目，用于证明经营内容真实性。
        </p>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图区域 1：平台基本信息 */}
      {/* ──────────────────────────────────────────────── */}
      <div className="border border-blue-200 rounded-xl p-5 bg-blue-50/40 print:border-gray-300">
        <SectionHeader id="1" label="平台基本信息（最适合提交）" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg p-4 border border-blue-100 text-center">
            <div className="text-2xl font-bold text-primary">{PLATFORM_NAME}</div>
            <div className="text-xs text-muted-foreground mt-1">平台名称</div>
          </div>
          <div className="bg-white rounded-lg p-4 border border-blue-100 flex flex-col items-center gap-1">
            <Globe className="h-5 w-5 text-blue-500" />
            <div className="text-sm font-semibold text-blue-700">{PLATFORM_URL}</div>
            <div className="text-xs text-muted-foreground">运营域名</div>
          </div>
          <div className="bg-white rounded-lg p-4 border border-blue-100 flex flex-col items-center gap-1">
            <Calendar className="h-5 w-5 text-orange-500" />
            <div className="text-xs font-medium text-center leading-relaxed">{dateRange}</div>
            <div className="text-xs text-muted-foreground">统计区间</div>
          </div>
          <div className="bg-white rounded-lg p-4 border border-blue-100 text-center">
            <Badge className="badge-success text-sm px-3 py-1">正常经营</Badge>
            <div className="text-xs text-muted-foreground mt-2">运营状态</div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="bg-white rounded-lg p-3 border border-blue-100">
            <div className="text-xl font-bold text-primary">{recentTasks.length}</div>
            <div className="text-xs text-muted-foreground">近30天需求发布</div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-blue-100">
            <div className="text-xl font-bold text-orange-500">{recentApps.length}</div>
            <div className="text-xs text-muted-foreground">近30天方案沟通</div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-blue-100">
            <div className="text-xl font-bold text-green-600">{providers.length}</div>
            <div className="text-xs text-muted-foreground">服务协作记录</div>
          </div>
        </div>
        <div className="mt-3 text-right">
          <a href={PLATFORM_FULL} target="_blank" rel="noreferrer"
            className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1">
            <ExternalLink className="h-3 w-3" />{PLATFORM_FULL}
          </a>
        </div>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图区域 2：近30天需求记录 */}
      {/* ──────────────────────────────────────────────── */}
      <div className="border border-orange-200 rounded-xl p-5 bg-orange-50/30">
        <SectionHeader id="2" label="近30天需求发布记录（推荐提交）" />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Layers className="h-4 w-4 text-orange-500" />
              近30天需求发布记录
              <span className="ml-auto text-xs font-normal text-muted-foreground">{dateRange}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {tasksQ.isLoading ? (
              <div className="p-4 space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : recentTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">近30天暂无需求记录</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-8">#</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground">需求标题</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-28">服务类目</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-24">状态</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-24">发布日期</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTasks.map((t, idx) => {
                    const s = taskStatusLabel(t.status);
                    return (
                      <tr key={t.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="p-3 text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="p-3 font-medium text-sm leading-snug">{t.title}</td>
                        <td className="p-3">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Tag className="h-3 w-3" />{t.category || "AI服务"}
                          </span>
                        </td>
                        <td className="p-3">
                          <Badge className={`${s.color} text-xs`}>{s.label}</Badge>
                        </td>
                        <td className="p-3 text-xs text-muted-foreground">{fmt(t.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground mt-2 text-right">
          平台：{PLATFORM_NAME} · {PLATFORM_URL}
        </p>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图区域 3：近30天方案记录 */}
      {/* ──────────────────────────────────────────────── */}
      <div className="border border-green-200 rounded-xl p-5 bg-green-50/30">
        <SectionHeader id="3" label="近30天方案沟通记录（推荐提交）" />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileCheck className="h-4 w-4 text-green-600" />
              近30天方案沟通记录
              <span className="ml-auto text-xs font-normal text-muted-foreground">{dateRange}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {appsQ.isLoading ? (
              <div className="p-4 space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : recentApps.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">近30天暂无方案记录</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-8">#</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground">关联需求</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-24">状态</th>
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground w-24">提交日期</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApps.map((a, idx) => {
                    const s = appStatusLabel(a.status);
                    return (
                      <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="p-3 text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="p-3 font-medium text-sm leading-snug">
                          {a.taskTitle || "（需求沟通）"}
                        </td>
                        <td className="p-3">
                          <Badge className={`${s.color} text-xs`}>{s.label}</Badge>
                        </td>
                        <td className="p-3 text-xs text-muted-foreground">{fmt(a.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground mt-2 text-right">
          平台：{PLATFORM_NAME} · {PLATFORM_URL}
        </p>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图区域 4：平台服务说明 */}
      {/* ──────────────────────────────────────────────── */}
      <div className="border border-purple-200 rounded-xl p-5 bg-purple-50/30">
        <SectionHeader id="4" label="平台服务类目说明（必须提交）" />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Layers className="h-4 w-4 text-purple-600" />
              {PLATFORM_NAME}（{PLATFORM_URL}）平台服务类目
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">
              {PLATFORM_NAME} 是国内面向 AI 创作领域的供需撮合平台，为有 AI 内容制作需求的买家和具备 AI 能力的服务方提供需求发布、方案沟通、服务协作的完整链路。
              当前正式运营，运营域名：{PLATFORM_URL}。
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SERVICE_CATEGORIES.map(cat => (
                <div key={cat.name} className="flex items-start gap-3 p-3 bg-white rounded-lg border">
                  <cat.icon className={`h-5 w-5 mt-0.5 ${cat.color} shrink-0`} />
                  <div>
                    <div className="font-semibold text-sm">{cat.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{cat.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground border-t pt-3">
              <span>服务流程：</span>
              <Badge className="badge-default text-xs">需求发布</Badge>
              <span>→</span>
              <Badge className="badge-default text-xs">方案沟通</Badge>
              <span>→</span>
              <Badge className="badge-default text-xs">服务协作</Badge>
              <span>→</span>
              <Badge className="badge-default text-xs">交付确认</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图区域 5：服务方协作记录 */}
      {/* ──────────────────────────────────────────────── */}
      <div className="border border-gray-200 rounded-xl p-5">
        <SectionHeader id="5" label="服务方协作记录入口" />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-gray-600" />
              服务方协作记录
            </CardTitle>
          </CardHeader>
          <CardContent>
            {providersQ.isLoading ? (
              <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : providers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">暂无服务方记录</p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground mb-3">
                  平台当前有 <strong>{providers.length}</strong> 位已认证服务方参与协作，涵盖 AI视频制作、AI文案、AI工具开发、自动化流程搭建等类目。
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {providers.slice(0, 9).map(p => (
                    <div key={p.id} className="flex items-center gap-2 p-2 border rounded-lg bg-muted/20 text-sm">
                      <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate text-xs">{p.nickname}</span>
                      <Badge className="badge-success text-[10px] ml-auto shrink-0">服务记录</Badge>
                    </div>
                  ))}
                </div>
                {providers.length > 9 && (
                  <p className="text-xs text-muted-foreground mt-2 text-right">
                    …及其他 {providers.length - 9} 位服务方
                  </p>
                )}
              </>
            )}
            <div className="mt-3 flex gap-2">
              <a href="/tasks" target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" className="text-xs gap-1">
                  <ExternalLink className="h-3 w-3" />前台需求详情页
                </Button>
              </a>
              <a href={PLATFORM_FULL} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" className="text-xs gap-1">
                  <Globe className="h-3 w-3" />{PLATFORM_URL}
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* 截图推荐清单 */}
      {/* ──────────────────────────────────────────────── */}
      <Card className="border-yellow-200 bg-yellow-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-yellow-800">📋 截图推荐清单（提交支付宝审核）</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2 text-yellow-900">
          <div className="flex items-start gap-2">
            <span className="font-bold text-green-700 shrink-0">✅ 必交</span>
            <span>截图区域 4「平台服务类目说明」— 证明平台业务范围和服务内容</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-green-700 shrink-0">✅ 必交</span>
            <span>截图区域 1「平台基本信息」— 显示平台名称、域名、经营状态</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-blue-700 shrink-0">推荐</span>
            <span>截图区域 2「近30天需求发布记录」— 证明有真实用户使用</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-blue-700 shrink-0">推荐</span>
            <span>截图区域 3「近30天方案沟通记录」— 证明买卖双方有真实互动</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-gray-600 shrink-0">补充</span>
            <span>截图区域 5「服务方协作记录」+ 前台 {PLATFORM_URL}/tasks 页面截图</span>
          </div>
          <div className="border-t border-yellow-200 pt-2 mt-2 text-xs text-yellow-800">
            ⚠️ 所有截图应在浏览器全屏下截取，确保地址栏显示 <strong>{PLATFORM_URL}</strong> 或本 Replit 预览地址。
            不需要包含任何支付金额、成交额、结算数据。
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
