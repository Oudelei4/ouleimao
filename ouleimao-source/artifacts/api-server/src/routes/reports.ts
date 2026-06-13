import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { sendNotificationEmail } from "../lib/notify";
import {
  reportsTable, usersTable, notificationsTable, uploadsMediaTable,
  conversationsTable, messagesTable, ordersTable, tasksTable,
  servicesTable, resourcesTable, circlePostsTable,
} from "@workspace/db";
import { eq, desc, and, inArray, or } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";

const router: IRouter = Router();

// ────────────────────────────────────────────────────────────────────────────
// 举报对象类型 10 种
// ────────────────────────────────────────────────────────────────────────────
const TARGET_TYPES = [
  "user", "conversation", "message", "task", "service",
  "resource", "circle_post", "circle_comment", "order", "other",
] as const;
type TargetType = (typeof TARGET_TYPES)[number];

// 举报分类 11 种
const REPORT_CATEGORIES = [
  "虚假需求", "恶意砍价", "诱导站外交易", "交付不符", "疑似诈骗",
  "侵权盗用", "色情低俗", "违法违规", "辱骂骚扰", "垃圾广告", "其他",
] as const;

const REPORT_STATUSES = ["pending", "reviewing", "accepted", "resolved", "rejected", "malicious"] as const;
type ReportStatus = (typeof REPORT_STATUSES)[number];

const STATUS_LABEL: Record<ReportStatus, string> = {
  pending: "待处理", reviewing: "处理中",
  accepted: "举报通过", resolved: "举报通过",
  rejected: "举报未通过", malicious: "恶意举报",
};

