import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  paymentOrdersTable, conversationsTable, messagesTable, usersTable,
  uploadsMediaTable, userActivityLogsTable, paymentAttemptsTable, tasksTable,
  reportsTable, settlementsTable, reviewsTable,
} from "@workspace/db";
import { eq, or, desc, inArray, sql, and, isNull, isNotNull, lt } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { logAdminAction } from "../lib/audit";
import { createNotification, notifyWithEmail } from "../lib/notify";
import {
  getChannelGlobalStatus, createPaymentForOrder, getWechatStatus, getAlipayStatus,
  isPaymentEnabled, isAlipayEnabled, isWechatPayEnabled, getPaymentMode,
} from "../lib/payments";
import { alipayTradeQuery } from "../lib/payments/alipay";
import { wechatTradeQuery } from "../lib/payments/wechat";
import { markWechatOrderPaid } from "../lib/payments/wechat-paid";
import { autoCreateSettlement, loadConfig } from "../lib/settlement-util";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const REFUND_REASON_VALUES = ["未交付", "交付不完整", "交付延期", "质量不达标", "与约定不符", "其他"] as const;

async function enrich(po: typeof paymentOrdersTable.$inferSelect) {
  const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, po.buyerId));
  const [provider] = await db.select().from(usersTable).where(eq(usersTable.id, po.providerId));
  // V7.8-D1.1: 履约保障快照（从关联 task 读取，不扣款）
  const task = po.taskId
    ? await db.select({ guaranteeRequirement: tasksTable.guaranteeRequirement }).from(tasksTable).where(eq(tasksTable.id, po.taskId)).then(r => r[0] ?? null)
    : null;
  return {
    ...po,
    amountYuan: (po.amountCents / 100).toFixed(2),
    buyerNickname: buyer?.nickname ?? "买家",
    buyerAvatar: buyer?.avatar ?? null,
    providerNickname: provider?.nickname ?? "服务方",
    providerAvatar: provider?.avatar ?? null,
    taskGuaranteeRequirement: (task?.guaranteeRequirement ?? "none") as string,
    paidAt: po.paidAt?.toISOString() ?? null,
    confirmedAt: po.confirmedAt?.toISOString() ?? null,
    releasedAt: po.releasedAt?.toISOString() ?? null,
    refundedAt: po.refundedAt?.toISOString() ?? null,
    deliveredAt: po.deliveredAt?.toISOString() ?? null,
    deliveryDeadlineAt: po.deliveryDeadlineAt?.toISOString() ?? null,
    confirmDeadlineAt: po.confirmDeadlineAt?.toISOString() ?? null,
    autoConfirmedAt: po.autoConfirmedAt?.toISOString() ?? null,
    createdAt: po.createdAt.toISOString(),
    updatedAt: po.updatedAt.toISOString(),
  };
}

// ────────────────────────────────────────────────────────────────────────────
// 内部工具：从私聊 quote/stage_plan 消息生成待付款订单（被 messages.confirm 调用）
// ────────────────────────────────────────────────────────────────────────────
export async function createPaymentOrderFromMessage(opts: {
  conversationId: number;
  message: typeof messagesTable.$inferSelect;
  buyerId: number;
  providerId: number;
  conversation: typeof conversationsTable.$inferSelect;
}): Promise<{ order: typeof paymentOrdersTable.$inferSelect; reused: boolean } | null> {
  const { conversationId, message, buyerId, providerId, conversation } = opts;
  // 幂等：同 sourceMessageId 已生成过则不重复
  const existing = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.sourceMessageId, message.id));
  if (existing.length > 0) return { order: existing[0]!, reused: true };

  const payload: any = message.payload ?? message.quoteData ?? {};
  let amountCents = 0;
  let title = "待付款订单";
  let deliverables = "";
  let deadlineNote = "";
  let revisionsNote = "";

  if (message.type === "quote") {
    if (payload.amountIsNegotiable) {
      // 面议无法生成订单
      return null;
    }
    amountCents = Math.round(Number(payload.amount ?? 0) * 100);
    title = `报价订单 · ${payload.deliverables?.slice(0, 30) ?? "私聊确认"}`;
    deliverables = String(payload.deliverables ?? "");
    deadlineNote = payload.daysIsNegotiable ? "周期可协商" : `${payload.days ?? "-"} 天交付`;
    revisionsNote = `${payload.revisions ?? 2} 次免费修改`;
  } else if (message.type === "stage_plan") {
    const stages: any[] = Array.isArray(payload.stages) ? payload.stages : [];
    const total = stages.reduce((a, x) => a + (Number(x.amount) || 0), 0);
    if (total <= 0) return null;
    amountCents = Math.round(total * 100);
    title = `阶段方案订单 · 共 ${stages.length} 阶段`;
    deliverables = stages.map((s, i) => `${i + 1}. ${s.deliverables}`).join("\n");
    deadlineNote = stages.map(s => s.period).filter(Boolean).join(" → ");
    revisionsNote = "按阶段验收";
  } else {
    return null;
  }

  if (amountCents <= 0) return null;

  // 并发幂等：唯一索引兜底，DO NOTHING + 二次查询
  const inserted = await db.insert(paymentOrdersTable).values({
    orderIntentId: null,
    conversationId,
    sourceMessageId: message.id,
    sourceType: message.type,
    buyerId, providerId,
    taskId: conversation.relatedTaskId ?? null,
    title,
    amountCents,
    platformFeeCents: 0,
    providerAmountCents: amountCents,
    paymentStatus: "unpaid",
    escrowStatus: "not_started",
    settlementStatus: "not_started",
    refundStatus: "none",
    paymentChannel: "none",
    isMockPayment: false,
    deliverables, deadlineNote, revisionsNote,
    payloadSnapshot: payload,
  }).onConflictDoNothing({ target: paymentOrdersTable.sourceMessageId }).returning();

  if (inserted.length === 0) {
    // 并发竞争：另一个请求已插入，回查返回（不重复发通知）
    const [exists] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.sourceMessageId, message.id));
    return exists ? { order: exists, reused: true } : null;
  }
  const created = inserted[0]!;

  await notifyWithEmail(
    { userId: buyerId, type: "order", title: "已生成待付款订单", content: `《${title}》（¥${(amountCents / 100).toFixed(2)}）已生成，请前往付款。`, relatedId: created.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】待付款订单已生成", title: "待付款订单已生成", body: `您已确认方案，订单《${title}》（¥${(amountCents / 100).toFixed(2)}）等待您完成付款，服务方即可开始制作。`, ctaPath: `/orders/${created.id}`, ctaText: "立即付款" },
  );
  await notifyWithEmail(
    { userId: providerId, type: "order", title: "你的方案已被选中", content: `《${title}》买家确认了你的方案（¥${(amountCents / 100).toFixed(2)}），请等待买家付款。`, relatedId: created.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】你的方案已被选中", title: "你的方案已被选中！", body: `买家已选择了你的方案并生成订单，订单标题：《${title}》，金额 ¥${(amountCents / 100).toFixed(2)}。买家付款后你将收到通知，届时按约定开始制作即可。`, ctaPath: `/orders/${created.id}`, ctaText: "查看订单" },
  );

  await logActivity({
    actorUserId: buyerId, action: "payment_order.create_from_message",
    targetType: "payment_order", targetId: created.id,
    note: `from msg #${message.id} (${message.type}) amountCents=${amountCents}`,
  });

  return { order: created, reused: false };
}

// ────────────────────────────────────────────────────────────────────────────
// 我的支付订单（买家或服务方）
// ────────────────────────────────────────────────────────────────────────────
router.get("/payment-orders/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const items = await db.select().from(paymentOrdersTable)
    .where(or(eq(paymentOrdersTable.buyerId, uid), eq(paymentOrdersTable.providerId, uid)))
    .orderBy(desc(paymentOrdersTable.createdAt));

  const releasedBuyerIds = items
    .filter(po => po.buyerId === uid && po.escrowStatus === "released")
    .map(po => po.id);

  const reviewedOrderIds = new Set<number>();
  if (releasedBuyerIds.length > 0) {
    const reviews = await db.select({ orderId: reviewsTable.orderId })
      .from(reviewsTable)
      .where(and(
        inArray(reviewsTable.orderId, releasedBuyerIds),
        eq(reviewsTable.reviewerId, uid),
      ));
    reviews.forEach(r => reviewedOrderIds.add(r.orderId));
  }

  const enriched = await Promise.all(items.map(enrich));
  res.json(enriched.map(po => ({
    ...po,
    hasReview: po.buyerId === uid && po.escrowStatus === "released"
      ? reviewedOrderIds.has(po.id)
      : undefined,
  })));
});

