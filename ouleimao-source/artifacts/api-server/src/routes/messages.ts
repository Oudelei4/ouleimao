import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  conversationsTable, messagesTable, usersTable, tasksTable, ordersTable,
  servicesTable, resourcesTable, providerApplicationsTable, uploadsMediaTable,
  messageRiskLogsTable,
} from "@workspace/db";
import { eq, inArray, sql, and, gte } from "drizzle-orm";
import { requireAuth, requireNotMuted, type AuthedRequest } from "../lib/auth";
import { checkRisk } from "../lib/profanity";
import { logActivity } from "../lib/activity";
import { limiters } from "../lib/rate-limit";
import { createNotification } from "../lib/notify";

const router: IRouter = Router();

const ALLOWED_TYPES = new Set([
  "text", "media", "quote", "stage_plan", "remote_assist", "system",
]);

function budgetTextOf(t: any): string {
  if (t.budgetType === "fixed" && t.budgetFixed) return `¥${t.budgetFixed}`;
  if (t.budgetMin && t.budgetMax) return `¥${t.budgetMin}-${t.budgetMax}`;
  if (t.budgetMin) return `¥${t.budgetMin} 起`;
  return "面议";
}

async function buildSourceMeta(c: any) {
  let source: any = null;
  if (c.relatedTaskId) {
    const [t] = await db.select().from(tasksTable).where(eq(tasksTable.id, c.relatedTaskId));
    if (t) source = { kind: "task", id: t.id, title: t.title, budget: budgetTextOf(t), period: t.deadline ?? null, status: t.status };
  } else if (c.relatedServiceId) {
    const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, c.relatedServiceId));
    if (s) source = { kind: "service", id: s.id, title: s.title, quoteMode: s.quoteMode ?? null, ownerId: s.ownerId };
  } else if (c.relatedResourceId) {
    const [r] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, c.relatedResourceId));
    if (r) source = { kind: "resource", id: r.id, title: r.title, kindLabel: r.resourceType ?? null, ownerId: r.ownerId };
  } else if (c.relatedCardId) {
    const [card] = await db.select().from(providerApplicationsTable).where(eq(providerApplicationsTable.id, c.relatedCardId));
    if (card) source = { kind: "card", id: card.id, title: card.nickname ?? "接单名片", direction: (card.expertise as any) ?? null, ownerId: card.userId };
  } else if (c.relatedOrderId) {
    const [o] = await db.select().from(ordersTable).where(eq(ordersTable.id, c.relatedOrderId));
    if (o) source = { kind: "order", id: o.id, title: `订单 #${o.id}`, amount: o.amount, status: o.status };
  }
  return source;
}

router.get("/conversations", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const currentUserId = req.user!.id;
  const allConvs = await db.select().from(conversationsTable);
  const myConvs = allConvs.filter(c => c.userAId === currentUserId || c.userBId === currentUserId);

  const result = await Promise.all(myConvs.map(async (c) => {
    const otherUserId = c.userAId === currentUserId ? c.userBId : c.userAId;
    const unreadCount = c.userAId === currentUserId ? c.unreadCountA : c.unreadCountB;
    const [otherUser] = await db.select().from(usersTable).where(eq(usersTable.id, otherUserId));
    const source = await buildSourceMeta(c);
    return {
      id: c.id,
      otherUserId,
      otherUserNickname: otherUser?.nickname ?? "用户",
      otherUserAvatar: otherUser?.avatar ?? null,
      otherUserHasDeposit: otherUser?.hasDeposit ?? false,
      relatedTaskId: c.relatedTaskId,
      relatedTaskTitle: source?.kind === "task" ? source.title : null,
      relatedOrderId: c.relatedOrderId,
      relatedServiceId: c.relatedServiceId,
      relatedResourceId: c.relatedResourceId,
      relatedCardId: c.relatedCardId,
      source,
      lastMessage: c.lastMessage,
      lastMessageAt: c.lastMessageAt.toISOString(),
      unreadCount,
      quoteAmount: c.quoteAmount,
      isEscrowed: c.isEscrowed,
      conversationStatus: c.conversationStatus,
    };
  }));
  // 按最近消息时间倒序
  result.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  res.json(result);
});