// ────────────────────────────────────────────────────────────────────────────
// POST /api/reports — 用户提交举报
// ────────────────────────────────────────────────────────────────────────────
router.post("/reports", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const me = req.user!.id;
  const targetType = String(req.body?.targetType ?? "") as TargetType;
  const targetId = parseInt(String(req.body?.targetId ?? "0"), 10);
  const category = String(req.body?.category ?? "").trim();
  const description = String(req.body?.description ?? "").trim();
  const reason = String(req.body?.reason ?? category).trim();
  const conversationIdRaw = req.body?.conversationId;
  const orderIdRaw = req.body?.orderId;
  const mediaRaw = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
  const mediaIds = mediaRaw.map((x: any) => parseInt(String(x), 10)).filter((n: number) => !isNaN(n) && n > 0);

  if (!TARGET_TYPES.includes(targetType as any)) { res.status(400).json({ error: "举报对象类型不合法" }); return; }
  if (!targetId || isNaN(targetId) || targetId <= 0) { res.status(400).json({ error: "举报对象 ID 不合法" }); return; }
  if (!REPORT_CATEGORIES.includes(category as any)) { res.status(400).json({ error: "举报分类不合法" }); return; }
  if (description.length < 5) { res.status(400).json({ error: "详细说明至少 5 个字" }); return; }
  if (description.length > 2000) { res.status(400).json({ error: "详细说明不超过 2000 字" }); return; }

  const conversationId = conversationIdRaw ? parseInt(String(conversationIdRaw), 10) : null;
  const orderId = orderIdRaw ? parseInt(String(orderIdRaw), 10) : null;

  // 媒体素材鉴权
  if (mediaIds.length > 0) {
    const owned = await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, mediaIds));
    if (owned.length !== mediaIds.length || owned.some(m => m.ownerId !== me)) {
      res.status(403).json({ error: "证据素材必须是你自己上传的" }); return;
    }
  }

  // 会话成员校验：conversation/message 类型强制鉴权（不依赖客户端是否传 conversationId）
  let effectiveConversationId: number | null = conversationId;
  if (targetType === "conversation") {
    const convId = conversationId ?? targetId;
    if (!convId) { res.status(400).json({ error: "请提供 conversationId" }); return; }
    if (conversationId && conversationId !== targetId) {
      res.status(400).json({ error: "conversationId 与 targetId 不一致" }); return;
    }
    const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));
    if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
    if (conv.userAId !== me && conv.userBId !== me) {
      res.status(403).json({ error: "非会话成员不能举报该会话" }); return;
    }
    effectiveConversationId = convId;
  } else if (targetType === "message") {
    const [msg] = await db.select().from(messagesTable).where(eq(messagesTable.id, targetId));
    if (!msg) { res.status(404).json({ error: "消息不存在" }); return; }
    if (conversationId && msg.conversationId !== conversationId) {
      res.status(400).json({ error: "消息与会话不匹配" }); return;
    }
    const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, msg.conversationId));
    if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
    if (conv.userAId !== me && conv.userBId !== me) {
      res.status(403).json({ error: "非会话成员不能举报该消息" }); return;
    }
    effectiveConversationId = msg.conversationId;
  }

  const [inserted] = await db.insert(reportsTable).values({
    reporterId: me,
    targetType, targetId,
    category, reason: reason || category, description,
    mediaIds, conversationId: effectiveConversationId, orderId,
    status: "pending",
  }).returning();

  // 通知举报人
  await db.insert(notificationsTable).values({
    userId: me,
    type: "report",
    title: "举报已提交",
    content: `你举报的「${targetType} #${targetId}」(${category}) 已收到，平台会在 24 小时内处理。`,
    relatedId: inserted.id, relatedType: "report",
  }).catch(() => {});

  // 通知所有管理员
  const admins = await db.select().from(usersTable).where(or(eq(usersTable.role, "admin"), eq(usersTable.role, "super_admin")));
  for (const a of admins) {
    await db.insert(notificationsTable).values({
      userId: a.id,
      type: "report",
      title: "[管理员] 新举报待处理",
      content: `${req.user!.nickname ?? me} 举报了 ${targetType} #${targetId}：${category}`,
      relatedId: inserted.id, relatedType: "report",
    }).catch(() => {});
  }

  await logActivity({
    actorUserId: me, action: "report.submit",
    targetType, targetId,
    note: `category=${category} mediaCount=${mediaIds.length}`,
  });

  res.status(201).json({
    id: inserted.id,
    targetType: inserted.targetType, targetId: inserted.targetId,
    category: inserted.category, status: inserted.status,
    createdAt: inserted.createdAt.toISOString(),
  });
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/my/reports — 我的举报记录
// ────────────────────────────────────────────────────────────────────────────
router.get("/my/reports", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const me = req.user!.id;
  const items = await db.select().from(reportsTable)
    .where(eq(reportsTable.reporterId, me))
    .orderBy(desc(reportsTable.createdAt));
  res.json({
    total: items.length,
    list: items.map(r => ({
      id: r.id, targetType: r.targetType, targetId: r.targetId,
      category: r.category, description: r.description,
      status: r.status, statusLabel: STATUS_LABEL[r.status as ReportStatus] ?? r.status,
      mediaCount: r.mediaIds.length,
      adminNote: r.adminNote, handledAt: r.handledAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/admin/reports — 管理员列表（requireAdmin 由全局 /admin 中间件保护）
// ────────────────────────────────────────────────────────────────────────────
router.get("/admin/reports", async (req: AuthedRequest, res): Promise<void> => {
  const status = req.query?.status ? String(req.query.status) : "";
  let items = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt));
  if (status && REPORT_STATUSES.includes(status as ReportStatus)) {
    items = items.filter(r => r.status === status);
  }

  // enrich reporter + target preview
  const reporterIds = Array.from(new Set(items.map(r => r.reporterId)));
  const reporters = reporterIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, reporterIds))
    : [];
  const reporterMap = new Map(reporters.map(u => [u.id, u]));

  const result = await Promise.all(items.map(async r => {
    const reporter = reporterMap.get(r.reporterId);
    let targetPreview = "";
    let targetLink = "";
    try {
      if (r.targetType === "user") {
        const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.targetId));
        targetPreview = u?.nickname ?? `user#${r.targetId}`;
        if (u?.status === "banned") targetPreview += "【已封禁】";
        targetLink = `/profile/${r.targetId}`;
      } else if (r.targetType === "task") {
        const [t] = await db.select().from(tasksTable).where(eq(tasksTable.id, r.targetId));
        targetPreview = t?.title ?? `task#${r.targetId}`;
        if (t?.isDeleted) targetPreview += "【已删除】";
        else if (t?.isHidden) targetPreview += "【已隐藏】";
        targetLink = `/tasks/${r.targetId}`;
      } else if (r.targetType === "service") {
        const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, r.targetId));
        targetPreview = s?.title ?? `service#${r.targetId}`;
        if (s?.isDeleted) targetPreview += "【已删除】";
        else if (s?.isHidden) targetPreview += "【已隐藏】";
        targetLink = `/services/${r.targetId}`;
      } else if (r.targetType === "resource") {
        const [s] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, r.targetId));
        targetPreview = s?.title ?? `resource#${r.targetId}`;
        if (s?.isDeleted) targetPreview += "【已删除】";
        else if (s?.isHidden) targetPreview += "【已隐藏】";
        targetLink = `/resources/${r.targetId}`;
      } else if (r.targetType === "circle_post") {
        const [p] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, r.targetId));
        targetPreview = p?.title ?? p?.content?.slice(0, 30) ?? `post#${r.targetId}`;
        if (p?.isDeleted) targetPreview += "【已删除】";
        else if (p?.isHidden) targetPreview += "【已隐藏】";
        targetLink = `/circle/${r.targetId}`;
      } else if (r.targetType === "order") {
        const [o] = await db.select().from(ordersTable).where(eq(ordersTable.id, r.targetId));
        targetPreview = `订单 #${r.targetId} ¥${o?.amount ?? 0}`;
        targetLink = `/orders/${r.targetId}`;
      } else if (r.targetType === "conversation") {
        targetPreview = `会话 #${r.targetId}`;
        targetLink = `/messages/${r.targetId}`;
      } else if (r.targetType === "message") {
        targetPreview = `消息 #${r.targetId}`;
        targetLink = r.conversationId ? `/messages/${r.conversationId}` : "";
      } else {
        targetPreview = `${r.targetType}#${r.targetId}`;
      }
    } catch { /* swallow */ }

    return {
      id: r.id,
      reporterId: r.reporterId,
      reporterNickname: reporter?.nickname ?? `user#${r.reporterId}`,
      reporterAvatar: reporter?.avatar ?? null,
      targetType: r.targetType, targetId: r.targetId,
      targetPreview, targetLink,
      category: r.category, reason: r.reason, description: r.description,
      mediaIds: r.mediaIds, mediaCount: r.mediaIds.length,
      conversationId: r.conversationId, orderId: r.orderId,
      status: r.status, statusLabel: STATUS_LABEL[r.status as ReportStatus] ?? r.status,
      adminNote: r.adminNote, handledBy: r.handledBy,
      handledAt: r.handledAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }));

  res.json(result);
});