router.get("/payment-orders/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
  if (!isAdmin && po.buyerId !== req.user!.id && po.providerId !== req.user!.id) {
    res.status(403).json({ error: "无权查看" }); return;
  }
  res.json(await enrich(po));
});

// ────────────────────────────────────────────────────────────────────────────
// V7.7-B7: 服务方：开始制作（not_started → working）
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/start-work", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.providerId !== me) { res.status(403).json({ error: "只有服务方可以开始制作" }); return; }
  if (po.paymentStatus !== "paid") { res.status(409).json({ error: "订单尚未付款，无法开始制作" }); return; }
  if (po.escrowStatus !== "not_started") {
    res.status(409).json({ error: `当前状态「${po.escrowStatus}」不允许开始制作（需为 not_started）` }); return;
  }
  const now = new Date();
  const config = await loadConfig();
  const baseMs = po.paidAt ? po.paidAt.getTime() : now.getTime();
  const deliveryDeadlineAt = new Date(baseMs + config.deliveryDays * 24 * 60 * 60 * 1000);
  const [updated] = await db.update(paymentOrdersTable).set({
    escrowStatus: "working", updatedAt: now,
    deliveryDeadlineAt: po.deliveryDeadlineAt ?? deliveryDeadlineAt,
  }).where(eq(paymentOrdersTable.id, id)).returning();
  await notifyWithEmail(
    { userId: po.buyerId, type: "order", title: "服务方已开始制作", content: `订单《${po.title}》服务方已开始制作，请等待交付。约定交付截止：${deliveryDeadlineAt.toLocaleDateString("zh-CN")}。`, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】服务方已开始制作", title: "服务方已开始制作", body: `您的订单《${po.title}》服务方已确认并开始制作，约定交付截止：${deliveryDeadlineAt.toLocaleDateString("zh-CN")}，交付完成后您将收到邮件提醒。`, ctaPath: `/orders/${id}`, ctaText: "查看订单" },
  );
  await logActivity({
    actorUserId: me, action: "payment_order.start_work",
    targetType: "payment_order", targetId: id, note: `start-work deliveryDeadline=${deliveryDeadlineAt.toISOString()}`,
  });
  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// V7.7-B7: 服务方：已交付（working → delivered）
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/deliver", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.providerId !== me) { res.status(403).json({ error: "只有服务方可以提交交付" }); return; }
  if (po.paymentStatus !== "paid") { res.status(409).json({ error: "订单尚未付款，无法提交交付" }); return; }
  if (po.escrowStatus !== "working") {
    res.status(409).json({ error: `当前状态「${po.escrowStatus}」不允许提交交付（需为 working）` }); return;
  }
  const now = new Date();
  const config = await loadConfig();
  const confirmDeadlineAt = new Date(now.getTime() + config.confirmWindowDays * 24 * 60 * 60 * 1000);
  const [updated] = await db.update(paymentOrdersTable).set({
    escrowStatus: "delivered", updatedAt: now,
    deliveredAt: po.deliveredAt ?? now,
    confirmDeadlineAt: po.confirmDeadlineAt ?? confirmDeadlineAt,
  }).where(eq(paymentOrdersTable.id, id)).returning();
  const confirmDateStr = confirmDeadlineAt.toLocaleDateString("zh-CN");
  await notifyWithEmail(
    { userId: po.buyerId, type: "order", title: "服务方已完成交付，请验收", content: `订单《${po.title}》服务方已提交交付，请验收后确认收货。如 ${confirmDateStr} 前未处理，系统将自动确认完成。`, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】服务方已交付，请验收", title: "服务方已完成交付，请验收", body: `订单《${po.title}》服务方已提交交付成果，请登录平台查看并完成验收。如 ${confirmDateStr} 前未处理，系统将自动确认完成。`, ctaPath: `/orders/${id}`, ctaText: "查看交付结果" },
  );
  await logActivity({
    actorUserId: me, action: "payment_order.deliver",
    targetType: "payment_order", targetId: id, note: "deliver",
  });
  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// V7.8-K: 用户端报告订单问题（买家/服务方均可），进入 disputed 状态
// ────────────────────────────────────────────────────────────────────────────
const ISSUE_CATEGORIES_BUYER = ["服务方未开始制作", "服务方逾期未交付", "交付内容不符合要求", "要求取消退款", "其他问题"];
const ISSUE_CATEGORIES_PROVIDER = ["买家长期不确认", "买家要求不合理修改", "买家恶意拒收", "买家申请退款但我不同意", "其他问题"];
const ALL_ISSUE_CATEGORIES = new Set([...ISSUE_CATEGORIES_BUYER, ...ISSUE_CATEGORIES_PROVIDER]);

router.post("/payment-orders/:id/report-issue", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const category = String(req.body?.category ?? "");
  const detail = String(req.body?.detail ?? "").trim();
  if (!ALL_ISSUE_CATEGORIES.has(category)) { res.status(400).json({ error: "请选择有效的问题类型" }); return; }
  if (detail.length < 5) { res.status(400).json({ error: "问题描述不能少于5字" }); return; }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.buyerId !== me && po.providerId !== me) { res.status(403).json({ error: "无权操作" }); return; }
  if (po.paymentStatus !== "paid") { res.status(409).json({ error: "只有已付款订单可以报告问题" }); return; }
  if (po.escrowStatus === "released" || po.escrowStatus === "refunded") {
    res.status(409).json({ error: "订单已完成或已退款，无法报告问题" }); return;
  }
  const now = new Date();
  const isBuyer = po.buyerId === me;
  const otherUserId = isBuyer ? po.providerId : po.buyerId;
  const roleLabel = isBuyer ? "买家" : "服务方";
  const [updated] = await db.update(paymentOrdersTable).set({
    escrowStatus: "disputed", updatedAt: now,
  }).where(eq(paymentOrdersTable.id, id)).returning();
  await db.insert(reportsTable).values({
    reporterId: me,
    targetType: "payment_order",
    targetId: id,
    category: "订单纠纷",
    reason: category,
    description: detail.slice(0, 1000),
    status: "pending",
  });
  await notifyWithEmail(
    { userId: otherUserId, type: "order", title: "对方已报告订单问题", content: `订单《${po.title}》${roleLabel}反映了问题：${category}，订单已暂停，请关注平台通知。`, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】订单存在问题，请关注", title: "对方已报告订单问题", body: `订单《${po.title}》${roleLabel}反映了问题，订单已暂停等待处理。请登录平台查看详情并配合处理。`, ctaPath: `/orders/${id}`, ctaText: "查看订单" },
  );
  // V7.8-K1: 发起人自己也收到确认通知
  await createNotification({
    userId: me,
    type: "order",
    title: "已提交订单问题",
    content: `你已提交订单问题「${category}」，平台将介入处理，请留意后续通知。`,
    relatedId: id,
    relatedType: "payment_order",
  });
  await logActivity({
    actorUserId: me, action: "payment_order.report_issue",
    targetType: "payment_order", targetId: id,
    note: `[${roleLabel}] ${category}: ${detail.slice(0, 200)}`,
  });
  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// 买家：确认收货（强提示，前端二次确认）
// V7.7-B7: 必须 escrowStatus=delivered 才允许；mock 订单保持兼容
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/confirm-received", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.buyerId !== me) { res.status(403).json({ error: "只有买家可以确认收货" }); return; }
  if (po.paymentStatus !== "paid") {
    res.status(409).json({ error: "订单尚未付款，无法确认收货" });
    return;
  }
  if (po.escrowStatus === "released" || po.escrowStatus === "refunded") {
    res.status(409).json({ error: `已${po.escrowStatus === "released" ? "确认收货" : "退款"}，不可重复操作` }); return;
  }
  // V7.7-B7: 真实支付订单必须经过 delivered 状态才能确认收货
  if (!po.isMockPayment && po.escrowStatus !== "delivered") {
    res.status(409).json({ error: "服务方尚未提交交付，请等待服务方完成制作后再确认收货" }); return;
  }

  const now = new Date();
  const [updated] = await db.update(paymentOrdersTable).set({
    escrowStatus: po.isMockPayment ? "released" : "released",
    settlementStatus: "pending",
    confirmedAt: now,
    releasedAt: now,
    updatedAt: now,
    adminNote: po.isMockPayment ? "(mock_released) 内测模拟放款" : po.adminNote,
  }).where(eq(paymentOrdersTable.id, id)).returning();

  await notifyWithEmail(
    { userId: po.providerId, type: "order", title: "买家已确认收货", content: `订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已确认，进入结算流程。`, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】买家已确认收货", title: "买家已确认收货", body: `恭喜！订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已完成验收确认，订单已进入结算流程。感谢您的优质服务！`, ctaPath: `/orders/${id}`, ctaText: "查看订单" },
  );

  await logActivity({
    actorUserId: me, action: "payment_order.confirm_received",
    targetType: "payment_order", targetId: id,
    note: po.isMockPayment ? "mock confirm-received" : "confirm-received",
  });

  // 自动生成结算记录（幂等，非阻塞失败）
  try {
    await autoCreateSettlement(id, {
      amountCents: po.amountCents,
      providerId: po.providerId,
      buyerId: po.buyerId,
      releasedAt: now,
    });
  } catch (e) {
    req.log.error({ err: e, orderId: id }, "auto-create settlement failed (non-fatal)");
  }

  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// 买家：申请退款 / 仲裁
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/refund-request", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const reason = String(req.body?.reason ?? "").trim();
  const detail = String(req.body?.detail ?? "").trim();
  const evidenceRaw = Array.isArray(req.body?.evidenceMediaIds) ? req.body.evidenceMediaIds : [];
  const evidenceMediaIds = evidenceRaw.map((x: any) => parseInt(String(x), 10)).filter((n: number) => !isNaN(n) && n > 0);

  if (!REFUND_REASON_VALUES.includes(reason as any)) { res.status(400).json({ error: "原因分类不合法" }); return; }
  if (detail.length < 5) { res.status(400).json({ error: "详细说明至少 5 字" }); return; }

  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.buyerId !== me) { res.status(403).json({ error: "只有买家可以申请退款" }); return; }
  if (po.refundStatus === "requested" || po.refundStatus === "approved" || po.refundStatus === "refunded") {
    res.status(409).json({ error: `当前退款状态「${po.refundStatus}」不可重复申请` }); return;
  }
  // 状态守卫：paid + (not_started|holding|working|delivered|released|disputed) 均允许申请退款
  // not_started/working/delivered = 支付后各交付阶段，均允许买家发起退款
  if (po.paymentStatus !== "paid") {
    res.status(409).json({ error: "未付款的订单不能申请退款，请直接取消订单" }); return;
  }
  if (!["not_started", "holding", "working", "delivered", "released", "disputed"].includes(po.escrowStatus)) {
    res.status(409).json({ error: `当前服务状态「${po.escrowStatus}」不允许申请退款` }); return;
  }

  if (evidenceMediaIds.length > 0) {
    const owned = await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, evidenceMediaIds));
    const bad = owned.find(m => m.ownerId !== me);
    if (bad || owned.length !== evidenceMediaIds.length) {
      res.status(403).json({ error: "证据素材必须是你自己上传的" }); return;
    }
  }

  const now = new Date();
  const [updated] = await db.update(paymentOrdersTable).set({
    refundStatus: "requested",
    escrowStatus: "disputed",
    refundReason: reason, refundDetail: detail,
    refundEvidenceMediaIds: evidenceMediaIds,
    updatedAt: now,
  }).where(eq(paymentOrdersTable.id, id)).returning();

  await notifyWithEmail(
    { userId: po.providerId, type: "order", title: "买家申请了退款 / 仲裁", content: `订单《${po.title}》：${reason}。请尽快登录平台处理。`, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】买家申请退款/仲裁，请处理", title: "买家申请了退款 / 仲裁", body: `订单《${po.title}》买家发起退款申请，原因：${reason}。请尽快登录平台查看详情并与买家沟通，管理员也会介入协助处理。`, ctaPath: `/orders/${id}`, ctaText: "立即处理" },
  );
  // 通知所有管理员
  const admins = await db.select().from(usersTable);
  for (const a of admins) {
    if (a.role === "admin" || a.role === "super_admin") {
      await createNotification({
        userId: a.id, type: "message.new",
        title: "[管理员] 新退款申请",
        content: `订单 #${id} ${po.title}：${reason}`,
        relatedId: id, relatedType: "payment_order",
      });
    }
  }

  await logActivity({
    actorUserId: me, action: "payment_order.refund_request",
    targetType: "payment_order", targetId: id,
    note: `reason=${reason} evidenceCount=${evidenceMediaIds.length}`,
  });

  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// 管理员：内测模拟付款（明确 mock 标记）
// ────────────────────────────────────────────────────────────────────────────
router.post("/admin/payment-orders/:id/mock-pay", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.paymentStatus !== "unpaid") {
    res.status(409).json({ error: `当前状态「${po.paymentStatus}」无法标记为模拟付款` }); return;
  }
  const now = new Date();
  const mockTrade = `MOCK-${Date.now()}-${id}`;
  // V7.8-K1: mock-pay 也同步写 deliveryDeadlineAt（幂等：已有则不覆盖）
  const mockConfig = await loadConfig();
  const mockDeliveryDeadlineAt = po.deliveryDeadlineAt ?? new Date(now.getTime() + mockConfig.deliveryDays * 24 * 60 * 60 * 1000);
  const [updated] = await db.update(paymentOrdersTable).set({
    paymentStatus: "paid",
    escrowStatus: "holding",
    paymentChannel: "mock",
    isMockPayment: true,
    tradeNo: mockTrade,
    outTradeNo: mockTrade,
    paidAt: now,
    deliveryDeadlineAt: mockDeliveryDeadlineAt,
    updatedAt: now,
    adminNote: `(mock_paid) 管理员 ${req.user!.nickname ?? me} 标记内测模拟付款`,
  }).where(eq(paymentOrdersTable.id, id)).returning();

  await createNotification({
    userId: po.buyerId, type: "order",
    title: "[模拟] 付款已记录",
    content: `订单《${po.title}》已被管理员标记为模拟付款，非真实付款，资金未发生流动。`,
    relatedId: id, relatedType: "payment_order",
  });
  await createNotification({
    userId: po.providerId, type: "order",
    title: "[模拟] 买家已付款",
    content: `订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）管理员已标记模拟付款，请按约定准备交付。`,
    relatedId: id, relatedType: "payment_order",
  });

  await logActivity({
    actorUserId: me, action: "payment_order.mock_pay",
    targetType: "payment_order", targetId: id,
    note: `mock paid amountCents=${po.amountCents}`,
  });
  await logAdminAction(req, "payment_order.mock_pay", "payment_order", id, `amountCents=${po.amountCents}`, {
    before: { paymentStatus: po.paymentStatus, escrowStatus: po.escrowStatus },
    after: { paymentStatus: "paid", escrowStatus: "holding", isMockPayment: true },
  });

  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// 管理员：处理退款 / 仲裁
// action: processing | approve | reject | resolved
// ────────────────────────────────────────────────────────────────────────────
router.post("/admin/payment-orders/:id/refund-action", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const action = String(req.body?.action ?? "");
  const note = String(req.body?.note ?? "").slice(0, 500);
  if (!["processing", "approve", "reject", "resolved", "hold_settlement", "support_buyer", "support_provider", "require_negotiation", "close_dispute"].includes(action)) {
    res.status(400).json({ error: "未知操作" }); return;
  }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }

  const now = new Date();
  const patch: any = { updatedAt: now, adminNote: `${po.adminNote ?? ""}\n[${action}] ${req.user!.nickname ?? "admin"}: ${note || "-"}`.slice(-2000) };
  let buyerMsg = ""; let providerMsg = "";

  if (action === "processing") {
    patch.escrowStatus = "disputed";
    buyerMsg = providerMsg = `订单 ${po.title} 退款申请已进入处理中。`;
  } else if (action === "approve") {
    // 终态：approved → 直接推进到 refunded（mock 立即闭环；real 暂记，待真实通道上线后会同步资金）
    patch.refundStatus = "refunded";
    patch.escrowStatus = "refunded";
    patch.paymentStatus = po.isMockPayment ? "refunded" : po.paymentStatus;
    patch.refundedAt = now;
    buyerMsg = `[${po.isMockPayment ? "模拟" : "已批准"}] 退款已批准并标记为已退款。${po.isMockPayment ? "当前为模拟付款记录，无真实资金流动。" : "真实退款将在支付通道接入后由系统统一回账。"}`;
    providerMsg = `订单《${po.title}》退款已被管理员批准。${po.isMockPayment ? "（模拟付款，无真实资金流动）" : ""}`;
  } else if (action === "reject") {
    patch.refundStatus = "rejected";
    // 退款驳回后回落到 not_started（服务继续），不使用 holding
    patch.escrowStatus = "not_started";
    buyerMsg = `订单 ${po.title} 退款申请被驳回。理由：${note || "未填写"}`;
    providerMsg = `订单 ${po.title} 退款申请已被驳回。`;
  } else if (action === "resolved") {
    patch.refundStatus = "none";
    // 仲裁完成回落到 not_started（服务继续），不使用 holding
    patch.escrowStatus = "not_started";
    buyerMsg = providerMsg = `订单 ${po.title} 退款 / 仲裁已协商完成。`;
  } else if (action === "hold_settlement") {
    // 暂缓结算：冻结已有结算单（若存在）
    await db.update(settlementsTable).set({
      status: "held",
      failReason: `纠纷处理中，结算已暂缓。备注：${note || "-"}`,
      updatedAt: now,
    }).where(eq(settlementsTable.orderId, id));
    patch.adminNote = `${po.adminNote ?? ""}\n[hold_settlement] ${note || "-"}`.slice(-2000);
    buyerMsg = providerMsg = `订单《${po.title}》结算已暂缓，等待平台处理纠纷。`;
  } else if (action === "support_buyer") {
    // 裁决支持买家：退款申请进入 approved 态，订单保持 disputed
    patch.refundStatus = "approved";
    patch.escrowStatus = "disputed";
    buyerMsg = `平台裁决支持买家。${note || "请等待退款处理。"}`;
    providerMsg = `订单《${po.title}》平台裁决支持买家。${note || ""}`;
  } else if (action === "support_provider") {
    // 裁决支持服务方：驳回退款，订单回正常流程
    patch.refundStatus = "rejected";
    patch.escrowStatus = "not_started";
    buyerMsg = `订单《${po.title}》平台裁决支持服务方，退款申请已驳回。${note || ""}`;
    providerMsg = `平台裁决支持您，订单恢复正常流程。${note || ""}`;
  } else if (action === "require_negotiation") {
    // 要求双方继续协商
    patch.escrowStatus = "disputed";
    buyerMsg = providerMsg = `平台要求双方继续协商解决。${note || "请在私信中友好沟通。"}`;
  } else if (action === "close_dispute") {
    // 关闭纠纷，订单回正常流程
    patch.escrowStatus = "not_started";
    patch.refundStatus = "none";
    buyerMsg = providerMsg = `订单纠纷已关闭。${note || "订单恢复正常流程。"}`;
  }

  const [updated] = await db.update(paymentOrdersTable).set(patch).where(eq(paymentOrdersTable.id, id)).returning();

  await notifyWithEmail(
    { userId: po.buyerId, type: "order", title: "退款 / 仲裁状态变更", content: buyerMsg, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】退款/仲裁状态变更", title: "退款 / 仲裁状态变更", body: buyerMsg, ctaPath: `/orders/${id}`, ctaText: "查看订单" },
  );
  await notifyWithEmail(
    { userId: po.providerId, type: "order", title: "退款 / 仲裁状态变更", content: providerMsg, relatedId: id, relatedType: "payment_order" },
    { subject: "【欧雷猫】退款/仲裁状态变更", title: "退款 / 仲裁状态变更", body: providerMsg, ctaPath: `/orders/${id}`, ctaText: "查看订单" },
  );

  await logActivity({
    actorUserId: req.user!.id, action: `payment_order.refund_${action}`,
    targetType: "payment_order", targetId: id, note,
  });
  await logAdminAction(req, `payment_order.refund_${action}`, "payment_order", id, note || null, {
    before: { refundStatus: po.refundStatus, escrowStatus: po.escrowStatus },
    after: { refundStatus: patch.refundStatus ?? po.refundStatus, escrowStatus: patch.escrowStatus ?? po.escrowStatus },
    reason: note || null,
  });

  res.json(await enrich(updated));
});

// 管理员订单列表（V8.3-E3：分页）
router.get("/admin/payment-orders", async (req: AuthedRequest, res): Promise<void> => {
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const rawPageSize = parseInt(String(req.query.pageSize ?? "20"), 10);
  const pageSize = Math.min(100, Math.max(1, isNaN(rawPageSize) ? 20 : rawPageSize));
  const statusFilter = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;

  const conds: any[] = [];
  if (statusFilter) conds.push(eq(paymentOrdersTable.paymentStatus, statusFilter as any));
  const where = conds.length ? and(...conds) : undefined;

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(paymentOrdersTable).where(where as any);
  const rows = await db.select().from(paymentOrdersTable).where(where as any).orderBy(desc(paymentOrdersTable.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
  const items = await Promise.all(rows.map(enrich));

  res.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

// 管理员单条订单详情（含 payment_attempts 时间线）
router.get("/admin/payment-orders/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }

  const attempts = await db
    .select()
    .from(paymentAttemptsTable)
    .where(eq(paymentAttemptsTable.paymentOrderId, id))
    .orderBy(desc(paymentAttemptsTable.createdAt));

  const [buyer] = await db.select({ nickname: usersTable.nickname, handle: usersTable.handle })
    .from(usersTable).where(eq(usersTable.id, po.buyerId));
  const [seller] = await db.select({ nickname: usersTable.nickname, handle: usersTable.handle })
    .from(usersTable).where(eq(usersTable.id, po.providerId));

  const enriched = await enrich(po);
  res.json({
    ...enriched,
    buyerNickname: buyer?.nickname ?? `user#${po.buyerId}`,
    buyerHandle: buyer?.handle ?? null,
    sellerNickname: seller?.nickname ?? `user#${po.providerId}`,
    sellerHandle: seller?.handle ?? null,
    paymentAttempts: attempts.map(a => ({
      id: a.id,
      channel: a.channel,
      outTradeNo: a.outTradeNo,
      thirdPartyTradeNo: a.thirdPartyTradeNo,
      status: a.status,
      amountCents: a.amountCents,
      amountYuan: (a.amountCents / 100).toFixed(2),
      rawNotify: a.rawNotify,
      rawQuery: a.rawQuery,
      paidAt: a.paidAt?.toISOString() ?? null,
      closedAt: a.closedAt?.toISOString() ?? null,
      lastQueriedAt: a.lastQueriedAt?.toISOString() ?? null,
      createdAt: a.createdAt.toISOString(),
    })),
  });
});

// 管理员标记异常
router.post("/admin/payment-orders/:id/flag", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const note = String(req.body?.note ?? "").slice(0, 500);
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  const [updated] = await db.update(paymentOrdersTable).set({
    adminNote: `${po.adminNote ?? ""}\n[flagged] ${req.user!.nickname ?? "admin"}: ${note || "-"}`.slice(-2000),
    updatedAt: new Date(),
  }).where(eq(paymentOrdersTable.id, id)).returning();
  await logActivity({ actorUserId: req.user!.id, action: "payment_order.flag", targetType: "payment_order", targetId: id, note });
  res.json(await enrich(updated));
});

// ────────────────────────────────────────────────────────────────────────────
// V7.5-B1: 公开通道状态（前端 /orders/:id/pay 用，不含任何密钥）
// ────────────────────────────────────────────────────────────────────────────
router.get("/payment/channel-status", (_req, res): void => {
  res.json(getChannelGlobalStatus());
});

// ────────────────────────────────────────────────────────────────────────────
// V7.7-B5: 内部工具 — 将支付成功结果写入 attempt + order（全幂等）
// attempt 为 null 时只更新 order（兼容 B4 之前的历史订单）
// ────────────────────────────────────────────────────────────────────────────
async function markOrderPaid(
  po:          typeof paymentOrdersTable.$inferSelect,
  attempt:     typeof paymentAttemptsTable.$inferSelect | null,
  tradeNo:     string,
  totalAmount: string,
  rawData:     Record<string, unknown>,
): Promise<boolean> {
  if (po.paymentStatus === "paid") return false; // 幂等
  const notifyAmount = parseFloat(totalAmount);
  const expectedAmount = po.amountCents / 100;
  if (isNaN(notifyAmount) || Math.abs(notifyAmount - expectedAmount) > 0.005) return false;
  const now = new Date();
  // V7.8-K1: 付款时写 deliveryDeadlineAt（幂等：已有则不覆盖）
  const config = await loadConfig();
  const deliveryDeadlineAt = po.deliveryDeadlineAt ?? new Date(now.getTime() + config.deliveryDays * 24 * 60 * 60 * 1000);
  // 更新 attempt
  if (attempt && attempt.status !== "paid") {
    await db.update(paymentAttemptsTable).set({
      status: "paid",
      thirdPartyTradeNo: tradeNo,
      rawQuery: rawData,
      paidAt: now,
      lastQueriedAt: now,
    }).where(eq(paymentAttemptsTable.id, attempt.id));
  }
  // 更新 order
  await db.update(paymentOrdersTable).set({
    paymentStatus: "paid",
    escrowStatus: "not_started",
    paymentChannel: "alipay",
    tradeNo,
    outTradeNo: attempt ? attempt.outTradeNo : po.outTradeNo,
    paidAt: now,
    deliveryDeadlineAt,
    updatedAt: now,
    isMockPayment: false,
    payloadSnapshot: rawData,
  }).where(eq(paymentOrdersTable.id, po.id));
  // 通知（只在首次调用时发）
  await notifyWithEmail(
    { userId: po.buyerId, type: "order", title: "支付成功", content: `订单《${po.title}》支付成功（¥${(po.amountCents / 100).toFixed(2)}），等待服务方开始制作。`, relatedId: po.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】订单支付成功", title: "支付成功，等待服务方开始", body: `您的订单《${po.title}》已支付成功（¥${(po.amountCents / 100).toFixed(2)}），服务方将尽快开始制作，完成后会通知您验收。`, ctaPath: `/orders/${po.id}`, ctaText: "查看订单" },
  );
  await notifyWithEmail(
    { userId: po.providerId, type: "order", title: "买家已付款，请开始交付", content: `订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已付款，请按约定开始交付。`, relatedId: po.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】买家已付款，请开始制作", title: "买家已付款，请按约定开始交付", body: `好消息！订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已完成支付，请尽快登录平台点击「开始制作」，并按约定时间完成交付。`, ctaPath: `/orders/${po.id}`, ctaText: "立即处理" },
  );
  await logActivity({
    actorUserId: po.buyerId, action: "payment.alipay.paid",
    targetType: "payment_order", targetId: po.id,
    note: `tradeNo=${tradeNo} outTradeNo=${attempt?.outTradeNo ?? po.outTradeNo} amount=${totalAmount}`,
  });
  return true;
}

// ────────────────────────────────────────────────────────────────────────────
// V7.7-B4: 买家主动查单并同步状态（pay-result 页面进入时调用）
// POST /api/payment-orders/:id/sync-payment
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/sync-payment", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ ok: false, error: "无效 id" }); return; }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ ok: false, error: "订单不存在" }); return; }
  const uid = req.user!.id;
  if (po.buyerId !== uid && po.providerId !== uid) {
    res.status(403).json({ ok: false, error: "无权查看" }); return;
  }
  if (po.paymentStatus === "paid") {
    res.json({ ok: true, synced: false, alreadyPaid: true, paymentStatus: "paid", escrowStatus: po.escrowStatus });
    return;
  }
  // V7.7-B5: 从 payment_attempts 找最新的 attempt（主路径，不依赖 outTradeNo 字段）
  const attempts = await db.select().from(paymentAttemptsTable)
    .where(eq(paymentAttemptsTable.paymentOrderId, id))
    .orderBy(desc(paymentAttemptsTable.id))
    .limit(10);

  // 优先 pending/created，否则取最新
  const activeAttempt = attempts.find(a => a.status === "pending" || a.status === "created")
    ?? attempts[0] ?? null;

  // 查单 outTradeNo：attempt 优先，否则用 po.outTradeNo 兜底（兼容 B5 前历史订单）
  const queryOtn = activeAttempt?.outTradeNo ?? po.outTradeNo;
  if (!queryOtn) {
    res.json({ ok: true, synced: false, paymentStatus: po.paymentStatus, tradeStatus: null });
    return;
  }

  const qr = await alipayTradeQuery(queryOtn);

  // 查单失败时，尝试其他 attempt（处理 TRADE_NOT_EXIST 多 attempt 场景）
  if (!qr.ok) {
    for (const fb of attempts.filter(a => a.outTradeNo !== queryOtn)) {
      const fqr = await alipayTradeQuery(fb.outTradeNo);
      if (fqr.ok && (fqr.tradeStatus === "TRADE_SUCCESS" || fqr.tradeStatus === "TRADE_FINISHED")) {
        const changed = await markOrderPaid(po, fb, fqr.tradeNo!, fqr.totalAmount!, fqr.rawResponse ?? {});
        res.json({ ok: true, synced: changed, alreadyPaid: !changed, paymentStatus: "paid", escrowStatus: "not_started", tradeStatus: fqr.tradeStatus });
        return;
      }
    }
    res.json({ ok: false, synced: false, error: qr.error, paymentStatus: po.paymentStatus });
    return;
  }

  if (qr.tradeStatus === "TRADE_SUCCESS" || qr.tradeStatus === "TRADE_FINISHED") {
    const changed = await markOrderPaid(po, activeAttempt, qr.tradeNo!, qr.totalAmount!, qr.rawResponse ?? {});
    res.json({ ok: true, synced: changed, alreadyPaid: !changed, paymentStatus: "paid", escrowStatus: "not_started", tradeStatus: qr.tradeStatus });
    return;
  }

  if (qr.tradeStatus === "TRADE_CLOSED" && activeAttempt && activeAttempt.status !== "closed") {
    await db.update(paymentAttemptsTable).set({
      status: "closed", closedAt: new Date(), lastQueriedAt: new Date(), rawQuery: qr.rawResponse ?? null,
    }).where(eq(paymentAttemptsTable.id, activeAttempt.id));
  } else if (activeAttempt && qr.tradeStatus === "WAIT_BUYER_PAY" && activeAttempt.status === "created") {
    await db.update(paymentAttemptsTable).set({ status: "pending", lastQueriedAt: new Date() })
      .where(eq(paymentAttemptsTable.id, activeAttempt.id));
  }

  res.json({ ok: true, synced: false, paymentStatus: po.paymentStatus, tradeStatus: qr.tradeStatus });
});

// V7.7-B5: create-payment — 每次下单写 payment_attempts 行，不覆盖历史 outTradeNo
// 规则：pending attempt 存在时先查单；WAIT_BUYER_PAY 复用旧 payUrl；
//       TRADE_CLOSED 才允许新建 attempt
// ────────────────────────────────────────────────────────────────────────────
router.post("/payment-orders/:id/create-payment", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ ok: false, code: "INVALID_ID", error: "无效订单 id" }); return; }
  const channel = String((req.body as any)?.channel ?? "").toLowerCase();
  if (!["wechat", "alipay"].includes(channel)) {
    res.status(400).json({ ok: false, code: "INVALID_CHANNEL", error: "不支持的支付通道" }); return;
  }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ ok: false, code: "ORDER_NOT_FOUND", error: "订单不存在" }); return; }
  if (po.buyerId !== req.user!.id) {
    res.status(403).json({ ok: false, code: "NOT_BUYER", error: "仅买家可发起支付" }); return;
  }
  if (po.paymentStatus === "paid") {
    res.status(400).json({ ok: false, code: "ALREADY_PAID", message: "订单已付款，请刷新页面" }); return;
  }
  if (po.paymentStatus !== "unpaid" && po.paymentStatus !== "pending") {
    res.status(400).json({ ok: false, code: "ORDER_NOT_UNPAID", error: `订单状态「${po.paymentStatus}」不可发起支付` }); return;
  }
  if (po.amountCents <= 0) {
    res.status(400).json({ ok: false, code: "INVALID_AMOUNT", error: "订单金额异常" }); return;
  }

  // V8.3-I: 渠道级早拒（防御纵深）。渠道独立开关关闭时，连「复用旧 attempt / 查单」都不做，
  // 彻底拒绝该渠道发起任何新支付；notify 异步回调是独立路由，不受此影响。
  if (channel === "alipay" && !isAlipayEnabled()) {
    res.status(503).json({ ok: false, code: "ALIPAY_DISABLED", message: "支付宝通道暂时维护中，请改用微信支付。" });
    return;
  }
  if (channel === "wechat" && !isWechatPayEnabled()) {
    res.status(503).json({ ok: false, code: "WECHAT_PAY_DISABLED", message: "微信支付通道尚未启用，请稍后再试。" });
    return;
  }

  // V7.8-J: 24 小时未付款超时保护
  const PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;
  const paymentDeadline = new Date(po.createdAt.getTime() + PAYMENT_WINDOW_MS);
  if (new Date() > paymentDeadline) {
    await db.update(paymentOrdersTable)
      .set({ paymentStatus: "cancelled", updatedAt: new Date() } as any)
      .where(eq(paymentOrdersTable.id, id));
    res.status(400).json({
      ok: false, code: "ORDER_EXPIRED",
      error: "订单已超过 24 小时未付款，已自动取消。如需继续，请在私聊中重新协商报价。",
    });
    return;
  }

  // V7.7-B5: 查现有 pending/created attempt，防止重复生成
  const existingAttempts = await db.select().from(paymentAttemptsTable)
    .where(and(eq(paymentAttemptsTable.paymentOrderId, id), eq(paymentAttemptsTable.channel, channel)))
    .orderBy(desc(paymentAttemptsTable.id))
    .limit(5);

  const pendingAttempt = existingAttempts.find(a => a.status === "pending" || a.status === "created") ?? null;

  if (pendingAttempt && channel === "alipay") {
    // 先主动查单，防止用户已付款但系统未感知
    const qr = await alipayTradeQuery(pendingAttempt.outTradeNo);
    if (qr.ok) {
      if (qr.tradeStatus === "TRADE_SUCCESS" || qr.tradeStatus === "TRADE_FINISHED") {
        await markOrderPaid(po, pendingAttempt, qr.tradeNo!, qr.totalAmount!, qr.rawResponse ?? {});
        res.status(400).json({ ok: false, code: "ALREADY_PAID", message: "支付已成功！请刷新页面查看订单状态。" });
        return;
      }
      if (qr.tradeStatus === "WAIT_BUYER_PAY") {
        // 复用原 payUrl，不重新生成（防重复扣款核心逻辑）
        await db.update(paymentAttemptsTable).set({ lastQueriedAt: new Date() })
          .where(eq(paymentAttemptsTable.id, pendingAttempt.id));
        res.json({ ok: true, code: "REUSED_ATTEMPT", message: "当前支付进行中，请完成付款",
          payUrl: pendingAttempt.payUrl ?? null,
          outTradeNo: pendingAttempt.outTradeNo,
          paymentAttemptId: pendingAttempt.id,
          amountCents: po.amountCents,
          mode: "wap_pay_url" });
        return;
      }
      if (qr.tradeStatus === "TRADE_CLOSED") {
        // 旧 attempt 已关闭，标记并允许新建
        await db.update(paymentAttemptsTable).set({
          status: "closed", closedAt: new Date(), lastQueriedAt: new Date(), rawQuery: qr.rawResponse ?? null,
        }).where(eq(paymentAttemptsTable.id, pendingAttempt.id));
        // fall through to create new attempt
      }
      // 其他状态（如查单失败）：fall through 允许新建
    }
    // 查单网络失败时：复用旧 payUrl 更安全
    if (pendingAttempt.payUrl) {
      res.json({ ok: true, code: "REUSED_ATTEMPT_FALLBACK", message: "请继续完成支付", payUrl: pendingAttempt.payUrl });
      return;
    }
  }

  // V8.3-C: 微信 pending attempt 复用逻辑（查单走 wechatTradeQuery，二维码 code_url 存于 payUrl 列）
  if (pendingAttempt && channel === "wechat") {
    const wq = await wechatTradeQuery(pendingAttempt.outTradeNo);
    if (wq.ok) {
      if (wq.tradeState === "SUCCESS") {
        const mr = await markWechatOrderPaid(po, pendingAttempt, {
          transactionId: wq.transactionId ?? "",
          amountTotalCents: wq.amountTotalCents ?? NaN,
          successTime: wq.successTime ?? null,
          raw: wq.raw ?? {},
        });
        if (mr.status === "amount_mismatch") {
          res.status(400).json({ ok: false, code: "AMOUNT_MISMATCH", message: "支付金额与订单不符，请联系平台客服核实。" });
          return;
        }
        res.status(400).json({ ok: false, code: "ALREADY_PAID", message: "支付已成功！请刷新页面查看订单状态。" });
        return;
      }
      if (wq.tradeState === "NOTPAY" || wq.tradeState === "USERPAYING") {
        // 复用原 code_url，不重新下单（防重复扣款）；微信 code_url 有效期约 2 小时
        await db.update(paymentAttemptsTable).set({ lastQueriedAt: new Date() })
          .where(eq(paymentAttemptsTable.id, pendingAttempt.id));
        res.json({ ok: true, code: "REUSED_ATTEMPT", message: "当前支付进行中，请扫码完成付款",
          qrCodeUrl: pendingAttempt.payUrl ?? null,
          payUrl: pendingAttempt.payUrl ?? null,
          outTradeNo: pendingAttempt.outTradeNo,
          paymentAttemptId: pendingAttempt.id,
          amountCents: po.amountCents,
          mode: "wechat_native" });
        return;
      }
      if (wq.tradeState === "CLOSED" || wq.tradeState === "REVOKED" || wq.tradeState === "PAYERROR") {
        await db.update(paymentAttemptsTable).set({
          status: "closed", closedAt: new Date(), lastQueriedAt: new Date(), rawQuery: wq.raw ?? null,
        }).where(eq(paymentAttemptsTable.id, pendingAttempt.id));
        // fall through to create new attempt
      }
      // 其他状态：fall through 允许新建
    }
    // 查单网络失败时：复用旧二维码更安全
    if (pendingAttempt.payUrl) {
      res.json({ ok: true, code: "REUSED_ATTEMPT_FALLBACK", message: "请继续扫码完成支付",
        qrCodeUrl: pendingAttempt.payUrl, payUrl: pendingAttempt.payUrl, mode: "wechat_native" });
      return;
    }
  }

  // 创建新的支付订单
  const result = await createPaymentForOrder(channel as "wechat" | "alipay", {
    orderId: po.id, channel: channel as any, amountCents: po.amountCents,
    buyerId: po.buyerId, providerId: po.providerId, title: po.title,
  });

  let newAttemptId: number | null = null;
  if (result.ok && result.thirdPartyOrderNo) {
    // 写入 payment_attempts（不再覆盖旧记录），returning() 取新行 ID
    const [inserted] = await db.insert(paymentAttemptsTable).values({
      paymentOrderId: po.id,
      channel: channel as "alipay" | "wechat",
      outTradeNo: result.thirdPartyOrderNo,
      amountCents: po.amountCents,
      status: "created",
      // 支付宝存 payUrl；微信存 code_url（二维码内容）于同一列，供复用与查单
      payUrl: result.payUrl ?? result.qrCodeUrl ?? null,
    }).onConflictDoNothing().returning();
    newAttemptId = inserted?.id ?? null;

    // 同步更新 payment_orders 的 outTradeNo（最新一次 attempt，供历史兼容）
    await db.update(paymentOrdersTable).set({
      paymentStatus: "pending",
      outTradeNo: result.thirdPartyOrderNo,
      paymentChannel: channel as "alipay" | "wechat",
      updatedAt: new Date(),
    }).where(eq(paymentOrdersTable.id, po.id));
  }

  await logActivity({
    actorUserId: req.user!.id, action: "payment.create_attempt",
    targetType: "payment_order", targetId: po.id,
    note: `channel=${channel} mode=${getPaymentMode()} enabled=${isPaymentEnabled()} code=${result.code} outTradeNo=${result.thirdPartyOrderNo ?? "-"}`,
  });

  const isConfigCode = result.code === "PAYMENT_DISABLED"
    || result.code === "ALIPAY_DISABLED"
    || result.code === "WECHAT_PAY_DISABLED"
    || result.code === "PAYMENT_CONFIG_INCOMPLETE"
    || result.code === "WECHAT_PAY_CONFIG_INCOMPLETE";
  const httpStatus = result.ok ? 200 : isConfigCode ? 503 : 400;
  res.status(httpStatus).json({
    ok: result.ok, code: result.code, message: result.message,
    payUrl: result.payUrl ?? null,
    qrCodeUrl: result.qrCodeUrl ?? null,
    outTradeNo: result.thirdPartyOrderNo ?? null,
    paymentAttemptId: newAttemptId,
    amountCents: result.ok ? po.amountCents : null,
    mode: result.ok ? (channel === "wechat" ? "wechat_native" : "wap_pay_url") : null,
  });
});