// 私信总未读数（顶部消息图标红点）
router.get("/conversations/unread-count", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const me = req.user!.id;
  const all = await db.select().from(conversationsTable);
  const total = all.reduce((s, c) => {
    if (c.userAId === me) return s + (c.unreadCountA ?? 0);
    if (c.userBId === me) return s + (c.unreadCountB ?? 0);
    return s;
  }, 0);
  res.json({ count: total });
});

router.get("/conversations/:id/messages", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
  if (conv.userAId !== req.user!.id && conv.userBId !== req.user!.id) {
    res.status(403).json({ error: "无权查看此会话" }); return;
  }

  const msgs = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, id));
  // 一次性拉取所有 mediaIds 涉及的媒体
  const allMediaIds = Array.from(new Set(msgs.flatMap(m => m.mediaIds ?? []))).filter(x => typeof x === "number");
  const mediaRows = allMediaIds.length > 0
    ? await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, allMediaIds))
    : [];
  const mediaById = new Map(mediaRows.map(m => [m.id, m]));

  const result = await Promise.all(msgs.map(async (m) => {
    const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, m.senderId));
    const media = (m.mediaIds ?? []).map(mid => mediaById.get(mid)).filter(Boolean).map((u: any) => ({
      id: u.id, kind: u.kind, name: u.mediaKey, mediaUrl: u.mediaUrl, size: u.sizeBytes ?? 0,
      mimeType: u.mimeType ?? null,
    }));
    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderNickname: sender?.nickname ?? "用户",
      senderAvatar: sender?.avatar ?? null,
      senderHandle: sender?.handle ?? null,
      type: m.type,
      content: m.content,
      quoteData: m.quoteData,
      deliveryData: m.deliveryData,
      mediaIds: m.mediaIds ?? [],
      media,
      payload: m.payload,
      quoteStatus: m.quoteStatus ?? null,
      quoteExpiresAt: m.quoteExpiresAt?.toISOString() ?? null,
      createdAt: m.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

// V7.4-B1: 打开会话/聚焦时清零当前用户的未读
router.post("/conversations/:id/read", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const me = req.user!.id;
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
  if (conv.userAId !== me && conv.userBId !== me) { res.status(403).json({ error: "无权" }); return; }
  if (conv.userAId === me) {
    await db.update(conversationsTable).set({ unreadCountA: 0 }).where(eq(conversationsTable.id, id));
  } else {
    await db.update(conversationsTable).set({ unreadCountB: 0 }).where(eq(conversationsTable.id, id));
  }
  res.json({ ok: true });
});

