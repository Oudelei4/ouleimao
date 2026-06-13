/**
 * DEV-ONLY routes — 仅在 NODE_ENV !== "production" 时注册。
 * 提供邮件 / 通知验收接口，生产环境永远不可访问。
 */
import { Router, type IRouter } from "express";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { sendTransactionEmail, isEmailServiceConfigured, getBaseUrl } from "../lib/email.js";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();

const IS_DEV = process.env["NODE_ENV"] !== "production";

/**
 * POST /api/dev/test-email
 * 向指定 userId 发送一封测试邮件，验证 SMTP 配置是否有效。
 * Body: { userId: number, subject?: string }
 */
router.post("/dev/test-email", async (req, res): Promise<void> => {
  if (!IS_DEV) { res.status(403).json({ error: "仅开发模式可用" }); return; }

  const userId = parseInt(String(req.body?.userId ?? "0"), 10);
  if (!userId) { res.status(400).json({ error: "userId 必填" }); return; }

  const [user] = await db.select({ email: usersTable.email, nickname: usersTable.nickname })
    .from(usersTable).where(eq(usersTable.id, userId));

  if (!user?.email) {
    res.status(404).json({ error: `用户 ${userId} 不存在或未绑定邮箱` }); return;
  }

  const configured = isEmailServiceConfigured();
  const base = getBaseUrl();
  const subject = String(req.body?.subject ?? "【欧雷猫】邮件配置验收测试");

  logger.info({ userId, email: user.email, configured }, "[dev-test-email] sending");

  const result = await sendTransactionEmail(
    user.email,
    subject,
    "邮件通知验收测试",
    `你好 ${user.nickname ?? "用户"}！<br><br>这是一封来自 <strong>欧雷猫</strong> 的测试邮件，用于验收交易通知功能。<br>如果你收到这封邮件，说明 SMTP 配置正常。<br><br>当前环境：${process.env["NODE_ENV"] ?? "development"}<br>BaseUrl：${base}`,
    `${base}/notifications`,
    "查看通知",
  );

  res.json({
    ok: result.ok,
    to: user.email,
    configured,
    devMode: IS_DEV,
    ...(result.ok ? {} : { error: (result as any).error }),
  });
});

/**
 * POST /api/dev/test-notify
 * 向指定 userId 写入一条测试站内通知，验证通知写入链路。
 * Body: { userId: number, type?: string, title?: string }
 */
router.post("/dev/test-notify", async (req, res): Promise<void> => {
  if (!IS_DEV) { res.status(403).json({ error: "仅开发模式可用" }); return; }

  const userId = parseInt(String(req.body?.userId ?? "0"), 10);
  if (!userId) { res.status(400).json({ error: "userId 必填" }); return; }

  const type = String(req.body?.type ?? "order");
  const title = String(req.body?.title ?? "【验收】测试通知");

  const [inserted] = await db.insert(notificationsTable).values({
    userId,
    type: type as any,
    title,
    content: `这是一条验收测试通知，写入时间：${new Date().toISOString()}`,
    relatedId: null,
    relatedType: null,
    isRead: false,
  }).returning({ id: notificationsTable.id });

  res.json({ ok: true, notificationId: inserted.id, userId, type, title });
});

/**
 * GET /api/dev/recent-notifications?userId=:id&limit=:n
 * 查询指定用户最近 N 条通知，验收通知写入是否正常。
 */
router.get("/dev/recent-notifications", async (req, res): Promise<void> => {
  if (!IS_DEV) { res.status(403).json({ error: "仅开发模式可用" }); return; }

  const userId = parseInt(String(req.query["userId"] ?? "0"), 10);
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query["limit"] ?? "20"), 10)));

  if (!userId) { res.status(400).json({ error: "userId 必填" }); return; }

  const rows = await db.select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, userId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(limit);

  res.json({
    userId,
    count: rows.length,
    notifications: rows.map(n => ({
      id: n.id,
      type: n.type,
      title: n.title,
      content: n.content,
      relatedType: n.relatedType,
      relatedId: n.relatedId,
      isRead: n.isRead,
      createdAt: n.createdAt,
    })),
  });
});

export default router;
