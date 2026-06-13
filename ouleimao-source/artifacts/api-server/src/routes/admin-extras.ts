// V7.6-C1.1: 后台只读补齐 — applications / works-showcase / notifications / cards(legacy)
// 所有路由全部走 /admin 前缀，已由 routes/index.ts 的 requireAdmin 守卫
import { Router, type IRouter } from "express";
import { db, applicationsTable, tasksTable, usersTable, worksShowcaseTable, notificationsTable, systemConfigTable } from "@workspace/db";
import { desc, eq, sql, and, or, isNotNull } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

function parseLimit(v: any, def = 50, max = 200): number {
  const n = parseInt(String(v ?? def), 10);
  if (isNaN(n) || n <= 0) return def;
  return Math.min(n, max);
}

// 1. 方案 / 报价记录（含已撤回 / 已删除，便于审计）
router.get("/admin/applications", async (req, res): Promise<void> => {
  const limit = parseLimit(req.query.limit, 50);
  const status = req.query.status ? String(req.query.status) : undefined;
  const where = status ? eq(applicationsTable.status, status) : undefined;
  const rows = await db
    .select({
      id: applicationsTable.id,
      taskId: applicationsTable.taskId,
      taskTitle: tasksTable.title,
      applicantId: applicationsTable.applicantId,
      applicantNickname: usersTable.nickname,
      quoteAmount: applicationsTable.quoteAmount,
      period: applicationsTable.period,
      status: applicationsTable.status,
      interestStatus: applicationsTable.interestStatus,
      createdAt: applicationsTable.createdAt,
    })
    .from(applicationsTable)
    .leftJoin(tasksTable, eq(applicationsTable.taskId, tasksTable.id))
    .leftJoin(usersTable, eq(applicationsTable.applicantId, usersTable.id))
    .where(where as any)
    .orderBy(desc(applicationsTable.createdAt))
    .limit(limit);
  res.json({ items: rows.map(r => ({ ...r, createdAt: r.createdAt?.toISOString() ?? null })), total: rows.length });
});

// 2. 作品橱窗
router.get("/admin/works-showcase", async (req, res): Promise<void> => {
  const limit = parseLimit(req.query.limit, 50);
  const rows = await db
    .select({
      id: worksShowcaseTable.id,
      userId: worksShowcaseTable.userId,
      authorNickname: usersTable.nickname,
      title: worksShowcaseTable.title,
      workType: worksShowcaseTable.workType,
      description: worksShowcaseTable.description,
      mediaIds: worksShowcaseTable.mediaIds,
      isHidden: worksShowcaseTable.isHidden,
      visibility: worksShowcaseTable.visibility,
      createdAt: worksShowcaseTable.createdAt,
    })
    .from(worksShowcaseTable)
    .leftJoin(usersTable, eq(worksShowcaseTable.userId, usersTable.id))
    .orderBy(desc(worksShowcaseTable.createdAt))
    .limit(limit);
  res.json({
    items: rows.map(r => ({
      ...r,
      mediaCount: Array.isArray(r.mediaIds) ? r.mediaIds.length : 0,
      createdAt: r.createdAt?.toISOString() ?? null,
    })),
    total: rows.length,
  });
});

// 3. 系统通知发送记录
router.get("/admin/notifications", async (req, res): Promise<void> => {
  const limit = parseLimit(req.query.limit, 100);
  const userId = req.query.userId ? parseInt(String(req.query.userId), 10) : undefined;
  const where = userId && !isNaN(userId) ? eq(notificationsTable.userId, userId) : undefined;
  const rows = await db
    .select({
      id: notificationsTable.id,
      userId: notificationsTable.userId,
      userNickname: usersTable.nickname,
      type: notificationsTable.type,
      title: notificationsTable.title,
      content: notificationsTable.content,
      isRead: notificationsTable.isRead,
      relatedId: notificationsTable.relatedId,
      relatedType: notificationsTable.relatedType,
      createdAt: notificationsTable.createdAt,
    })
    .from(notificationsTable)
    .leftJoin(usersTable, eq(notificationsTable.userId, usersTable.id))
    .where(where as any)
    .orderBy(desc(notificationsTable.createdAt))
    .limit(limit);
  res.json({ items: rows.map(r => ({ ...r, createdAt: r.createdAt?.toISOString() ?? null })), total: rows.length });
});