// V7.3+: start conversation, with optional sourceType=task/service/resource/card/order
router.post("/conversations/start", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const me = req.user!.id;
  const targetUserId = parseInt(String(req.body?.targetUserId), 10);
  if (!targetUserId || isNaN(targetUserId)) { res.status(400).json({ error: "targetUserId 必填" }); return; }
  if (targetUserId === me) { res.status(400).json({ error: "不能给自己发起会话" }); return; }
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, targetUserId));
  if (!target) { res.status(404).json({ error: "用户不存在" }); return; }

  const sourceType: string | null = req.body?.sourceType ?? null;
  const sourceId: number | null = req.body?.sourceId ? parseInt(String(req.body.sourceId), 10) : null;
  const relatedTaskId = sourceType === "task" && sourceId ? sourceId : null;
  const relatedServiceId = sourceType === "service" && sourceId ? sourceId : null;
  const relatedResourceId = sourceType === "resource" && sourceId ? sourceId : null;
  const relatedCardId = sourceType === "card" && sourceId ? sourceId : null;
  const relatedOrderId = sourceType === "order" && sourceId ? sourceId : null;

  const all = await db.select().from(conversationsTable);
  const reuse = all.find(c =>
    ((c.userAId === me && c.userBId === targetUserId) || (c.userAId === targetUserId && c.userBId === me)) &&
    (relatedTaskId ? c.relatedTaskId === relatedTaskId
      : relatedServiceId ? c.relatedServiceId === relatedServiceId
      : relatedResourceId ? c.relatedResourceId === relatedResourceId
      : relatedCardId ? c.relatedCardId === relatedCardId
      : relatedOrderId ? c.relatedOrderId === relatedOrderId
      : c.relatedTaskId === null && c.relatedServiceId === null && c.relatedResourceId === null && c.relatedCardId === null && c.relatedOrderId === null),
  );
  if (reuse) { res.json({ id: reuse.id, reused: true }); return; }

  const [conv] = await db.insert(conversationsTable).values({
    userAId: Math.min(me, targetUserId),
    userBId: Math.max(me, targetUserId),
    relatedTaskId, relatedServiceId, relatedResourceId, relatedCardId, relatedOrderId,
    lastMessage: "（会话已创建）",
    lastMessageAt: new Date(),
    unreadCountA: 0, unreadCountB: 0,
  }).returning();
  res.status(201).json({ id: conv.id, reused: false });
});

router.post("/messages/check", async (req, res): Promise<void> => {
  const text = String(req.body?.text || "");
  const risk = await checkRisk(text);
  res.json(risk);
});

