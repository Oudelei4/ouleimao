import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { BookOpen, Server, Database, Cloud, ShieldAlert, Rocket } from "lucide-react";

const SECTIONS = [
  {
    title: "1. 后台入口",
    items: [
      "后台访问地址：/admin（必须使用管理员账号登录）",
      "首次部署若没有任何超级管理员，可访问 /admin/bootstrap 创建第一个 super_admin",
      "Bootstrap 接口受 BOOTSTRAP_TOKEN 环境变量保护，且仅在没有 super_admin 时可用，创建后自动失效",
    ],
  },
  {
    title: "2. 用户管理",
    items: [
      "查看全部用户：左侧栏「用户管理」/admin/users",
      "用户角色：user / admin / super_admin（在 users.role）",
      "禁用账号请改 status='banned'",
    ],
  },
  {
    title: "3. AI需求 / 接单名片 / 1元内容 / 服务包",
    items: [
      "AI需求：/admin/tasks（包含审核与官方示例标识）",
      "需求草稿（用户首次发布走 task_submissions 审核流）：/admin/submissions",
      "接单名片：/admin/providers",
      "1元内容：/admin/resources",
      "服务包：/admin/services",
    ],
  },
  {
    title: "4. 客服 / 投稿 / 举报 / 反馈",
    items: [
      "客服工单：/admin/support-tickets",
      "开服共创投稿：/admin/creator-boost",
      "举报：/admin/reports",
      "反馈：/admin/feedbacks",
      "全部聚合视图：/admin/inbox（运营收件箱，支持筛选「仅待处理」）",
    ],
  },
  {
    title: "5. 访客 / 数据分析",
    items: [
      "首页 /admin 顶部「访客统计」区域显示今日 PV/UV、最近 7 天、热门页面 Top 10、来源 referrer Top 10、登录用户访问占比",
      "上报接口：POST /api/analytics/page-view（公开端点，服务端 1s 节流，前端 3s 节流，匿名 visitor_id 存 localStorage）",
      "不采集敏感隐私（密码、私信、上传文件内容均不会进入 page_views 表）",
    ],
  },
  {
    title: "6. 交易 / 资金（占位）",
    items: [
      "/admin/finance：资金窗口；本轮 ⚠️ 真实支付未接入，所有金额为占位/演示数据",
      "未来接入支付通道（微信/支付宝/Stripe 等）后，仅需在后端接入回调即可切换为真实数据源",
      "前端不会展示虚假成交额，所有占位卡片明确标注「待接入支付」",
    ],
  },
  {
    title: "7. 数据治理（上线必读）",
    items: [
      "/admin/data-governance：统计真实/官方示例/[内测演示]/已隐藏 数据",
      "一键隐藏 [内测演示] 数据：将 title LIKE '[内测演示]%' 的 tasks/submissions 标记为已隐藏（status='已隐藏' / is_hidden=true），不影响真实用户和官方示例",
      "恢复显示：把之前隐藏的恢复回前台",
      "彻底删除：危险操作，需输入 DELETE MOCK DATA 二次确认；仅删除 [内测演示] 前缀且 is_official_example=false 的记录",
      "所有操作写入 audit_logs，可在 /admin/logs 查看",
    ],
  },
];

const DEPLOY_CHECKS = [
  "上线前设置 NODE_ENV=production，开启 cookie secure",
  "上线前必须备份数据库：pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql",
  "上线前必须备份对象存储（DEFAULT_OBJECT_STORAGE_BUCKET_ID 对应的 bucket）",
  "上线前确认 SESSION_SECRET、DATABASE_URL、Object Storage 三件套环境变量都已配置",
  "上线前在 /admin/data-governance 把 [内测演示] 数据全部隐藏",
  "上线前在 /admin 顶部「系统状态」区域确认全部 ✓",
  "上线前手动测试一遍 /qa/mobile-checklist 的 22 条移动端清单",
];

const MIGRATE_NOTES = [
  "导出代码（git 或直接拷贝）",
  "导出 PostgreSQL 数据库（pg_dump）",
  "导出 Object Storage 文件",
  "新机配置 Node.js 24 + pnpm + PostgreSQL",
  "配置对象存储（OSS / COS / S3 任选）",
  "配置 Nginx 反向代理 + HTTPS（Let's Encrypt 或 Cloudflare）",
  "配置环境变量：DATABASE_URL / SESSION_SECRET / Object Storage 三件套 / BOOTSTRAP_TOKEN（首次） / NODE_ENV=production",
  "恢复数据库：psql $DATABASE_URL < backup.sql",
  "恢复媒体文件",
  "测试后台 /admin + 前台关键路径",
  "再切换域名（DNS）",
  "⚠️ 本轮不执行任何迁移、不连新服务器、不推 GitHub",
];

export default function AdminGuide() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold mb-1 flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" />后台使用说明</h1>
        <p className="text-sm text-muted-foreground">V7.5-B1 · 管理控制台 · 适用于平台老板 / 运营 / 客服</p>
      </div>

      {SECTIONS.map(s => (
        <Card key={s.title}>
          <CardHeader className="pb-2"><CardTitle className="text-base">{s.title}</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              {s.items.map(it => <li key={it}>{it}</li>)}
            </ul>
          </CardContent>
        </Card>
      ))}

      <Card className="border-[#1677FF]/40">
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Rocket className="h-4 w-4 text-primary" />8. 上线前准备清单</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-1 text-sm">{DEPLOY_CHECKS.map(c => <li key={c}>{c}</li>)}</ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Cloud className="h-4 w-4 text-purple-500" />9. 备份 / 迁移到自有服务器（参考）</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">{MIGRATE_NOTES.map(n => <li key={n}>{n}</li>)}</ul>
        </CardContent>
      </Card>

      <Card className="border-[#FF4D4F]/40 bg-[#FFF1F0]">
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2 text-[#FF4D4F]"><ShieldAlert className="h-4 w-4" />10. 安全提示</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            <li>所有 /api/admin/* 接口已统一加 requireAdmin（admin 或 super_admin 才能访问）</li>
            <li>普通用户无法访问 /admin/* 前端路由（AdminLayout 会拦截非管理员）</li>
            <li>/api/admin/bootstrap 仅在没有任何 super_admin 时可用，且需要 BOOTSTRAP_TOKEN</li>
            <li>/api/analytics/page-view 服务端 1s 节流（按 visitor + path 内存防刷）</li>
            <li>系统状态展示中只显示「已配置/未配置」，绝不输出 DATABASE_URL / SESSION_SECRET / Object Storage 真实值</li>
            <li>数据治理「彻底删除」必须二次输入 DELETE MOCK DATA 才会执行</li>
            <li>真实用户数据 + 官方示例数据绝对不会被任何治理操作删除</li>
          </ul>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground border-t pt-4">
        其它入口：<Link href="~/admin" className="text-primary hover:underline">数据总览</Link> · <Link href="~/admin/inbox" className="text-primary hover:underline">运营收件箱</Link> · <Link href="~/admin/data-governance" className="text-primary hover:underline">数据治理</Link> · <Link href="~/admin/logs" className="text-primary hover:underline">操作日志</Link>
      </p>
    </div>
  );
}