// 4. 历史创作者资料（旧"接单名片"兼容只读，不再作为主功能）
// 平台没有独立 creator_cards 表 — 接单名片历史数据合并到 users（含 skills/aiTools/bio）
router.get("/admin/cards", async (req, res): Promise<void> => {
  const limit = parseLimit(req.query.limit, 50);
  const rows = await db
    .select({
      id: usersTable.id,
      nickname: usersTable.nickname,
      avatar: usersTable.avatar,
      bio: usersTable.bio,
      skills: usersTable.skills,
      aiTools: usersTable.aiTools,
      acceptStatus: usersTable.acceptStatus,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .where(or(isNotNull(usersTable.bio), isNotNull(usersTable.skills)))
    .orderBy(desc(usersTable.id))
    .limit(limit);
  res.json({
    items: rows.map(r => ({ ...r, createdAt: r.createdAt?.toISOString() ?? null })),
    total: rows.length,
    notice: "历史创作者资料（旧接单名片数据，只读兼容，已不作为用户侧主功能）",
  });
});

// ────────────────────────────────────────────────────────────────────────────
// 平台设置（V7.8-D1: 持久化到 system_config DB 表，替代内存存储）
// ────────────────────────────────────────────────────────────────────────────
const SETTINGS_KEY = "platform_settings";
const DEFAULT_PLATFORM_SETTINGS = {
  platformName: "欧雷猫",
  platformSlogan: "让「有 AI 需求的人」和「会 AI 的创作者」互相找到对方",
  contactEmail: "1766058797@qq.com",
  announcementText: "",
  showAnnouncement: false,
  allowGuestSubmit: false,
  allowProviderApply: true,
  maintenanceMode: false,
  maxBudget: "99999",
  minBudget: "1",
  depositPolicy: "optional",
  // 结算配置（真实生效，当结算系统上线后读取）
  platformFeeRate: 10,         // 万分之，10 = 0.10%，0 = 免服务费
  settleWaitDays: 7,           // 订单完成后等待 N 天再结算（冷却期）
  autoSettleEnabled: false,    // true = 系统自动生成结算单并推进；false = 全手动
  // 履约周期配置（V7.8-K1，真实生效）
  deliveryDays: 7,             // 付款成功后的默认制作周期（天）
  confirmWindowDays: 3,        // 服务方交付后买家确认期（天），超时自动确认
};

async function loadPlatformSettings(): Promise<typeof DEFAULT_PLATFORM_SETTINGS> {
  try {
    const [row] = await db.select().from(systemConfigTable).where(eq(systemConfigTable.key, SETTINGS_KEY));
    if (row) return { ...DEFAULT_PLATFORM_SETTINGS, ...(row.value as any) };
  } catch (_) {}
  return { ...DEFAULT_PLATFORM_SETTINGS };
}

router.get("/admin/platform-settings", async (_req, res): Promise<void> => {
  const settings = await loadPlatformSettings();
  res.json({
    ...settings,
    _notice: "配置项已保存到数据库；重启服务后仍保留。当前配置已保存；未接自动结算的项目仅作为规则展示，不会自动扣费。",
  });
});

router.post("/admin/platform-settings", async (req: AuthedRequest, res): Promise<void> => {
  const body = req.body ?? {};
  const current = await loadPlatformSettings();
  const allowed = Object.keys(DEFAULT_PLATFORM_SETTINGS) as (keyof typeof DEFAULT_PLATFORM_SETTINGS)[];
  const next = { ...current };
  for (const k of allowed) {
    if (k in body) (next as any)[k] = body[k];
  }
  await db.insert(systemConfigTable).values({
    key: SETTINGS_KEY,
    value: next,
    updatedBy: req.user?.id ?? null,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: systemConfigTable.key,
    set: { value: next, updatedBy: req.user?.id ?? null, updatedAt: new Date() },
  });
  await logAdminAction(req, "platform_settings.update", "system_config", 0, JSON.stringify(next).slice(0, 200));
  res.json({ ok: true, settings: next, _notice: "配置项已保存到数据库，暂未参与自动结算。" });
});

export default router;