router.post("/conversations/:id/messages", requireAuth as any, requireNotMuted as any, limiters.message, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const rawType = String(req.body?.type ?? "text");
  if (!ALLOWED_TYPES.has(rawType)) { res.status(400).json({ error: "type 不合法" }); return; }
  if (rawType === "system") { res.status(400).json({ error: "system 消息只能由后端生成" }); return; }

  const content: string = String(req.body?.content ?? "");
  const mediaIdsRaw = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
  const mediaIds: number[] = mediaIdsRaw.map((x: any) => parseInt(String(x), 10)).filter((n: number) => !isNaN(n) && n > 0);
  const payload = req.body?.payload && typeof req.body.payload === "object" ? req.body.payload : null;
  const quoteData = req.body?.quoteData && typeof req.body.quoteData === "object" ? req.body.quoteData : null;

  // text 必须有 content；media 必须有 mediaIds；其他 type 必须有 payload
  if (rawType === "text" && !content.trim()) { res.status(400).json({ error: "content 不能为空" }); return; }
  if (rawType === "media" && mediaIds.length === 0) { res.status(400).json({ error: "至少选择一个媒体" }); return; }
  if ((rawType === "quote" || rawType === "stage_plan" || rawType === "remote_assist") && !payload) {
    res.status(400).json({ error: "payload 必填" }); return;
  }

  const senderId = req.user!.id;
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
  if (conv.userAId !== senderId && conv.userBId !== senderId) {
    res.status(403).json({ error: "无权在此会话中发送消息" }); return;
  }
  const receiverId = conv.userAId === senderId ? conv.userBId : conv.userAId;

  // mediaIds 必须属于当前用户
  if (mediaIds.length > 0) {
    const owned = await db.select().from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, mediaIds));
    const bad = owned.find(m => m.ownerId !== senderId);
    if (bad || owned.length !== mediaIds.length) {
      res.status(403).json({ error: "媒体校验失败：必须是你自己上传的素材" }); return;
    }
  }

  // V8.2-A1: 同一会话不允许有两条 pending 报价
  if (rawType === "quote") {
    const now = new Date();
    const activeQuotes = await db
      .select({ id: messagesTable.id })
      .from(messagesTable)
      .where(
        and(
          eq(messagesTable.conversationId, id),
          eq(messagesTable.type, "quote"),
          eq(messagesTable.quoteStatus, "pending"),
          gte(messagesTable.quoteExpiresAt, now)
        )
      );
    if (activeQuotes.length > 0) {
      res.status(409).json({ error: "该会话中已有待确认的报价，请等对方确认或撤回后再发新报价" });
      return;
    }
  }

  // 风控仅对 text/quote.scopeNote 有意义；这里仅对 text 检查
  if (rawType === "text") {
    const risk = await checkRisk(content);
    if (risk.riskLevel === "high" || risk.riskLevel === "medium") {
      await db.insert(messageRiskLogsTable).values({
        conversationId: id, senderId, receiverId,
        content: content.slice(0, 1000), riskLevel: risk.riskLevel, matchedWords: risk.matched,
      });
    }
    if (risk.riskLevel === "high") {
      await logActivity({ actorUserId: senderId, action: "message.risk_block", targetType: "conversation", targetId: id, note: `被拦截：命中 ${risk.matched.join(",").slice(0,80)}` });
      res.status(400).json({ error: "消息包含禁止内容（引流/外部联系方式），无法发送", risk }); return;
    }
  }

  const quoteExpiresAt = rawType === "quote" ? new Date(Date.now() + 24 * 3600 * 1000) : null;
  const [msg] = await db.insert(messagesTable).values({
    conversationId: id, senderId,
    type: rawType,
    content: content || (rawType === "media" ? "[媒体]" : rawType === "quote" ? "[报价]" : rawType === "stage_plan" ? "[阶段方案]" : rawType === "remote_assist" ? "[远程协助邀约]" : ""),
    mediaIds: mediaIds.length > 0 ? mediaIds : null,
    payload,
    quoteData,
    quoteStatus: rawType === "quote" ? "pending" : null,
    quoteExpiresAt,
  }).returning();

  // 更新会话 lastMessage + 接收方未读 +1
  const lastMessageText =
    rawType === "text" ? content :
    rawType === "media" ? `[图片/视频/文件 共 ${mediaIds.length} 项]` :
    rawType === "quote" ? `[报价] ${(payload as any)?.amountIsNegotiable ? "面议" : `¥${(payload as any)?.amount ?? "-"}`}` :
    rawType === "stage_plan" ? `[阶段方案] 共 ${(payload as any)?.stages?.length ?? 0} 阶段` :
    rawType === "remote_assist" ? `[远程协助邀约] ${(payload as any)?.method ?? ""}` :
    "[消息]";

  if (conv.userAId === receiverId) {
    await db.update(conversationsTable).set({
      lastMessage: lastMessageText.slice(0, 200),
      lastMessageAt: new Date(),
      unreadCountA: sql`${conversationsTable.unreadCountA} + 1` as any,
    }).where(eq(conversationsTable.id, id));
  } else {
    await db.update(conversationsTable).set({
      lastMessage: lastMessageText.slice(0, 200),
      lastMessageAt: new Date(),
      unreadCountB: sql`${conversationsTable.unreadCountB} + 1` as any,
    }).where(eq(conversationsTable.id, id));
  }

  // 通知
  const senderNick = req.user?.nickname ?? "对方";
  if (rawType === "text" || rawType === "media") {
    await createNotification({ userId: receiverId, type: "message.new", title: "你收到一条新私信", content: `${senderNick}：${lastMessageText.slice(0, 60)}`, relatedId: id, relatedType: "conversation" });
  } else if (rawType === "quote") {
    await createNotification({ userId: receiverId, type: "message.quote", title: "对方给你发送了报价", content: `${senderNick}：${lastMessageText}`, relatedId: id, relatedType: "conversation" });
  } else if (rawType === "stage_plan") {
    await createNotification({ userId: receiverId, type: "message.stage_plan", title: "对方给你发送了阶段方案", content: `${senderNick}：${lastMessageText}`, relatedId: id, relatedType: "conversation" });
  } else if (rawType === "remote_assist") {
    await createNotification({ userId: receiverId, type: "message.remote_assist", title: "对方发起了远程协助邀约", content: `${senderNick}：${lastMessageText}`, relatedId: id, relatedType: "conversation" });
  }

  res.status(201).json({
    id: msg.id, conversationId: msg.conversationId, senderId: msg.senderId,
    senderNickname: req.user?.nickname ?? "我", senderAvatar: null,
    type: msg.type, content: msg.content, mediaIds: msg.mediaIds ?? [],
    payload: msg.payload, quoteData: msg.quoteData, deliveryData: null,
    quoteStatus: msg.quoteStatus ?? null,
    quoteExpiresAt: msg.quoteExpiresAt?.toISOString() ?? null,
    createdAt: msg.createdAt.toISOString(),
  });
});