// GET /api/admin/reports/:id —— 单条详情（含证据 URL）
router.get("/admin/reports/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [r] = await db.select().from(reportsTable).where(eq(reportsTable.id, id));
  if (!r) { res.status(404).json({ error: "举报记录不存在" }); return; }
  const [reporter] = await db.select().from(usersTable).where(eq(usersTable.id, r.reporterId));
  const media = r.mediaIds.length > 0
    ? await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, r.mediaIds))
    : [];
  res.json({
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    handledAt: r.handledAt?.toISOString() ?? null,
    reporterNickname: reporter?.nickname,
    media: media.map(m => ({ id: m.id, kind: m.kind, mediaUrl: m.mediaUrl, mediaKey: m.mediaKey })),
  });
});

// POST /api/admin/reports/:id/action —— 后台处理动作
router.post("/admin/reports/:id/action", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const action = String(req.body?.action ?? "") as ReportStatus;
  const note = String(req.body?.note ?? "").slice(0, 500);
  if (!REPORT_STATUSES.includes(action)) { res.status(400).json({ error: "未知操作" }); return; }

  const [r] = await db.select().from(reportsTable).where(eq(reportsTable.id, id));
  if (!r) { res.status(404).json({ error: "举报记录不存在" }); return; }

  const now = new Date();
  const isTerminal = action === "accepted" || action === "resolved" || action === "rejected" || action === "malicious";
  const [updated] = await db.update(reportsTable).set({
    status: action,
    adminNote: note || r.adminNote,
    handledBy: isTerminal ? req.user!.id : r.handledBy,
    handledAt: isTerminal ? now : r.handledAt,
    updatedAt: now,
  }).where(eq(reportsTable.id, id)).returning();

  // 通知举报人
  await db.insert(notificationsTable).values({
    userId: r.reporterId,
    type: "report",
    title: `举报已${STATUS_LABEL[action]}`,
    content: `你举报的「${r.targetType} #${r.targetId}」(${r.category}) 已被平台标记为「${STATUS_LABEL[action]}」${note ? `：${note}` : "。"}`,
    relatedId: id, relatedType: "report",
  }).catch(() => {});
  sendNotificationEmail(r.reporterId, {
    subject: `【欧雷猫】举报已${STATUS_LABEL[action]}`,
    title: `你的举报已${STATUS_LABEL[action]}`,
    body: `你举报的「${r.targetType} #${r.targetId}」(${r.category}) 已被平台处理，状态：「${STATUS_LABEL[action]}」${note ? `。处理说明：${note}` : "。"}`,
    ctaPath: `/my/reports`,
    ctaText: "查看举报记录",
  });

  await logActivity({
    actorUserId: req.user!.id, action: `report.${action}`,
    targetType: "report", targetId: id,
    note: note.slice(0, 200),
  });

  const { logAdminAction } = await import("../lib/audit");
  await logAdminAction(req, `report.${action}`, "report", id, note || null, {
    before: { status: r.status, adminNote: r.adminNote },
    after: { status: action, adminNote: note || r.adminNote },
    reason: note || null,
  });

  res.json({ ok: true, status: updated.status, statusLabel: STATUS_LABEL[updated.status as ReportStatus] });
});