// ────────────────────────────────────────────────────────────────────────────
// V8.3-C: 微信买家主动查单并同步状态（扫码付款后前端轮询调用）
// GET /api/payment-orders/:id/sync-wechat
// 复用 markWechatOrderPaid，与 notify 保持同一套「成功→paid」逻辑
// ────────────────────────────────────────────────────────────────────────────
router.get("/payment-orders/:id/sync-wechat", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ ok: false, error: "无效 id" }); return; }
  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, id));
  if (!po) { res.status(404).json({ ok: false, error: "订单不存在" }); return; }
  const uid = req.user!.id;
  if (po.buyerId !== uid && po.providerId !== uid) {
    res.status(403).json({ ok: false, error: "无权查看" }); return;
  }
  if (po.paymentStatus === "paid") {
    res.json({ ok: true, synced: false, alreadyPaid: true, paymentStatus: "paid", escrowStatus: po.escrowStatus });
    return;
  }

  // 取该订单最新的微信 attempt（优先 pending/created）
  const attempts = await db.select().from(paymentAttemptsTable)
    .where(and(eq(paymentAttemptsTable.paymentOrderId, id), eq(paymentAttemptsTable.channel, "wechat")))
    .orderBy(desc(paymentAttemptsTable.id))
    .limit(10);
  const activeAttempt = attempts.find(a => a.status === "pending" || a.status === "created") ?? attempts[0] ?? null;

  const queryOtn = activeAttempt?.outTradeNo ?? po.outTradeNo;
  if (!queryOtn) {
    res.json({ ok: true, synced: false, paymentStatus: po.paymentStatus, tradeState: null });
    return;
  }

  const wq = await wechatTradeQuery(queryOtn);

  // 查单失败：尝试其它 attempt（多 attempt 场景）
  if (!wq.ok) {
    for (const fb of attempts.filter(a => a.outTradeNo !== queryOtn)) {
      const fwq = await wechatTradeQuery(fb.outTradeNo);
      if (fwq.ok && fwq.tradeState === "SUCCESS") {
        const r = await markWechatOrderPaid(po, fb, {
          transactionId: fwq.transactionId ?? "", amountTotalCents: fwq.amountTotalCents ?? NaN,
          successTime: fwq.successTime ?? null, raw: fwq.raw ?? {},
        });
        if (r.status === "amount_mismatch") {
          res.json({ ok: false, synced: false, error: "金额不匹配", paymentStatus: po.paymentStatus, tradeState: "SUCCESS" });
          return;
        }
        res.json({ ok: true, synced: r.changed, alreadyPaid: !r.changed, paymentStatus: "paid", escrowStatus: "not_started", tradeState: "SUCCESS" });
        return;
      }
    }
    res.json({ ok: false, synced: false, error: wq.error, paymentStatus: po.paymentStatus });
    return;
  }

  if (wq.tradeState === "SUCCESS") {
    const r = await markWechatOrderPaid(po, activeAttempt, {
      transactionId: wq.transactionId ?? "", amountTotalCents: wq.amountTotalCents ?? NaN,
      successTime: wq.successTime ?? null, raw: wq.raw ?? {},
    });
    if (r.status === "amount_mismatch") {
      res.json({ ok: false, synced: false, error: "金额不匹配", paymentStatus: po.paymentStatus, tradeState: wq.tradeState });
      return;
    }
    res.json({ ok: true, synced: r.changed, alreadyPaid: !r.changed, paymentStatus: "paid", escrowStatus: "not_started", tradeState: wq.tradeState });
    return;
  }

  if ((wq.tradeState === "CLOSED" || wq.tradeState === "REVOKED" || wq.tradeState === "PAYERROR")
    && activeAttempt && activeAttempt.status !== "closed") {
    await db.update(paymentAttemptsTable).set({
      status: "closed", closedAt: new Date(), lastQueriedAt: new Date(), rawQuery: wq.raw ?? null,
    }).where(eq(paymentAttemptsTable.id, activeAttempt.id));
  } else if (activeAttempt && (wq.tradeState === "USERPAYING" || wq.tradeState === "NOTPAY") && activeAttempt.status === "created") {
    await db.update(paymentAttemptsTable).set({ status: "pending", lastQueriedAt: new Date() })
      .where(eq(paymentAttemptsTable.id, activeAttempt.id));
  }

  res.json({ ok: true, synced: false, paymentStatus: po.paymentStatus, tradeState: wq.tradeState });
});