// V7.4-B1: 二次确认报价 / 阶段方案 → 写 system 消息 + 通知（不接真实支付）
router.post("/conversations/:convId/confirm/:msgId", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const convId = parseInt(String(req.params.convId), 10);
  const msgId = parseInt(String(req.params.msgId), 10);
  if (isNaN(convId) || isNaN(msgId)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));
  if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
  if (conv.userAId !== me && conv.userBId !== me) { res.status(403).json({ error: "无权" }); return; }

  const [target] = await db.select().from(messagesTable).where(eq(messagesTable.id, msgId));
  if (!target || target.conversationId !== convId) { res.status(404).json({ error: "消息不存在" }); return; }
  if (!["quote", "stage_plan"].includes(target.type)) { res.status(400).json({ error: "仅可确认报价或阶段方案" }); return; }
  if (target.senderId === me) { res.status(400).json({ error: "不能确认自己发出的方案" }); return; }

  const otherId = conv.userAId === me ? conv.userBId : conv.userAId;
  const senderNick = req.user?.nickname ?? "对方";
  const targetTypeLabel = target.type === "quote" ? "报价" : "阶段方案";

  // V7.5-A1: 先生成待付款订单（不接真实支付），再写 system 消息（system 消息内嵌 paymentOrderId）
  let orderId: number | null = null;
  let reused = false;
  let orderError: string | null = null;
  try {
    const { createPaymentOrderFromMessage } = await import("./payment-orders");
    const result = await createPaymentOrderFromMessage({
      conversationId: convId, message: target, buyerId: me, providerId: otherId, conversation: conv,
    });
    if (result) {
      orderId = result.order.id;
      reused = result.reused;
    } else {
      // 面议或金额为 0 等情况无法生成订单
      orderError = target.type === "quote"
        ? "本条报价为面议或未填写金额，无法生成待付款订单"
        : "本条阶段方案未填写有效金额，无法生成待付款订单";
    }
  } catch (err: any) {
    // 真实失败原因脱敏后透传中文文案
    const code = err?.code ?? err?.cause?.code ?? "";
    const raw = String(err?.message ?? err ?? "");
    req.log.error({ err, msgId, code }, "[confirm] failed to create payment_order");
    if (code === "23505") {
      orderError = "订单已存在（唯一约束冲突），请刷新查看已有订单";
    } else if (code === "23503") {
      orderError = "生成订单失败：会话或用户引用异常（外键约束）";
    } else if (code === "23502") {
      orderError = "生成订单失败：必填字段缺失（NOT NULL 约束）";
    } else if (code === "23514") {
      orderError = "生成订单失败：金额或状态字段不合法（CHECK 约束）";
    } else if (raw.includes("ON CONFLICT")) {
      orderError = "生成订单失败：唯一索引未对齐，请联系运维";
    } else {
      orderError = `生成订单失败：${raw.slice(0, 80) || "未知数据库错误"}`;
    }
  }

  // 已经确认过（reused = true）就不再写新的 system 消息和通知，直接返回
  if (reused && orderId) {
    res.json({
      ok: true, orderId, reused: true,
      message: `该${targetTypeLabel}已确认，待付款订单 #${orderId} 已存在`,
    });
    return;
  }

  if (orderError && !orderId) {
    res.status(400).json({ ok: false, error: orderError });
    return;
  }

  const sysContent = orderId
    ? `${senderNick} 已确认本条${targetTypeLabel}，已生成待付款订单 #${orderId}（平台暂未接入真实支付，不会产生扣款）`
    : `${senderNick} 已确认本条${targetTypeLabel}（仅记录沟通意向，平台暂未接入真实支付，不会扣款）`;

  // V8.2-A1: 标记报价为已确认
  if (target.type === "quote") {
    await db.update(messagesTable).set({ quoteStatus: "confirmed" }).where(eq(messagesTable.id, msgId));
  }

  const [sysMsg] = await db.insert(messagesTable).values({
    conversationId: convId, senderId: me,
    type: "system", content: sysContent,
    payload: { confirmOf: msgId, confirmType: target.type, paymentOrderId: orderId },
  }).returning();

  // 接收方未读 +1
  if (conv.userAId === otherId) {
    await db.update(conversationsTable).set({
      lastMessage: sysContent.slice(0, 200), lastMessageAt: new Date(),
      conversationStatus: "已确认意向",
      unreadCountA: sql`${conversationsTable.unreadCountA} + 1` as any,
    }).where(eq(conversationsTable.id, convId));
  } else {
    await db.update(conversationsTable).set({
      lastMessage: sysContent.slice(0, 200), lastMessageAt: new Date(),
      conversationStatus: "已确认意向",
      unreadCountB: sql`${conversationsTable.unreadCountB} + 1` as any,
    }).where(eq(conversationsTable.id, convId));
  }

  await createNotification({
    userId: otherId,
    type: target.type === "quote" ? "message.confirm_quote" : "message.confirm_stage_plan",
    title: target.type === "quote" ? "对方确认了报价" : "对方确认了阶段方案",
    content: `${senderNick}：${sysContent}`,
    relatedId: convId, relatedType: "conversation",
  });

  await logActivity({
    actorUserId: me, action: target.type === "quote" ? "message.confirm_quote" : "message.confirm_stage_plan",
    targetType: "conversation", targetId: convId,
    note: `confirm msg #${msgId} → orderId=${orderId ?? "none"}`,
  });

  res.json({
    ok: true, orderId, reused: false,
    message: orderId ? `已确认${targetTypeLabel}，已生成待付款订单 #${orderId}` : `已确认${targetTypeLabel}`,
    systemMessageId: sysMsg?.id ?? null,
  });
});

