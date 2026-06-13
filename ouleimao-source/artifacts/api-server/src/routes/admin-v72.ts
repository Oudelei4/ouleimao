import { Router, type IRouter } from "express";
import { db, pageViewsTable, auditLogsTable, messageRiskLogsTable, circleCommentsTable, circlePostsTable, uploadsMediaTable, usersTable } from "@workspace/db";
import { sql, desc, eq, gte, and, like, ilike, inArray } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";
import { resolveMediaAssociations, serializeAssociations } from "../lib/media-associations";

const router: IRouter = Router();

const VERSION = "V8.4-A";

// ─── Analytics ────────────────────────────────────────────────────────────────
router.get("/admin/analytics", async (_req, res): Promise<void> => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [totalRow] = await db.select({ c: sql<number>`count(*)::int` }).from(pageViewsTable);
    const [totalUvRow] = await db.select({ c: sql<number>`count(distinct visitor_id)::int` }).from(pageViewsTable);
    const [todayRow] = await db.select({ c: sql<number>`count(*)::int` }).from(pageViewsTable).where(gte(pageViewsTable.createdAt, today));
    const [todayUvRow] = await db.select({ c: sql<number>`count(distinct visitor_id)::int` }).from(pageViewsTable).where(gte(pageViewsTable.createdAt, today));
    const [todayLoggedRow] = await db.select({ c: sql<number>`count(*)::int` }).from(pageViewsTable).where(and(gte(pageViewsTable.createdAt, today), sql`user_id IS NOT NULL`));

    // 最近 7 天每天 PV/UV
    const trendRows = await db.execute(sql`
      SELECT date_trunc('day', created_at) AS day,
             count(*)::int AS pv,
             count(distinct visitor_id)::int AS uv
      FROM page_views
      WHERE created_at >= ${sevenDaysAgo}
      GROUP BY day ORDER BY day ASC
    `);

    // Top 10 paths（最近 7 天）
    const topPaths = await db.execute(sql`
      SELECT path, count(*)::int AS c
      FROM page_views
      WHERE created_at >= ${sevenDaysAgo}
      GROUP BY path ORDER BY c DESC LIMIT 10
    `);

    // Top 10 referrers（最近 7 天，过滤空）
    const topReferrers = await db.execute(sql`
      SELECT referrer, count(*)::int AS c
      FROM page_views
      WHERE created_at >= ${sevenDaysAgo} AND referrer IS NOT NULL AND referrer <> ''
      GROUP BY referrer ORDER BY c DESC LIMIT 10
    `);

    // 设备类型
    const devices = await db.execute(sql`
      SELECT coalesce(device_type, 'unknown') AS device, count(*)::int AS c
      FROM page_views
      WHERE created_at >= ${sevenDaysAgo}
      GROUP BY device ORDER BY c DESC
    `);

    const todayPv = todayRow?.c ?? 0;
    const todayLoggedPv = todayLoggedRow?.c ?? 0;
    const ratio = todayPv > 0 ? Math.round((todayLoggedPv / todayPv) * 1000) / 10 : 0;

    res.json({
      totalPv: totalRow?.c ?? 0,
      totalUv: totalUvRow?.c ?? 0,
      todayPv,
      todayUv: todayUvRow?.c ?? 0,
      loggedInTodayPv: todayLoggedPv,
      loggedInRatio: ratio,
      trend7d: (trendRows as any).rows.map((r: any) => ({ day: r.day, pv: r.pv, uv: r.uv })),
      topPaths: (topPaths as any).rows,
      topReferrers: (topReferrers as any).rows,
      devices: (devices as any).rows,
    });
  } catch (e: any) {
    console.error("[admin/analytics]", e);
    res.status(500).json({ error: "统计失败", message: e?.message });
  }
});