// ────────────────────────────────────────────────────────────────────────────
// 管理员：支付通道配置状态（仅显示是否已配置，绝不返回密钥值）
// ────────────────────────────────────────────────────────────────────────────
router.get("/admin/payment-settings", (_req: AuthedRequest, res): void => {
  const status = getChannelGlobalStatus();
  const wechat = getWechatStatus();
  const alipay = getAlipayStatus();

  // V7.7-A: 接入准备清单（所有条件满足时才可正式上线）
  const readinessChecklist = [
    {
      label: "PAYMENT_MODE 设为 sandbox 或 production",
      ok: status.paymentMode !== "disabled",
      hint: "当前为 disabled；上线前改为 production",
    },
    {
      label: "PAYMENT_ENABLED 设为 true",
      ok: status.paymentEnabled,
      hint: "必须显式设置 PAYMENT_ENABLED=true",
    },
    {
      label: "至少一个支付通道配置完整",
      ok: status.anyReady,
      hint: "支付宝或微信至少配齐一套",
    },
    {
      label: "支付宝全部 6 项配置齐全",
      ok: alipay.configured,
      hint: alipay.missingCount ? `尚缺 ${alipay.missingCount} 项` : "已完整",
    },
    {
      label: "微信支付全部 6 项配置齐全",
      ok: wechat.configured,
      hint: wechat.missingCount ? `尚缺 ${wechat.missingCount} 项` : "已完整",
    },
    {
      label: "回调地址使用 HTTPS（非 HTTP）",
      ok: !!(alipay.notifyUrlHttpsOk || wechat.notifyUrlHttpsOk),
      hint: "支付宝和微信的 notify_url 必须以 https:// 开头",
    },
    {
      label: "回调地址不使用 Replit 临时域名",
      ok: !(alipay.notifyUrlIsReplit || wechat.notifyUrlIsReplit),
      hint: "正式上线前改为 ouleimao.top 正式域名",
    },
  ];

  res.json({
    paymentMode: status.paymentMode,
    paymentEnabled: status.paymentEnabled,
    anyReady: status.anyReady,
    notice: status.notice,
    wechat: { ...wechat },
    alipay: { ...alipay },
    smallTransfer: { label: "100 元以内小额打款", configured: false, note: "下一阶段接入" },
    settlement: { label: "自动分账", configured: false, note: "下一阶段接入" },
    readinessChecklist,
    paymentSafety: "真实支付通道当前处于禁用状态（PAYMENT_ENABLED 未设置 / PAYMENT_MODE=disabled）。用户侧付款按钮已禁用，平台不会发起任何真实扣款，不会生成真实二维码，不会修改订单为 paid。",
  });
});

