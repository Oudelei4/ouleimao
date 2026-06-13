import { Router, type IRouter } from "express";
import { db, creatorBoostSubmissionsTable, usersTable } from "@workspace/db";
import { eq, desc, and, gte } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { logAdminAction } from "../lib/audit";
import { sanitizeOwnedMediaIds, expandMediaIds } from "./storage";
import { creatorBoostLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

const ALLOWED_PLATFORMS = ["抖音", "小红书", "快手", "其他"];
const ALLOWED_STATUS = ["pending", "approved", "rejected", "paid", "void"];
const STATUS_LABEL: Record<string, string> = {
  pending: "待审核", approved: "已通过", rejected: "未通过", paid: "已发放", void: "作废",
};

function isHttpUrl(s: string): boolean {
  try { const u = new URL(s); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; }
}

router.post("/creator-boost/submissions", requireAuth as any, creatorBoostLimiter, async (req: AuthedRequest, res): Promise<void> => {
  const { platform, postUrl, likesCount, accountName, mediaIds, contact, note } = req.body || {};
  if (!platform || !ALLOWED_PLATFORMS.includes(String(platform))) {
    res.status(400).json({ error: "请选择有效的发布平台" }); return;
  }
  // V7.6-B5: 表单简化 — postUrl / likesCount / accountName 改为可选；如填了 postUrl 才校验格式
  if (postUrl && !isHttpUrl(String(postUrl))) {
    res.status(400).json({ error: "如填写作品链接，必须以 http:// 或 https:// 开头" }); return;
  }
  let likes = 0;
  if (likesCount !== undefined && likesCount !== null && String(likesCount).trim() !== "") {
    const n = Number(likesCount);
    if (!Number.isInteger(n) || n < 0) {
      res.status(400).json({ error: "当前点赞数必须是非负整数" }); return;
    }
    likes = n;
  }
  // V7.6-B5: 最小载荷约束 — 必须至少有 链接 / 截图 / 备注 / 账号 之一，避免空投稿污染审核队列
  const hasAnyContent =
    (postUrl && String(postUrl).trim().length > 0) ||
    (Array.isArray(mediaIds) && mediaIds.length > 0) ||
    (note && String(note).trim().length > 0) ||
    (accountName && String(accountName).trim().length > 0);
  if (!hasAnyContent) {
    res.status(400).json({ error: "请至少填写作品链接、平台账号、上传截图或填写说明中的一项" }); return;
  }

  // V7.6-B6: DB 兜底每日 2 条（内存限频已在中间件 creatorBoostLimiter）
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await db.select().from(creatorBoostSubmissionsTable)
    .where(and(
      eq(creatorBoostSubmissionsTable.userId, req.user!.id),
      gte(creatorBoostSubmissionsTable.createdAt, since),
    ));
  if (recent.length >= 2) {
    res.status(429).json({ error: "每日最多提交 2 条投稿，请明天再来" }); return;
  }
  const risk = checkPublishTexts(note, accountName);
  if (!risk.ok) { res.status(400).json({ error: risk.reason }); return; }

  const cleanMediaIds = await sanitizeOwnedMediaIds(mediaIds, req.user!.id, 6);

  const acct = accountName ? String(accountName).trim().slice(0, 80) : "";
  const [row] = await db.insert(creatorBoostSubmissionsTable).values({
    userId: req.user!.id,
    platform: String(platform),
    postUrl: postUrl ? String(postUrl).slice(0, 500) : "",
    likesCount: likes,
    accountName: acct,
    mediaIds: cleanMediaIds,
    contact: contact ? String(contact).slice(0, 100) : null,
    note: note ? String(note).slice(0, 500) : null,
  }).returning();

  await logActivity({
    actorUserId: req.user!.id,
    action: "creator_boost.submit",
    targetType: "creator_boost_submission",
    targetId: row.id,
    note: `${platform} · ${likes}赞 · ${acct.slice(0, 30)}`,
  });

  res.status(201).json({
    id: row.id, status: row.status, createdAt: row.createdAt.toISOString(),
  });
});

router.get("/creator-boost/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(creatorBoostSubmissionsTable)
    .where(eq(creatorBoostSubmissionsTable.userId, req.user!.id))
    .orderBy(desc(creatorBoostSubmissionsTable.createdAt));
  const out = await Promise.all(rows.map(async r => ({
    id: r.id, platform: r.platform, postUrl: r.postUrl, likesCount: r.likesCount,
    accountName: r.accountName, contact: r.contact, note: r.note,
    status: r.status, statusLabel: STATUS_LABEL[r.status] ?? r.status,
    adminNote: r.adminNote, rewardAmount: r.rewardAmount,
    media: await expandMediaIds(r.mediaIds),
    createdAt: r.createdAt.toISOString(),
    paidAt: r.paidAt?.toISOString() ?? null,
  })));
  res.json(out);
});

// admin 路径 — 由 routes/index.ts 全局 requireAdmin 守卫，这里再加一层显式 requireAdmin 防御
router.get("/admin/creator-boost/submissions", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  let rows = await db.select().from(creatorBoostSubmissionsTable)
    .orderBy(desc(creatorBoostSubmissionsTable.createdAt));
  if (status && ALLOWED_STATUS.includes(status)) rows = rows.filter(r => r.status === status);
  const out = await Promise.all(rows.map(async r => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.userId));
    return {
      id: r.id, userId: r.userId,
      userNickname: u?.nickname ?? "未知用户",
      platform: r.platform, postUrl: r.postUrl, likesCount: r.likesCount,
      accountName: r.accountName, contact: r.contact, note: r.note,
      status: r.status, statusLabel: STATUS_LABEL[r.status] ?? r.status,
      adminNote: r.adminNote, rewardAmount: r.rewardAmount,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      paidAt: r.paidAt?.toISOString() ?? null,
      media: await expandMediaIds(r.mediaIds),
      createdAt: r.createdAt.toISOString(),
    };
  }));
  res.json(out);
});

router.patch("/admin/creator-boost/submissions/:id", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "无效的投稿 ID" }); return; }
  const { status, adminNote, rewardAmount } = req.body || {};
  const patch: any = { updatedAt: new Date() };
  if (status) {
    if (!ALLOWED_STATUS.includes(status)) { res.status(400).json({ error: "无效的审核状态" }); return; }
    patch.status = status;
    patch.reviewedBy = req.user!.id;
    patch.reviewedAt = new Date();
    if (status === "paid") patch.paidAt = new Date();
  }
  if (typeof adminNote === "string") patch.adminNote = adminNote.slice(0, 500);
  if (rewardAmount !== undefined) {
    const n = Number(rewardAmount);
    if (!Number.isInteger(n) || n < 0) { res.status(400).json({ error: "奖励金额必须是非负整数" }); return; }
    patch.rewardAmount = n;
  }
  const [updated] = await db.update(creatorBoostSubmissionsTable)
    .set(patch).where(eq(creatorBoostSubmissionsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "投稿不存在" }); return; }
  await logAdminAction(req, "creator_boost.review", "creator_boost_submission", id,
    `状态→${status ?? "（未变）"}; 备注→${(adminNote ?? "").slice(0, 60)}`);
  res.json({ ok: true, status: updated.status, statusLabel: STATUS_LABEL[updated.status] ?? updated.status });
});

export default router;
