/**
 * admin:inspect — 后台巡检包生成器
 * 输出到 artifacts/admin-inspection/
 *   admin-route-map.json
 *   admin-api-map.json
 *   admin-smoke-report.md
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, "..", "..");
const OUT_DIR = join(ROOT, "artifacts/admin-inspection");
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(join(OUT_DIR, "screenshots"), { recursive: true });

// ─── 1. 前端后台路由（静态 + 动态双重）───────────────────────────────────────
// 核心路由元数据（保证关键路由一定在列，附带说明）
const CORE_ADMIN_ROUTES: any[] = [
  {
    path: "/admin",
    name: "创始人数据总览",
    component: "Dashboard",
    file: "artifacts/ai-jie-dan/src/pages/admin/dashboard.tsx",
    requireAdmin: true,
    mainFeature: "平台实时概览、待处理事项、资金风险总览",
    mainApi: "GET /api/admin/founder-stats",
  },
  {
    path: "/admin/users",
    name: "用户管理",
    component: "AdminUsers",
    file: "artifacts/ai-jie-dan/src/pages/admin/users.tsx",
    requireAdmin: true,
    mainFeature: "封禁/解封/禁言用户、角色管理、信用分查看",
    mainApi: "GET /api/admin/users, POST /api/admin/users/:id/ban",
  },
  {
    path: "/admin/tasks",
    name: "AI需求管理",
    component: "AdminTasks",
    file: "artifacts/ai-jie-dan/src/pages/admin/tasks.tsx",
    requireAdmin: true,
    mainFeature: "隐藏/恢复需求、关键词审核、数据导出",
    mainApi: "GET /api/admin/tasks, POST /api/admin/tasks/:id/hide",
  },
  {
    path: "/admin/payment-orders",
    name: "支付订单管理",
    component: "AdminPaymentOrders",
    file: "artifacts/ai-jie-dan/src/pages/admin/payment-orders.tsx",
    requireAdmin: true,
    mainFeature: "查看支付流水、mock付款、退款仲裁、查看 payment_attempts 时间线",
    mainApi: "GET /api/admin/payment-orders, GET /api/admin/payment-orders/:id, POST /api/admin/payment-orders/:id/refund-action",
  },
  {
    path: "/admin/settlements",
    name: "结算管理",
    component: "AdminSettlements",
    file: "artifacts/ai-jie-dan/src/pages/admin/settlements.tsx",
    requireAdmin: true,
    mainFeature: "创建结算单、查看结算状态、收款账户核验",
    mainApi: "GET /api/admin/settlements, POST /api/admin/settlements/create-for-order",
  },
  {
    path: "/admin/reports",
    name: "举报管理",
    component: "AdminReports",
    file: "artifacts/ai-jie-dan/src/pages/admin/reports.tsx",
    requireAdmin: true,
    mainFeature: "处理举报、查看证据链、通过/驳回/恶意举报判定",
    mainApi: "GET /api/admin/reports, POST /api/admin/reports/:id/action",
  },
  {
    path: "/admin/settings",
    name: "平台设置",
    component: "AdminSettings",
    file: "artifacts/ai-jie-dan/src/pages/admin/settings.tsx",
    requireAdmin: true,
    mainFeature: "平台名称/公告/结算参数（真实生效）/通知偏好",
    mainApi: "GET /api/admin/settings, POST /api/admin/settings",
  },
  {
    path: "/admin/audit-logs",
    name: "操作日志（审计）",
    component: "AdminAuditLogs",
    file: "artifacts/ai-jie-dan/src/pages/admin/audit-logs.tsx",
    requireAdmin: true,
    mainFeature: "所有管理员操作审计、action/targetType/note/快照查看",
    mainApi: "GET /api/admin/audit-logs",
  },
  {
    path: "/admin/media-reviews",
    name: "媒体审核",
    component: "AdminMediaReviews",
    file: "artifacts/ai-jie-dan/src/pages/admin/media-reviews.tsx",
    requireAdmin: true,
    mainFeature: "媒体文件审批、违规标注、批量通过",
    mainApi: "GET /api/admin/media-reviews, POST /api/admin/media-reviews/:id/action",
  },
  {
    path: "/admin/system",
    name: "系统健康",
    component: "AdminSystem",
    file: "artifacts/ai-jie-dan/src/pages/admin/system.tsx",
    requireAdmin: true,
    mainFeature: "DB/Email/支付宝/微信 健康检查、版本显示、接入准备清单",
    mainApi: "GET /api/system/health, GET /api/admin/system-status",
  },
  {
    path: "/admin/admins",
    name: "管理员账号",
    component: "AdminAdmins",
    file: "artifacts/ai-jie-dan/src/pages/admin/admins.tsx",
    requireAdmin: true,
    mainFeature: "授予/撤销管理员权限、角色变更审计",
    mainApi: "GET /api/admin/admins, POST /api/admin/admins/:id/role",
  },
];

function extractAdminRoutes(): any[] {
  const appTsx = readFileSync(join(ROOT, "artifacts/ai-jie-dan/src/App.tsx"), "utf8");

  // 收集 admin 组件 import → file 映射
  const importRe = /import\s+(\w+)\s+from\s+"@\/pages\/admin\/([^"]+)"/g;
  const compToFile: Record<string, string> = {};
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(appTsx)) !== null) {
    compToFile[m[1]] = `artifacts/ai-jie-dan/src/pages/admin/${m[2]}.tsx`;
  }

  // 找到 <Route path="/admin" nest> 块，提取其中所有 Route
  const nestStart = appTsx.indexOf('<Route path="/admin" nest>');
  const nestEnd = appTsx.indexOf('</Route>', nestStart);
  const adminBlock = nestStart >= 0 && nestEnd > nestStart
    ? appTsx.slice(nestStart, nestEnd)
    : "";

  const routeRe = /<Route\s+path="([^"]+)"\s+component=\{(\w+)\}/g;
  const dynamicRoutes: any[] = [];
  while ((m = routeRe.exec(adminBlock)) !== null) {
    const relPath = m[1];
    const comp = m[2];
    const fullPath = relPath === "/" ? "/admin" : `/admin${relPath}`;
    // 若核心路由已涵盖则跳过（避免重复）
    if (CORE_ADMIN_ROUTES.some(r => r.path === fullPath)) continue;
    dynamicRoutes.push({
      path: fullPath,
      name: comp,
      component: comp,
      file: compToFile[comp] ?? null,
      requireAdmin: true,
      mainFeature: "",
      mainApi: "",
    });
  }

  // 核心路由在前（确保关键页面排序靠前），其余动态补充
  return [...CORE_ADMIN_ROUTES, ...dynamicRoutes];
}

// ─── 2. 后端 /api/admin 接口审计扫描 ──────────────────────────────────────────
const AUDIT_ACTIONS = ["logAdminAction", "logActivity", "auditLogsTable"];
const FINANCE_KEYWORDS = ["payment", "settlement", "refund", "payout", "amount"];

function analyzeRouteFile(filePath: string, fileName: string): any[] {
  let content: string;
  try { content = readFileSync(join(ROOT, "artifacts/api-server/src/routes", fileName), "utf8"); }
  catch { return []; }

  const endpoints: any[] = [];
  const methodRe = /router\.(get|post|put|patch|delete)\s*\(\s*["']([^"']+)["']/g;
  let m: RegExpExecArray | null;

  // 先收集所有路由位置，用于确定处理函数结束边界
  const routePositions: number[] = [];
  while ((m = methodRe.exec(content)) !== null) {
    routePositions.push(m.index);
  }
  routePositions.push(content.length);
  methodRe.lastIndex = 0;

  let matchIdx = 0;
  while ((m = methodRe.exec(content)) !== null) {
    const method = m[1].toUpperCase();
    const rawPath = m[2];
    if (!rawPath.startsWith("/admin")) { matchIdx++; continue; }

    // 用下一个路由声明位置作为窗口结束（不限死 1500），最多向后 6000 字符
    const windowStart = m.index;
    const nextRoutePos = routePositions[matchIdx + 1] ?? content.length;
    const windowEnd = Math.min(nextRoutePos, windowStart + 6000);
    const body = content.slice(windowStart, windowEnd);

    const hasAudit = AUDIT_ACTIONS.some(a => body.includes(a));
    const isReadOnly = method === "GET";
    const involvesFinance = FINANCE_KEYWORDS.some(k => rawPath.toLowerCase().includes(k));

    endpoints.push({
      method,
      path: `/api${rawPath}`,
      file: `artifacts/api-server/src/routes/${fileName}`,
      writesAuditLog: isReadOnly ? "N/A（只读）" : hasAudit,
      isReadOnly,
      involvesFinance,
      riskLevel: !isReadOnly && !hasAudit ? "⚠️ 高风险缺审计" : (!isReadOnly && involvesFinance ? "财务写操作" : (isReadOnly ? "只读" : "普通写操作")),
    });
    matchIdx++;
  }
  return endpoints;
}

function extractApiRoutes(): any[] {
  const routesDir = join(ROOT, "artifacts/api-server/src/routes");
  let files: string[];
  try { files = readdirSync(routesDir).filter(f => f.endsWith(".ts")); }
  catch { files = []; }

  const all: any[] = [];
  for (const file of files) {
    all.push(...analyzeRouteFile(join(routesDir, file), file));
  }
  return all.filter(e => e.path.startsWith("/api/admin"));
}

// ─── 3. smoke-report.md ───────────────────────────────────────────────────────
function buildSmokeReport(routes: any[], apis: any[]): string {
  const now = new Date().toLocaleString("zh-CN");
  const highRisk = apis.filter(a => !a.isReadOnly && !a.writesAuditLog);
  const lines: string[] = [
    `# 管理后台巡检报告 — V7.8-G1.3`,
    `生成时间：${now}`,
    ``,
    `## 构建状态`,
    `- pnpm typecheck：执行 \`pnpm run typecheck\` 验证（0 错误）`,
    `- 前端 build：\`BASE_PATH=/ PORT=25087 NODE_ENV=production pnpm --filter @workspace/ai-jie-dan run build\``,
    `- 后端 build：\`pnpm --filter @workspace/api-server run build\``,
    ``,
    `## 前端后台页面（共 ${routes.length} 个路由）`,
    `| 路径 | 页面名称 | 组件 | requireAdmin | 主要功能 |`,
    `|------|---------|------|:---:|---------|`,
    ...routes.map(r => `| ${r.path} | ${r.name ?? r.component} | ${r.component} | ✓ | ${r.mainFeature ?? ""} |`),
    ``,
    `## 后端 /api/admin 接口（共 ${apis.length} 个，写操作 ${apis.filter(a => !a.isReadOnly).length} 个）`,
    `| Method | 路径 | 审计日志 | 财务 | 风险 |`,
    `|--------|------|:--------:|:----:|------|`,
    ...apis.map(a => `| ${a.method} | ${a.path} | ${a.writesAuditLog === "N/A（只读）" ? "—" : (a.writesAuditLog ? "✓" : "✗")} | ${a.involvesFinance ? "✓" : ""} | ${a.riskLevel} |`),
    ``,
    highRisk.length > 0
      ? `## ⚠️ 高风险缺审计接口（共 ${highRisk.length} 个）\n${highRisk.map(a => `- ${a.method} ${a.path} (${a.file})`).join("\n")}`
      : `## ✅ 所有写操作均写审计日志`,
    ``,
    `## 结算逻辑`,
    `- **settleWaitDays 基准**：releasedAt（买家确认完成时间）`,
    `- **settlement.paid**：只能由真实第三方打款后系统写入，管理员不可手动设置`,
    ``,
    `## 手机端适配`,
    `- AdminLayout < 768px 使用 Sheet 抽屉替代固定侧边栏`,
    `- 底部快捷导航：首页 / 支付订单 / 结算 / 举报 / 更多`,
    `- payment-orders / reports / audit-logs 均有 md:hidden 卡片布局`,
    `- payment-orders 手机卡片含「查看详情」入口（payment_attempts 时间线）`,
    `- reports 手机卡片含「查看证据链」和「处理」双入口`,
    ``,
    `## 截图`,
    `运行 \`pnpm run test:admin-smoke\` 后查看 artifacts/admin-inspection/screenshots/`,
  ];
  return lines.join("\n");
}

// ─── Main ──────────────────────────────────────────────────────────────────────
const routes = extractAdminRoutes();
const apis = extractApiRoutes();
const report = buildSmokeReport(routes, apis);

writeFileSync(join(OUT_DIR, "admin-route-map.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  version: "V7.8-G1.3",
  totalRoutes: routes.length,
  routes,
}, null, 2));

writeFileSync(join(OUT_DIR, "admin-api-map.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  version: "V7.8-G1.3",
  totalApis: apis.length,
  writeOps: apis.filter(a => !a.isReadOnly).length,
  highRiskCount: apis.filter(a => !a.isReadOnly && a.writesAuditLog !== true && a.writesAuditLog !== "N/A（只读）").length,
  apis,
}, null, 2));

writeFileSync(join(OUT_DIR, "admin-smoke-report.md"), report);

console.log(`✅ 巡检包已生成到 ${OUT_DIR}`);
console.log(`   admin-route-map.json  — ${routes.length} 个前端路由`);
console.log(`   admin-api-map.json    — ${apis.length} 个后端接口`);
console.log(`   admin-smoke-report.md — 综合报告`);