// ────────────────────────────────────────────────────────────────────────────
// 管理员：资金台账（mock vs real 分开）
// ────────────────────────────────────────────────────────────────────────────
router.get("/admin/payment-stats", async (_req: AuthedRequest, res): Promise<void> => {
  const sumWhere = async (where: any) => {
    const [r] = await db.select({
      total: sql<number>`coalesce(sum(${paymentOrdersTable.amountCents}), 0)::bigint`,
      count: sql<number>`count(*)::int`,
    }).from(paymentOrdersTable).where(where);
    return { totalCents: Number(r?.total ?? 0), count: Number(r?.count ?? 0) };
  };

  const isReal = eq(paymentOrdersTable.isMockPayment, false);
  const isMock = eq(paymentOrdersTable.isMockPayment, true);

  const realStats = {
    total: await sumWhere(isReal),
    unpaid: await sumWhere(and(isReal, eq(paymentOrdersTable.paymentStatus, "unpaid"))!),
    paid: await sumWhere(and(isReal, eq(paymentOrdersTable.paymentStatus, "paid"))!),
    holding: await sumWhere(and(isReal, eq(paymentOrdersTable.escrowStatus, "holding"))!),
    released: await sumWhere(and(isReal, eq(paymentOrdersTable.escrowStatus, "released"))!),
    refundRequested: await sumWhere(and(isReal, eq(paymentOrdersTable.refundStatus, "requested"))!),
    refunded: await sumWhere(and(isReal, eq(paymentOrdersTable.refundStatus, "refunded"))!),
    settled: await sumWhere(and(isReal, eq(paymentOrdersTable.settlementStatus, "settled"))!),
    pendingSettle: await sumWhere(and(isReal, eq(paymentOrdersTable.settlementStatus, "pending"))!),
  };
  const mockStats = {
    total: await sumWhere(isMock),
    paid: await sumWhere(and(isMock, eq(paymentOrdersTable.paymentStatus, "paid"))!),
    holding: await sumWhere(and(isMock, eq(paymentOrdersTable.escrowStatus, "holding"))!),
    released: await sumWhere(and(isMock, eq(paymentOrdersTable.escrowStatus, "released"))!),
    refunded: await sumWhere(and(isMock, eq(paymentOrdersTable.refundStatus, "refunded"))!),
  };

  const [feeRow] = await db.select({
    fee: sql<number>`coalesce(sum(${paymentOrdersTable.platformFeeCents}), 0)::bigint`,
  }).from(paymentOrdersTable).where(and(isReal, eq(paymentOrdersTable.settlementStatus, "settled"))!);

  res.json({
    notice: "当前平台暂未接入真实支付。下方「真实交易」全部为 0 是正常状态；「内测模拟」与真实交易完全隔离。",
    real: realStats,
    mock: mockStats,
    platformFeeCents: Number(feeRow?.fee ?? 0),
    smallTransfer: { enabled: false, label: "100 元以内小额打款", note: "真实支付通道接入前不可用" },
  });
});