// ─── System Status (full) ─────────────────────────────────────────────────────
router.get("/admin/system", async (_req, res): Promise<void> => {
  const env = process.env.NODE_ENV ?? "development";
  const isProd = env === "production";

  let dbOk = true; let dbNote = "PostgreSQL 已连接";
  try { await db.execute(sql`SELECT 1`); }
  catch (e: any) { dbOk = false; dbNote = isProd ? "DB error" : (e?.message ?? "DB error"); }

  const has = (name: string) => !!(process.env[name] && String(process.env[name]).trim().length > 0);

  // 仓数据简单统计
  const backupNote = "未检测到自动备份；建议运维定期 pg_dump";
  let userCount = 0; let pageViewCount = 0;
  try {
    const [u] = await db.select({ c: sql<number>`count(*)::int` }).from(usersTable); userCount = u?.c ?? 0;
    const [p] = await db.select({ c: sql<number>`count(*)::int` }).from(pageViewsTable); pageViewCount = p?.c ?? 0;
  } catch { /* ignore */ }

  // V7.5-B1.1: super_admin 是否已存在（驱动 BOOTSTRAP_TOKEN 提示）
  let superAdminExists = false;
  try {
    const [r] = await db.select({ c: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "super_admin"));
    superAdminExists = (r?.c ?? 0) > 0;
  } catch { /* ignore */ }

  // V7.5-B1.1: 三态文案
  const nodeEnvNote = isProd
    ? "production：当前为生产环境，适合正式部署"
    : "development：当前为开发/预览环境，适合测试";

  const cookieSecureNote = isProd
    ? (isProd && true /* prod 默认启用 */ ? "已启用" : "风险：生产环境未启用")
    : "开发环境未启用，正常；生产环境必须启用";

  const bootstrapTokenNote = has("BOOTSTRAP_TOKEN")
    ? (superAdminExists
        ? "已配置，超级管理员已存在，正式上线前建议移除或置空"
        : "已配置，可用于初始化首位超级管理员")
    : "未配置（如已有超管可忽略）";

  res.json({
    version: VERSION,
    nodeEnv: env,
    nodeEnvNote,
    isProduction: isProd,
    secrets: {
      DATABASE_URL: has("DATABASE_URL"),
      SESSION_SECRET: has("SESSION_SECRET"),
      DEFAULT_OBJECT_STORAGE_BUCKET_ID: has("DEFAULT_OBJECT_STORAGE_BUCKET_ID"),
      PRIVATE_OBJECT_DIR: has("PRIVATE_OBJECT_DIR"),
      PUBLIC_OBJECT_SEARCH_PATHS: has("PUBLIC_OBJECT_SEARCH_PATHS"),
      BOOTSTRAP_TOKEN: has("BOOTSTRAP_TOKEN"),
    },
    objectStorageOk: has("DEFAULT_OBJECT_STORAGE_BUCKET_ID") && has("PRIVATE_OBJECT_DIR") && has("PUBLIC_OBJECT_SEARCH_PATHS"),
    cookieSecure: isProd, // Cookie secure 在 NODE_ENV=production 时启用
    cookieSecureNote,
    superAdminExists,
    bootstrapTokenNote,
    rateLimitEnabled: true,
    database: { ok: dbOk, note: dbNote, userCount, pageViewCount },
    backup: { autoBackup: false, note: backupNote },
    recommendation: !dbOk ? "数据库不可用，立即排查"
      : !isProd ? "当前为开发/预览环境，可继续小范围内测；上线前切到 NODE_ENV=production 并启用 Cookie secure"
      : (has("SESSION_SECRET") ? "环境基本可用，建议部署前再确认 BOOTSTRAP_TOKEN 与备份策略" : "缺 SESSION_SECRET，cookies 不安全"),
    timestamp: new Date().toISOString(),
  });
});