// V8.2-A1: 撤回报价
router.patch("/conversations/:convId/messages/:msgId/cancel-quote", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const convId = parseInt(String(req.params.convId), 10);
  const msgId = parseInt(String(req.params.msgId), 10);
  if (isNaN(convId) || isNaN(msgId)) { res.status(400).json({ error: "invalid id" }); return; }
  const me = req.user!.id;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));
  if (!conv) { res.status(404).json({ error: "会话不存在" }); return; }
  if (conv.userAId !== me && conv.userBId !== me) { res.status(403).json({ error: "无权" }); return; }

  const [target] = await db.select().from(messagesTable).where(eq(messagesTable.id, msgId));
  if (!target || target.conversationId !== convId) { res.status(404).json({ error: "消息不存在" }); return; }
  if (target.type !== "quote") { res.status(400).json({ error: "仅报价可撤回" }); return; }
  if (target.senderId !== me) { res.status(403).json({ error: "只能撤回自己发出的报价" }); return; }
  if (target.quoteStatus !== "pending") { res.status(400).json({ error: "报价已确认或已撤回，无法再次撤回" }); return; }

  await db.update(messagesTable).set({ quoteStatus: "cancelled" }).where(eq(messagesTable.id, msgId));

  const otherId = conv.userAId === me ? conv.userBId : conv.userAId;
  await createNotification({
    userId: otherId, type: "message.new" as any,
    title: "对方撤回了报价",
    content: `${req.user?.nickname ?? "对方"} 撤回了一条报价`,
    relatedId: convId, relatedType: "conversation",
  });
  await logActivity({ actorUserId: me, action: "message.cancel_quote", targetType: "conversation", targetId: convId, note: `msg #${msgId}` });

  res.json({ ok: true });
});

export default router;