// ────────────────────────────────────────────────────────────────────────────
// V7.8-K: 自动确认到期已交付订单（幂等，可手动触发 or 定时调用）
// ────────────────────────────────────────────────────────────────────────────
async function autoConfirmDeliveredOrders(): Promise<{ confirmed: number[]; skipped: number }> {
  const now = new Date();
  // 查找：已付款 + 已交付 + 确认截止时间已过 + 尚未自动确认 + 非纠纷态
  const expired = await db.select().from(paymentOrdersTable).where(
    and(
      eq(paymentOrdersTable.paymentStatus, "paid"),
      eq(paymentOrdersTable.escrowStatus, "delivered"),
      isNotNull(paymentOrdersTable.confirmDeadlineAt),
      lt(paymentOrdersTable.confirmDeadlineAt, now),
      isNull(paymentOrdersTable.autoConfirmedAt),
    ),
  );

  const confirmed: number[] = [];
  let skipped = 0;

  for (const po of expired) {
    try {
      const [updated] = await db.update(paymentOrdersTable).set({
        escrowStatus: "released",
        confirmedAt: now,
        releasedAt: now,
        autoConfirmedAt: now,
        updatedAt: now,
      }).where(
        and(
          eq(paymentOrdersTable.id, po.id),
          eq(paymentOrdersTable.escrowStatus, "delivered"),
          isNull(paymentOrdersTable.autoConfirmedAt),
        ),
      ).returning();

      if (!updated) { skipped++; continue; }

      await autoCreateSettlement(po.id, {
        amountCents: po.amountCents,
        providerId: po.providerId,
        buyerId: po.buyerId,
        releasedAt: now,
      });

      await notifyWithEmail(
        { userId: po.buyerId, type: "order", title: "订单已自动确认完成", content: `订单《${po.title}》已超过确认期限，系统自动确认为完成。如有问题请联系客服。`, relatedId: po.id, relatedType: "payment_order" },
        { subject: "【欧雷猫】订单已自动确认完成", title: "订单已自动确认完成", body: `您的订单《${po.title}》已由系统自动确认完成。如有异议，请尽快联系客服。`, ctaPath: `/orders/${po.id}`, ctaText: "查看订单" },
      );
      await notifyWithEmail(
        { userId: po.providerId, type: "order", title: "订单已自动确认，进入结算", content: `订单《${po.title}》已超过买家确认期限，系统自动确认完成，结算流程已启动。`, relatedId: po.id, relatedType: "payment_order" },
        { subject: "【欧雷猫】订单已自动确认，结算启动", title: "订单已自动确认完成", body: `您交付的订单《${po.title}》已由系统自动确认，结算将按平台规则处理。`, ctaPath: `/orders/${po.id}`, ctaText: "查看订单" },
      );
      await logActivity({
        actorUserId: po.providerId, action: "payment_order.auto_confirmed",
        targetType: "payment_order", targetId: po.id,
        note: `系统自动确认，confirmDeadlineAt=${po.confirmDeadlineAt?.toISOString()}`,
      });
      confirmed.push(po.id);
    } catch (err) {
      skipped++;
    }
  }

  return { confirmed, skipped };
}

// 管理员手动触发自动确认（也可对接 cron job）
router.post("/admin/payment-orders/run-auto-confirm", async (req: AuthedRequest, res): Promise<void> => {
  const result = await autoConfirmDeliveredOrders();
  await logAdminAction(req, "payment_order.run_auto_confirm", "system", 0, null, { after: { confirmed: result.confirmed, skipped: result.skipped } as Record<string, unknown> });
  res.json(result);
});

// 管理员仲裁列表（refundStatus = requested/approved/rejected）
router.get("/admin/payment-arbitrations", async (_req: AuthedRequest, res): Promise<void> => {
  const items = await db.select().from(paymentOrdersTable)
    .where(or(
      eq(paymentOrdersTable.refundStatus, "requested"),
      eq(paymentOrdersTable.refundStatus, "approved"),
      eq(paymentOrdersTable.refundStatus, "rejected"),
      eq(paymentOrdersTable.escrowStatus, "disputed"),
    ))
    .orderBy(desc(paymentOrdersTable.updatedAt));
  res.json(await Promise.all(items.map(enrich)));
});

export default router;