// ─── Audit Logs (with filters) ────────────────────────────────────────────────
router.get("/admin/audit-logs-v2", async (req, res): Promise<void> => {
  try {
    const { action, targetType, operator, q } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
    const pageSize = 50;

    const conds: any[] = [];
    if (action) conds.push(eq(auditLogsTable.action, action));
    if (targetType) conds.push(eq(auditLogsTable.targetType, targetType));
    if (q) conds.push(ilike(auditLogsTable.note, `%${q}%`));
    if (operator) {
      const num = Number(operator);
      if (Number.isInteger(num)) conds.push(eq(auditLogsTable.adminId, num));
    }
    const where = conds.length ? and(...conds) : undefined;

    const [{ c: total = 0 } = { c: 0 }] = await db.select({ c: sql<number>`count(*)::int` }).from(auditLogsTable).where(where as any);
    const rows = await db.select().from(auditLogsTable).where(where as any).orderBy(desc(auditLogsTable.createdAt)).limit(pageSize).offset((page - 1) * pageSize);

    const adminIds = Array.from(new Set(rows.map(r => r.adminId)));
    const admins = adminIds.length ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, adminIds)) : [];
    const adminMap = new Map(admins.map(a => [a.id, a.nickname]));

    res.json({
      total, page, pageSize,
      logs: rows.map(r => ({
        id: r.id, adminId: r.adminId, adminNickname: adminMap.get(r.adminId) ?? `用户${r.adminId}`,
        action: r.action, targetType: r.targetType, targetId: r.targetId,
        note: r.note, createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (e: any) {
    console.error("[admin/audit-logs-v2]", e);
    res.status(500).json({ error: "查询失败" });
  }
});

// ─── Risk Logs (with filters) ─────────────────────────────────────────────────
router.get("/admin/risk-logs-v2", async (req, res): Promise<void> => {
  try {
    const { riskLevel, q } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
    const pageSize = 50;

    const conds: any[] = [];
    if (riskLevel && ["high", "medium", "low"].includes(riskLevel)) conds.push(eq(messageRiskLogsTable.riskLevel, riskLevel));
    if (q) conds.push(like(messageRiskLogsTable.content, `%${q}%`));
    const where = conds.length ? and(...conds) : undefined;

    const [{ c: total = 0 } = { c: 0 }] = await db.select({ c: sql<number>`count(*)::int` }).from(messageRiskLogsTable).where(where as any);
    const rows = await db.select().from(messageRiskLogsTable).where(where as any).orderBy(desc(messageRiskLogsTable.createdAt)).limit(pageSize).offset((page - 1) * pageSize);

    const userIds = Array.from(new Set([...rows.map(r => r.senderId), ...rows.map(r => r.receiverId).filter(Boolean) as number[]]));
    const users = userIds.length ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const userMap = new Map(users.map(u => [u.id, u.nickname]));

    res.json({
      total, page, pageSize,
      summary: {
        high: (await db.select({ c: sql<number>`count(*)::int` }).from(messageRiskLogsTable).where(eq(messageRiskLogsTable.riskLevel, "high")))[0]?.c ?? 0,
        medium: (await db.select({ c: sql<number>`count(*)::int` }).from(messageRiskLogsTable).where(eq(messageRiskLogsTable.riskLevel, "medium")))[0]?.c ?? 0,
        low: (await db.select({ c: sql<number>`count(*)::int` }).from(messageRiskLogsTable).where(eq(messageRiskLogsTable.riskLevel, "low")))[0]?.c ?? 0,
      },
      logs: rows.map(r => ({
        id: r.id, conversationId: r.conversationId,
        senderId: r.senderId, senderNickname: userMap.get(r.senderId) ?? `用户${r.senderId}`,
        receiverId: r.receiverId, receiverNickname: r.receiverId ? (userMap.get(r.receiverId) ?? `用户${r.receiverId}`) : null,
        content: r.content, riskLevel: r.riskLevel, matchedWords: r.matchedWords,
        status: r.status, createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (e: any) {
    console.error("[admin/risk-logs-v2]", e);
    res.status(500).json({ error: "查询失败" });
  }
});

// ─── Comments management ──────────────────────────────────────────────────────
router.get("/admin/comments", async (req, res): Promise<void> => {
  try {
    const { status, q } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
    const pageSize = 30;

    const conds: any[] = [];
    if (status === "hidden") conds.push(eq(circleCommentsTable.isHidden, true));
    else if (status === "deleted") conds.push(eq(circleCommentsTable.isDeleted, true));
    else if (status === "active") conds.push(and(eq(circleCommentsTable.isHidden, false), eq(circleCommentsTable.isDeleted, false)));
    if (q) conds.push(like(circleCommentsTable.content, `%${q}%`));
    const where = conds.length ? and(...conds) : undefined;

    const [{ c: total = 0 } = { c: 0 }] = await db.select({ c: sql<number>`count(*)::int` }).from(circleCommentsTable).where(where as any);
    const rows = await db.select().from(circleCommentsTable).where(where as any).orderBy(desc(circleCommentsTable.createdAt)).limit(pageSize).offset((page - 1) * pageSize);

    const userIds = Array.from(new Set(rows.map(r => r.userId)));
    const postIds = Array.from(new Set(rows.map(r => r.postId)));
    const users = userIds.length ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const posts = postIds.length ? await db.select({ id: circlePostsTable.id, title: circlePostsTable.title }).from(circlePostsTable).where(inArray(circlePostsTable.id, postIds)) : [];
    const userMap = new Map(users.map(u => [u.id, u.nickname]));
    const postMap = new Map(posts.map(p => [p.id, p.title]));

    res.json({
      total, page, pageSize,
      comments: rows.map(r => ({
        id: r.id, content: r.content,
        postId: r.postId, postTitle: postMap.get(r.postId) ?? "(已删除帖子)",
        userId: r.userId, userNickname: userMap.get(r.userId) ?? `用户${r.userId}`,
        isHidden: r.isHidden, isDeleted: r.isDeleted,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (e: any) {
    console.error("[admin/comments GET]", e);
    res.status(500).json({ error: "查询失败" });
  }
});

router.post("/admin/comments/:id/hide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circleCommentsTable).set({ isHidden: true }).where(eq(circleCommentsTable.id, id));
  await logAdminAction(req, "comment.hide", "circle_comment", id, req.body?.reason ?? null);
  res.json({ ok: true });
});
router.post("/admin/comments/:id/unhide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circleCommentsTable).set({ isHidden: false }).where(eq(circleCommentsTable.id, id));
  await logAdminAction(req, "comment.unhide", "circle_comment", id, null);
  res.json({ ok: true });
});
router.post("/admin/comments/:id/delete", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circleCommentsTable).set({ isDeleted: true }).where(eq(circleCommentsTable.id, id));
  await logAdminAction(req, "comment.delete", "circle_comment", id, req.body?.reason ?? null);
  res.json({ ok: true });
});

// ─── Media management ─────────────────────────────────────────────────────────
router.get("/admin/media", async (req, res): Promise<void> => {
  try {
    const { status, kind } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
    const pageSize = 30;
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const conds: any[] = [];
    if (status && ["active", "hidden", "deleted"].includes(status)) conds.push(eq(uploadsMediaTable.status, status));
    if (kind && ["image", "video", "file"].includes(kind)) conds.push(eq(uploadsMediaTable.kind, kind));
    const where = conds.length ? and(...conds) : undefined;

    const [totalRow] = await db.select({ c: sql<number>`count(*)::int` }).from(uploadsMediaTable);
    const [todayRow] = await db.select({ c: sql<number>`count(*)::int` }).from(uploadsMediaTable).where(gte(uploadsMediaTable.createdAt, today));
    const kindRows = await db.execute(sql`SELECT kind, count(*)::int AS c, coalesce(sum(size_bytes),0)::bigint AS bytes FROM uploads_media GROUP BY kind`);
    const [sizeRow] = await db.select({ s: sql<string>`coalesce(sum(size_bytes),0)::text` }).from(uploadsMediaTable);
    const largest = await db.select().from(uploadsMediaTable).orderBy(desc(uploadsMediaTable.sizeBytes)).limit(10);

    const rows = await db.select().from(uploadsMediaTable).where(where as any).orderBy(desc(uploadsMediaTable.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    const ownerIds = Array.from(new Set(rows.map(r => r.ownerId).filter(Boolean) as number[]));
    const owners = ownerIds.length ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, ownerIds)) : [];
    const ownerMap = new Map(owners.map(o => [o.id, o.nickname]));

    // 反向查找每个媒体的所属内容
    const mediaIdList = rows.map(r => r.id);
    const assocMap = mediaIdList.length ? await resolveMediaAssociations(mediaIdList) : new Map();

    res.json({
      total: totalRow?.c ?? 0,
      todayCount: todayRow?.c ?? 0,
      totalBytes: Number(sizeRow?.s ?? "0"),
      byKind: (kindRows as any).rows.map((r: any) => ({ kind: r.kind, count: r.c, bytes: Number(r.bytes) })),
      largest: largest.map(r => ({
        id: r.id, mediaUrl: r.mediaUrl, kind: r.kind, sizeBytes: r.sizeBytes,
        ownerId: r.ownerId, ownerNickname: r.ownerId ? (ownerMap.get(r.ownerId) ?? `用户${r.ownerId}`) : "匿名",
        sourcePage: r.sourcePage, status: r.status, createdAt: r.createdAt.toISOString(),
      })),
      page, pageSize, pageTotal: rows.length,
      items: rows.map(r => ({
        id: r.id, mediaKey: r.mediaKey, mediaUrl: r.mediaUrl, kind: r.kind,
        mimeType: r.mimeType, sizeBytes: r.sizeBytes, width: r.width, height: r.height, duration: r.duration,
        ownerId: r.ownerId, ownerNickname: r.ownerId ? (ownerMap.get(r.ownerId) ?? `用户${r.ownerId}`) : "匿名",
        sourcePage: r.sourcePage, status: r.status, createdAt: r.createdAt.toISOString(),
        moderationStatus: r.moderationStatus,
        associations: serializeAssociations(assocMap.get(r.id) ?? []),
      })),
    });
  } catch (e: any) {
    req.log?.error({ err: e }, "admin/media GET failed");
    res.status(500).json({ error: "查询失败" });
  }
});

router.post("/admin/media/:id/hide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(uploadsMediaTable).set({ status: "hidden" }).where(eq(uploadsMediaTable.id, id));
  await logAdminAction(req, "media.hide", "uploads_media", id, req.body?.reason ?? null);
  res.json({ ok: true });
});

router.post("/admin/media/:id/restore", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(uploadsMediaTable).set({ status: "active" }).where(eq(uploadsMediaTable.id, id));
  await logAdminAction(req, "media.restore", "uploads_media", id, null);
  res.json({ ok: true });
});

export default router;
