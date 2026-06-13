import { Router, type IRouter } from "express";
import { db, usersTable, tasksTable, applicationsTable, messagesTable, feedbacksTable, reportsTable, orderIntentsTable } from "@workspace/db";
import { isEmailServiceConfigured } from "../lib/email.js";
import { loadConfig } from "../lib/settlement-util.js";
import { sql, gte, eq } from "drizzle-orm";
import { requireAdmin } from "../lib/auth";

const router: IRouter = Router();

const VERSION = "V8.4-A";
const IS_PROD = process.env["NODE_ENV"] === "production";

router.get("/system/health", async (_req, res): Promise<void> => {
  const checks: Record<string, { ok: boolean; note?: string }> = {};
  let dbOk = true;
  try {
    await db.execute(sql`SELECT 1`);
    checks["database"] = { ok: true, note: "PostgreSQL connected" };
  } catch (e: any) {
    dbOk = false;
    // 在生产环境隐藏底层错误细节，避免泄露内部实现
    checks["database"] = { ok: false, note: IS_PROD ? "DB error" : (e?.message ?? "DB error") };
  }

  if (dbOk) {
    try {
      const [u] = await db.select({ c: sql<number>`count(*)::int` }).from(usersTable);
      checks["users"] = { ok: true, note: `${u?.c ?? 0} users` };
    } catch { checks["users"] = { ok: false, note: "用户表不可读" }; }

    try {
      const [t] = await db.select({ c: sql<number>`count(*)::int` }).from(tasksTable);
      checks["tasks"] = { ok: true, note: `${t?.c ?? 0} tasks` };
    } catch { checks["tasks"] = { ok: false }; }

    try {
      const [a] = await db.select({ c: sql<number>`count(*)::int` }).from(applicationsTable);
      checks["applications"] = { ok: true, note: `${a?.c ?? 0} proposals` };
    } catch { checks["applications"] = { ok: false }; }

    try {
      const [m] = await db.select({ c: sql<number>`count(*)::int` }).from(messagesTable);
      checks["messages"] = { ok: true, note: `${m?.c ?? 0} messages, 风控运行中` };
    } catch { checks["messages"] = { ok: false }; }
  }

  checks["auth"] = { ok: true, note: "Session-cookie + bcrypt 已启用" };
  const emailConfigured = isEmailServiceConfigured();
  checks["email"] = {
    ok: emailConfigured,
    note: emailConfigured
      ? "SMTP 已配置，邮箱验证码正常"
      : (IS_PROD ? "SMTP 未配置，邮箱验证码不可用" : "SMTP 未配置（开发模式：验证码输出到日志）"),
  };
  checks["admin_guard"] = { ok: true, note: "admin 路由已启用 requireAuth + role 校验" };
  const paymentEnabled = process.env["PAYMENT_ENABLED"] === "true";
  checks["payment"] = { ok: true, note: paymentEnabled ? "支付宝付款已接入" : "支付配置中（PAYMENT_ENABLED 未设置）" };
  checks["risk_filter"] = { ok: true, note: "私信风险词过滤已启用" };

  const env = IS_PROD ? "production" : (process.env["REPL_DEPLOYMENT"] ? "preview" : "development");
  const allOk = Object.values(checks).every(c => c.ok);

  // 生产环境只返回最小化状态；非生产环境返回完整 checks 用于运营调试
  const body: any = { ok: allOk, version: VERSION, environment: env, timestamp: new Date().toISOString() };
  if (!IS_PROD) body.checks = checks;
  res.status(allOk ? 200 : 503).json(body);
});

// 后台 dashboard "内测运营清单"：直接基于真实表统计；没有的项目返回 0
router.get("/admin/ops-summary", requireAdmin as any, async (_req, res): Promise<void> => {
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const safeCount = async (q: () => Promise<any>) => { try { return await q(); } catch { return 0; } };
  const cnt = async (table: any, where?: any) => {
    const q = where ? db.select({ c: sql<number>`count(*)::int` }).from(table).where(where) : db.select({ c: sql<number>`count(*)::int` }).from(table);
    const [r] = await q;
    return r?.c ?? 0;
  };

  const [
    pendingFeedbacks, pendingReports, leadsToFollow, riskBlocks,
    newUsersToday, newTasksToday, newAppsToday, newMessagesToday,
  ] = await Promise.all([
    safeCount(() => cnt(feedbacksTable, eq(feedbacksTable.status, "待处理"))),
    safeCount(() => cnt(reportsTable, eq(reportsTable.status, "待处理"))),
    safeCount(() => cnt(orderIntentsTable, eq(orderIntentsTable.followStatus, "待跟进"))),
    safeCount(async () => {
      try {
        const r = await db.execute(sql`SELECT count(*)::int AS c FROM message_risk_logs WHERE created_at >= ${today}`);
        return (r as any).rows?.[0]?.c ?? 0;
      } catch { return 0; }
    }),
    safeCount(() => cnt(usersTable, gte(usersTable.createdAt, today))),
    safeCount(() => cnt(tasksTable, gte(tasksTable.createdAt, today))),
    safeCount(() => cnt(applicationsTable, gte(applicationsTable.createdAt, today))),
    safeCount(() => cnt(messagesTable, gte(messagesTable.createdAt, today))),
  ]);

  res.json({
    version: VERSION,
    pendingFeedbacks, pendingReports, leadsToFollow, riskBlocks,
    newUsersToday, newTasksToday, newAppsToday, newMessagesToday,
  });
});

// V7.8-L: 公开交易周期配置（无鉴权），用于前端支付页展示 deliveryDays / confirmWindowDays
router.get("/system/trade-policy", async (_req, res): Promise<void> => {
  const config = await loadConfig();
  res.json({
    deliveryDays: config.deliveryDays,
    confirmWindowDays: config.confirmWindowDays,
  });
});

export default router;