// ────────────────────────────────────────────────────────────────────────────
// POST /api/orders/:id/dispute —— 经典订单发起纠纷
// ────────────────────────────────────────────────────────────────────────────
const DISPUTE_CATEGORIES = [
  "未按约定交付", "交付内容无法使用", "交付内容与描述不符", "超时未交付",
  "买家恶意拒收", "服务方要求站外交易", "双方协商退款", "其他",
] as const;

router.post("/orders/:id/dispute", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const category = String(req.body?.category ?? "").trim();
  const detail = String(req.body?.detail ?? "").trim();
  const mediaRaw = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
  const mediaIds = mediaRaw.map((x: any) => parseInt(String(x), 10)).filter((n: number) => !isNaN(n) && n > 0);

  if (!DISPUTE_CATEGORIES.includes(category as any)) { res.status(400).json({ error: "纠纷分类不合法" }); return; }
  if (detail.length < 5) { res.status(400).json({ error: "说明至少 5 个字" }); return; }

  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) { res.status(404).json({ error: "订单不存在" }); return; }
  if (order.buyerId !== me && order.sellerId !== me) {
    res.status(403).json({ error: "只有订单买卖双方可以发起纠纷" }); return;
  }
  if (order.status === "仲裁中") {
    res.status(409).json({ error: "该订单已在仲裁中" }); return;
  }
  if (order.status === "已完成" || order.status === "已取消") {
    res.status(409).json({ error: `订单已「${order.status}」，无法再发起纠纷` }); return;
  }

  if (mediaIds.length > 0) {
    const owned = await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, mediaIds));
    if (owned.length !== mediaIds.length || owned.some(m => m.ownerId !== me)) {
      res.status(403).json({ error: "证据素材必须是你自己上传的" }); return;
    }
  }

  await db.update(ordersTable).set({ status: "仲裁中" }).where(eq(ordersTable.id, id));

  // 写一条 report 记录便于后台聚合
  await db.insert(reportsTable).values({
    reporterId: me,
    targetType: "order", targetId: id,
    category, reason: category,
    description: detail, mediaIds, orderId: id,
    status: "pending",
  });

  // 通知另一方
  const otherId = order.buyerId === me ? order.sellerId : order.buyerId;
  await db.insert(notificationsTable).values({
    userId: otherId,
    type: "order",
    title: "订单纠纷已发起",
    content: `${req.user!.nickname ?? "对方"} 对订单 #${id} 发起了纠纷：${category}。平台会介入仲裁，请尽快查看。`,
    relatedId: id, relatedType: "order",
  }).catch(() => {});

  // 通知管理员
  const admins = await db.select().from(usersTable).where(or(eq(usersTable.role, "admin"), eq(usersTable.role, "super_admin")));
  for (const a of admins) {
    await db.insert(notificationsTable).values({
      userId: a.id,
      type: "report",
      title: "[管理员] 新订单纠纷",
      content: `订单 #${id}：${category}（${req.user!.nickname ?? me} 发起）`,
      relatedId: id, relatedType: "order",
    }).catch(() => {});
  }

  await logActivity({
    actorUserId: me, action: "order.dispute",
    targetType: "order", targetId: id,
    note: `category=${category}`,
  });

  res.json({ ok: true, status: "仲裁中" });
});

export default router;
