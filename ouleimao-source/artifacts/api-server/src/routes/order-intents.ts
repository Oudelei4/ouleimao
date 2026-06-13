import { Router, type IRouter } from "express";
import { db, orderIntentsTable, applicationsTable, tasksTable, usersTable, conversationsTable, notificationsTable, paymentOrdersTable, messagesTable, reportsTable, providerDepositsTable } from "@workspace/db";
import { sendNotificationEmail } from "../lib/notify";
import { eq, or, desc, and, ne } from "drizzle-orm";
import { computeIsExpired, APP_EXPIRY_MS } from "./applications";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";

const router: IRouter = Router();

async function enrichIntent(i: typeof orderIntentsTable.$inferSelect) {
  const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, i.buyerId));
  const [creator] = await db.select().from(usersTable).where(eq(usersTable.id, i.creatorId));
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, i.taskId));
  const [existingPO] = await db.select({ id: paymentOrdersTable.id })
    .from(paymentOrdersTable)
    .where(eq(paymentOrdersTable.orderIntentId, i.id));

  // V8.1-D2: 查询关联保证金记录
  let providerDeposit: {
    id: number; status: string; amountCents: number;
    payDeadlineAt: string | null; expiredAt: string | null; expireReason: string | null;
  } | null = null;
  if (i.providerDepositId) {
    const [dep] = await db.select().from(providerDepositsTable)
      .where(eq(providerDepositsTable.id, i.providerDepositId));
    if (dep) {
      providerDeposit = {
        id: dep.id,
        status: dep.status,
        amountCents: dep.amountCents,
        payDeadlineAt: dep.payDeadlineAt?.toISOString() ?? null,
        expiredAt: dep.expiredAt?.toISOString() ?? null,
        expireReason: dep.expireReason ?? null,
      };
    }
  }

  return {
    id: i.id,
    buyerId: i.buyerId,
    buyerNickname: buyer?.nickname ?? "买家",
    buyerAvatar: buyer?.avatar ?? null,
    creatorId: i.creatorId,
    creatorNickname: creator?.nickname ?? "创作者",
    creatorAvatar: creator?.avatar ?? null,
    taskId: i.taskId,
    taskTitle: task?.title ?? i.title,
    taskCategory: task?.category ?? null,
    proposalId: i.proposalId,
    title: i.title,
    amount: i.amount,
    period: i.period,
    deliverables: i.deliverables,
    revisionCount: i.revisionCount,
    status: i.status,
    conversationId: i.conversationId,
    adminNote: i.adminNote,
    followStatus: i.followStatus,
    paymentOrderId: existingPO?.id ?? null,
    // V7.6-C2-A 取消协商字段
    cancelRequestedBy: i.cancelRequestedBy ?? null,
    cancelReason: i.cancelReason ?? null,
    cancelRequestedAt: i.cancelRequestedAt ? i.cancelRequestedAt.toISOString() : null,
    // V7.8-J2.3: 取消申诉字段
    cancelRejectedBy: i.cancelRejectedBy ?? null,
    cancelRejectReason: i.cancelRejectReason ?? null,
    cancelDisputedAt: i.cancelDisputedAt ? i.cancelDisputedAt.toISOString() : null,
    // V7.8-D1.1: 履约保障快照（从 task 读取，不扣款）
    taskGuaranteeRequirement: (task?.guaranteeRequirement ?? "none") as string,
    // V8.1-D2: 服务方履约保证金
    providerDepositId: i.providerDepositId ?? null,
    providerDepositStatus: i.providerDepositStatus ?? "none",
    providerDepositDeadlineAt: i.providerDepositDeadlineAt?.toISOString() ?? null,
    buyerPaymentDeadlineAt: i.buyerPaymentDeadlineAt?.toISOString() ?? null,
    providerDeposit,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  };
}

// 选择某方案 → 创建订单意向 + 关联会话 + 双方通知
router.post("/applications/:id/select", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const buyerId = req.user!.id;

  // 全程包在事务里：校验 + 状态翻转 + 创建意向 + 通知，任何一步失败整体回滚
  let intent: typeof orderIntentsTable.$inferSelect;
  // V8.1-D2: 保证金上下文（事务内赋值，事务后发通知）
  const depositCtx = { id: null as number | null, amountCents: 0 };
  try {
    intent = await db.transaction(async (tx) => {
      const [app] = await tx.select().from(applicationsTable).where(eq(applicationsTable.id, id));
      if (!app) throw Object.assign(new Error("方案不存在"), { code: 404 });
      // V7.6-B9.1: 已撤回/删除/取消的方案不能再被选中
      const hiddenSet = new Set(["已撤回", "已删除", "已取消", "withdrawn", "deleted", "cancelled", "canceled", "已失效"]);
      if (hiddenSet.has(String(app.status ?? ""))) throw Object.assign(new Error("该方案已被创作者撤回或已失效，无法选择"), { code: 400 });
      // V7.6-C2-A: 24h 过期检查
      if (computeIsExpired(app)) throw Object.assign(new Error("该报价已超过 24 小时有效期，无法选择"), { code: 400 });

      const [task] = await tx.select().from(tasksTable).where(eq(tasksTable.id, app.taskId));
      if (!task) throw Object.assign(new Error("需求不存在"), { code: 404 });
      if (task.publisherId !== buyerId) throw Object.assign(new Error("只有需求发布者可以选择方案"), { code: 403 });

      // 同一方案已选过？幂等返回
      const sameProposal = await tx.select().from(orderIntentsTable).where(eq(orderIntentsTable.proposalId, id));
      if (sameProposal.length > 0) return sameProposal[0]!;

      // 同一任务已存在活跃意向 → 拒绝（partial unique index 兜底）
      const taskIntents = await tx.select().from(orderIntentsTable).where(eq(orderIntentsTable.taskId, task.id));
      const blocking = taskIntents.find(i => i.status === "待确认方案" || i.status === "待付款托管" || i.status === "已转为正式订单");
      if (blocking) throw Object.assign(new Error("该需求已选定其他方案，无法重复选择"), { code: 409 });
      if (app.status === "已被选择") throw Object.assign(new Error("该方案已被选定"), { code: 409 });

      // 关联或新建会话
      const allConvs = await tx.select().from(conversationsTable);
      let conv = allConvs.find(c =>
        ((c.userAId === buyerId && c.userBId === app.applicantId) || (c.userAId === app.applicantId && c.userBId === buyerId))
        && c.relatedTaskId === task.id
      );
      if (!conv) {
        const [c] = await tx.insert(conversationsTable).values({
          userAId: buyerId,
          userBId: app.applicantId,
          relatedTaskId: task.id,
          lastMessage: `买家选择了你的方案：${task.title}`,
          quoteAmount: app.quoteAmount,
          conversationStatus: "已选择方案",
        }).returning();
        conv = c;
      }

      const [created] = await tx.insert(orderIntentsTable).values({
        buyerId,
        creatorId: app.applicantId,
        taskId: task.id,
        proposalId: id,
        title: task.title,
        amount: app.quoteAmount,
        period: app.period,
        deliverables: app.deliverables,
        revisionCount: app.revisionCount,
        conversationId: conv.id,
        status: "待确认方案",
        // V8.1-D2: 默认无保证金，下方按条件覆盖
        providerDepositStatus: "none",
      }).returning();

      // V8.1-D2: 若任务要求保证金，创建 provider_deposits 记录 + 回写 order_intent
      if (task.needDeposit === true && task.depositAmount && task.depositAmount > 0) {
        const depositDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const [newDeposit] = await tx.insert(providerDepositsTable).values({
          userId: app.applicantId,
          depositType: "task",
          taskId: task.id,
          applicationId: id,
          orderIntentId: created.id,
          amountCents: task.depositAmount,
          status: "not_paid",
          payDeadlineAt: depositDeadline,
          note: "订单级服务方履约保证金，等待服务方缴纳",
        }).returning({ id: providerDepositsTable.id });
        if (newDeposit) {
          depositCtx.id = newDeposit.id;
          depositCtx.amountCents = task.depositAmount;
          // V8.1-D2.1: buyerPaymentDeadlineAt 与 providerDepositDeadlineAt 同源，均为 selectedAt + 24h
          await tx.update(orderIntentsTable).set({
            providerDepositId: newDeposit.id,
            providerDepositStatus: "pending",
            providerDepositDeadlineAt: depositDeadline,
            buyerPaymentDeadlineAt: depositDeadline,
            updatedAt: new Date(),
          }).where(eq(orderIntentsTable.id, created.id));
        }
      }

      await tx.update(applicationsTable).set({ status: "已被选择", selectedAt: new Date() }).where(eq(applicationsTable.id, id));
      // V7.6-C2-A: 自动关闭需求 + 批量失效同任务下其他待审核方案
      // isClosed=true 使公开需求大厅不再显示该需求
      await tx.update(tasksTable).set({ status: "已关闭招募", isClosed: true } as any).where(eq(tasksTable.id, task.id));
      await tx.update(applicationsTable)
        .set({ status: "已失效" })
        .where(and(
          eq(applicationsTable.taskId, task.id),
          ne(applicationsTable.id, id),
          eq(applicationsTable.status, "待审核"),
        ));

      // 通知内容根据是否有保证金要求动态调整
      const hasDeposit = depositCtx.id !== null;
      const depositYuan = hasDeposit ? `¥${(depositCtx.amountCents / 100).toFixed(0)}` : "";
      await tx.insert(notificationsTable).values([
        {
          userId: app.applicantId,
          type: "order",
          title: hasDeposit ? "你被选中，请按时缴纳履约保证金" : "你的方案被选中了",
          content: hasDeposit
            ? `《${task.title}》买家已选择你的方案。该需求要求服务方履约保证金 ${depositYuan}，请在 24 小时内确认缴纳。当前阶段仅生成待缴记录，真实支付入口将在后续版本开放。`
            : `《${task.title}》买家已选择你的方案，请进入订单意向确认。`,
          relatedId: created.id, relatedType: "order_intent",
        },
        {
          userId: buyerId,
          type: "order",
          title: hasDeposit ? "已生成服务方履约保证金待缴记录" : "已生成订单意向",
          content: hasDeposit
            ? `你已选择《${task.title}》的方案。服务方需在 24 小时内缴纳履约保证金 ${depositYuan}，请关注订单意向状态并按时完成订单款支付。`
            : `你已选择《${task.title}》的方案，请进入订单意向确认并付款。`,
          relatedId: created.id, relatedType: "order_intent",
        },
      ]);

      return created;
    });
  } catch (e: any) {
    // partial unique index 触发：唯一冲突 → 并发场景下另一边已抢先创建
    // drizzle 把 pg 错误包成 _DrizzleQueryError，PG 原始 code 在 e.cause.code
    const pgCode = e?.code ?? e?.cause?.code;
    const constraint = e?.constraint ?? e?.cause?.constraint;
    const msg = String(e?.message || "") + " " + String(e?.cause?.message || "");
    if (pgCode === "23505" || constraint === "uniq_active_order_intent_per_task" || /uniq_active_order_intent_per_task/i.test(msg)) {
      res.status(409).json({ error: "该需求已选定其他方案，无法重复选择" }); return;
    }
    if (typeof e?.code === "number") { res.status(e.code).json({ error: e.message }); return; }
    console.error("[select tx failed]", e);
    res.status(500).json({ error: "选择方案失败，请重试" }); return;
  }

  await logActivity({
    actorUserId: buyerId,
    action: "intent.create",
    targetType: "order_intent",
    targetId: intent.id,
    relatedTaskId: intent.taskId,
    relatedApplicationId: intent.proposalId,
    relatedOrderIntentId: intent.id,
    note: depositCtx.id
      ? `选择方案 #${intent.proposalId}，金额 ¥${intent.amount}，保证金记录 #${depositCtx.id} ¥${(depositCtx.amountCents / 100).toFixed(0)}`
      : `选择方案 #${intent.proposalId}，金额 ¥${intent.amount}`,
  });

  // V8.1-D2: 保证金邮件通知
  if (depositCtx.id !== null) {
    const depositYuan = `¥${(depositCtx.amountCents / 100).toFixed(0)}`;
    sendNotificationEmail(intent.creatorId, {
      subject: "【欧雷猫】你被选中，请按时缴纳履约保证金",
      title: "你的方案被选中，需缴纳履约保证金",
      body: `恭喜！《${intent.title}》买家已选择你的方案。该需求要求服务方履约保证金 ${depositYuan}，请在 24 小时内进入订单意向页查看待缴状态。当前阶段仅生成待缴记录，真实支付入口将在后续版本开放。`,
      ctaPath: `/order-intents/${intent.id}`,
      ctaText: "查看订单意向",
    });
  } else {
    sendNotificationEmail(intent.creatorId, {
      subject: "【欧雷猫】你的方案已被买家选中",
      title: "你的方案已被选中！",
      body: `恭喜！《${intent.title}》买家已选择你的方案，请进入订单意向页确认详情，待买家付款后即可开始制作。`,
      ctaPath: `/order-intents/${intent.id}`,
      ctaText: "查看订单意向",
    });
  }
  res.status(201).json(await enrichIntent(intent));
});

// 我的订单意向（买家或创作者）
router.get("/order-intents/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const items = await db.select().from(orderIntentsTable)
    .where(or(eq(orderIntentsTable.buyerId, uid), eq(orderIntentsTable.creatorId, uid)))
    .orderBy(desc(orderIntentsTable.createdAt));
  res.json(await Promise.all(items.map(enrichIntent)));
});

router.get("/order-intents/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [i] = await db.select().from(orderIntentsTable).where(eq(orderIntentsTable.id, id));
  if (!i) { res.status(404).json({ error: "订单意向不存在" }); return; }
  if (i.buyerId !== req.user!.id && i.creatorId !== req.user!.id && req.user!.role !== "admin" && req.user!.role !== "super_admin") {
    res.status(403).json({ error: "无权查看" }); return;
  }
  res.json(await enrichIntent(i));
});

// V7.6-C2-A: 双方确认取消流程
// action="confirm"        → 买家确认方案，待确认方案 → 待付款托管
// action="request_cancel" → 申请取消（必须提供 reason；若对方已申请则达成双方一致直接取消）
// action="confirm_cancel" → 明确同意对方的取消申请（等价于 request_cancel 的第二步）
router.patch("/order-intents/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const { action, reason } = req.body;
  const [i] = await db.select().from(orderIntentsTable).where(eq(orderIntentsTable.id, id));
  if (!i) { res.status(404).json({ error: "意向不存在" }); return; }
  const uid = req.user!.id;
  if (i.buyerId !== uid && i.creatorId !== uid) { res.status(403).json({ error: "无权操作" }); return; }

  // 终态不可变更
  if (i.status === "已取消" || i.status === "已转为正式订单") {
    res.status(409).json({ error: `当前状态「${i.status}」不允许再变更` }); return;
  }

  const otherId = uid === i.buyerId ? i.creatorId : i.buyerId;

  // ─── 确认方案（买家） ───────────────────────────────────────────────────
  if (action === "confirm") {
    if (uid !== i.buyerId) { res.status(403).json({ error: "只有买家可确认方案" }); return; }
    if (i.status !== "待确认方案") { res.status(409).json({ error: `仅"待确认方案"状态可确认，当前为「${i.status}」` }); return; }

    const amountCents = Math.round((i.amount ?? 0) * 100);
    let paymentOrderId: number | null = null;

    // 查询创作者昵称，用于系统消息卡片展示
    const [creatorUser] = await db.select({ nickname: usersTable.nickname })
      .from(usersTable).where(eq(usersTable.id, i.creatorId));
    const providerNickname = creatorUser?.nickname ?? "创作者";

    const updated = await db.transaction(async (tx) => {
      const [u] = await tx.update(orderIntentsTable)
        .set({ status: "待付款托管", updatedAt: new Date() })
        .where(eq(orderIntentsTable.id, id))
        .returning();

      await tx.insert(notificationsTable).values({
        userId: otherId,
        type: "order",
        title: "订单意向已确认",
        content: `《${i.title}》买家已确认方案，请等待买家完成付款后开始制作。`,
        relatedId: id, relatedType: "order_intent",
      });

      // 自动创建支付订单（如不存在）
      const [existingPO] = await tx.select({ id: paymentOrdersTable.id })
        .from(paymentOrdersTable)
        .where(eq(paymentOrdersTable.orderIntentId, id));
      if (!existingPO && amountCents > 0) {
        const [newPO] = await tx.insert(paymentOrdersTable).values({
          orderIntentId: id,
          conversationId: i.conversationId ?? undefined,
          sourceType: "order_intent",
          buyerId: i.buyerId,
          providerId: i.creatorId,
          taskId: i.taskId ?? undefined,
          title: i.title,
          amountCents,
          deliverables: i.deliverables ?? "",
          deadlineNote: i.period ?? "",
          revisionsNote: i.revisionCount ? `${i.revisionCount}次` : "",
          paymentStatus: "unpaid",
          escrowStatus: "not_started",
        }).returning({ id: paymentOrdersTable.id });
        paymentOrderId = newPO?.id ?? null;

        // 在关联会话发系统消息（payload 含完整订单信息，供前端渲染订单卡片）
        if (paymentOrderId && i.conversationId) {
          await tx.insert(messagesTable).values({
            conversationId: i.conversationId,
            senderId: uid,
            type: "system",
            content: `买家已确认方案，待付款订单 #${paymentOrderId} 已创建，请买家前往支付。`,
            payload: {
              paymentOrderId,
              title: i.title,
              providerNickname,
              amountCents,
              period: i.period ?? null,
              deliverables: i.deliverables ?? null,
              revisionCount: i.revisionCount ?? null,
            },
          });
        }
      } else {
        paymentOrderId = existingPO?.id ?? null;
      }

      return u;
    });

    await logActivity({
      actorUserId: uid, action: "intent.confirm",
      targetType: "order_intent", targetId: id,
      relatedTaskId: i.taskId, relatedApplicationId: i.proposalId, relatedOrderIntentId: id,
      note: `买家确认方案 → 待付款托管，paymentOrderId=${paymentOrderId}`,
    });
    sendNotificationEmail(otherId, {
      subject: "【欧雷猫】订单意向已确认，等待付款",
      title: "订单意向已确认",
      body: `《${i.title}》买家已确认方案，订单意向进入待付款阶段，请等待买家完成付款。`,
      ctaPath: `/order-intents/${id}`,
      ctaText: "查看订单意向",
    });
    res.json({ ...(await enrichIntent(updated)), paymentOrderId }); return;
  }

  // ─── 申请取消 / 同意取消 ──────────────────────────────────────────────
  if (action === "request_cancel" || action === "confirm_cancel") {
    const cancelableStatuses = ["待确认方案", "待付款托管", "取消协商中"];
    if (!cancelableStatuses.includes(i.status)) {
      res.status(409).json({ error: `当前状态「${i.status}」无法申请取消` }); return;
    }

    // 取消原因必填（最少 5 字）
    const trimmedReason = reason ? String(reason).trim() : "";
    if (trimmedReason.length < 5) {
      res.status(400).json({ error: "请填写取消原因（至少 5 个字）" }); return;
    }

    // 如果已有他人发起取消申请，则本次为「同意取消」→ 双方一致 → 真正取消
    const otherRequested = i.cancelRequestedBy !== null && i.cancelRequestedBy !== uid;
    const selfRequested = i.cancelRequestedBy === uid;

    if (selfRequested) {
      res.status(409).json({ error: "你已提交过取消申请，请等待对方确认" }); return;
    }

    if (otherRequested) {
      // 对方已申请 → 本方同意 → 双方一致取消
      const updated = await db.transaction(async (tx) => {
        // 回滚方案和任务状态
        await tx.update(applicationsTable)
          .set({ status: "待审核" })
          .where(eq(applicationsTable.id, i.proposalId));
        await tx.update(tasksTable)
          .set({ status: "招募中", isClosed: false } as any)
          .where(eq(tasksTable.id, i.taskId));
        const [u] = await tx.update(orderIntentsTable)
          .set({ status: "已取消", cancelReason: i.cancelReason ?? trimmedReason, updatedAt: new Date() })
          .where(eq(orderIntentsTable.id, id))
          .returning();
        // 双方通知
        await tx.insert(notificationsTable).values([
          {
            userId: otherId,
            type: "order",
            title: "订单意向已取消（双方同意）",
            content: `《${i.title}》双方已同意取消订单意向。原因：${i.cancelReason ?? trimmedReason}`,
            relatedId: id, relatedType: "order_intent",
          },
          {
            userId: uid,
            type: "order",
            title: "订单意向已取消",
            content: `《${i.title}》订单意向已取消。`,
            relatedId: id, relatedType: "order_intent",
          },
        ]);
        return u;
      });

      await logActivity({
        actorUserId: uid, action: "intent.cancel",
        targetType: "order_intent", targetId: id,
        relatedTaskId: i.taskId, relatedApplicationId: i.proposalId, relatedOrderIntentId: id,
        note: `双方同意取消。原因：${trimmedReason}`,
      });
      sendNotificationEmail(otherId, {
        subject: "【欧雷猫】订单意向已取消",
        title: "订单意向已取消（双方同意）",
        body: `《${i.title}》双方已同意取消订单意向。原因：${i.cancelReason ?? trimmedReason}`,
        ctaPath: `/order-intents/${id}`,
        ctaText: "查看详情",
      });
      res.json(await enrichIntent(updated)); return;
    }

    // 首次申请取消 → 进入"取消协商中"，等待对方确认
    const updated = await db.transaction(async (tx) => {
      const [u] = await tx.update(orderIntentsTable)
        .set({
          status: "取消协商中",
          cancelRequestedBy: uid,
          cancelReason: trimmedReason,
          cancelRequestedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(orderIntentsTable.id, id))
        .returning();
      // 通知对方
      await tx.insert(notificationsTable).values({
        userId: otherId,
        type: "order",
        title: "对方申请取消订单意向",
        content: `《${i.title}》对方申请取消。原因：${trimmedReason}。如你同意，请进入订单意向页确认取消；如不同意，请联系平台客服。⚠️ 频繁取消会影响账号信用。`,
        relatedId: id, relatedType: "order_intent",
      });
      return u;
    });

    await logActivity({
      actorUserId: uid, action: "intent.request_cancel",
      targetType: "order_intent", targetId: id,
      relatedTaskId: i.taskId, relatedApplicationId: i.proposalId, relatedOrderIntentId: id,
      note: `申请取消，原因：${trimmedReason}`,
    });
    sendNotificationEmail(otherId, {
      subject: "【欧雷猫】对方申请取消订单意向",
      title: "对方申请取消订单意向",
      body: `《${i.title}》对方申请取消。原因：${trimmedReason}。如你同意，请进入订单意向页确认取消；如不同意，请联系平台客服。`,
      ctaPath: `/order-intents/${id}`,
      ctaText: "查看订单意向",
    });
    res.json(await enrichIntent(updated)); return;
  }

  // ─── V7.8-J2.3: 拒绝取消申请 / 提交申诉 ─────────────────────────────────
  if (action === "reject_cancel") {
    if (i.status !== "取消协商中") {
      res.status(409).json({ error: `当前状态「${i.status}」无法提交申诉` }); return;
    }
    if (i.cancelRequestedBy === null) {
      res.status(409).json({ error: "当前没有待处理的取消申请" }); return;
    }
    if (i.cancelRequestedBy === uid) {
      res.status(409).json({ error: "你自己发起的取消申请，不能对自己申诉" }); return;
    }

    const trimmedReason = reason ? String(reason).trim() : "";
    if (trimmedReason.length < 5) {
      res.status(400).json({ error: "申诉原因至少 5 个字" }); return;
    }

    const updated = await db.transaction(async (tx) => {
      const [u] = await tx.update(orderIntentsTable)
        .set({
          status: "取消申诉中",
          cancelRejectedBy: uid,
          cancelRejectReason: trimmedReason,
          cancelDisputedAt: new Date(),
          updatedAt: new Date(),
        } as any)
        .where(eq(orderIntentsTable.id, id))
        .returning();

      // 写 report 记录，后台「举报/纠纷」可查
      await tx.insert(reportsTable).values({
        reporterId: uid,
        targetType: "order_intent",
        targetId: id,
        category: "取消争议",
        reason: "取消争议",
        description: trimmedReason,
        mediaIds: [],
        status: "pending",
      } as any);

      // 通知申请取消的一方
      await tx.insert(notificationsTable).values({
        userId: otherId,
        type: "order",
        title: "对方不同意取消订单意向",
        content: `《${i.title}》对方不同意取消，已提交申诉。申诉原因：${trimmedReason}。平台介入后会另行通知你，请耐心等待。`,
        relatedId: id, relatedType: "order_intent",
      });

      // 通知所有管理员
      const admins = await tx.select({ id: usersTable.id }).from(usersTable)
        .where(or(eq(usersTable.role, "admin"), eq(usersTable.role, "super_admin")));
      for (const a of admins) {
        await tx.insert(notificationsTable).values({
          userId: a.id,
          type: "report",
          title: "[管理员] 取消争议需处理",
          content: `订单意向 #${id}《${i.title}》发生取消争议，需平台介入处理。申诉方：${req.user!.nickname ?? uid}`,
          relatedId: id, relatedType: "order_intent",
        }).catch(() => {});
      }

      return u;
    });

    await logActivity({
      actorUserId: uid, action: "intent.reject_cancel",
      targetType: "order_intent", targetId: id,
      relatedTaskId: i.taskId, relatedApplicationId: i.proposalId, relatedOrderIntentId: id,
      note: `拒绝取消申请并申诉，原因：${trimmedReason}`,
    });

    sendNotificationEmail(otherId, {
      subject: "【欧雷猫】对方不同意取消订单意向",
      title: "对方不同意取消",
      body: `《${i.title}》对方不同意取消，已提交申诉。申诉原因：${trimmedReason}。平台介入后会另行通知，请耐心等待。`,
      ctaPath: `/order-intents/${id}`,
      ctaText: "查看订单意向",
    });

    res.json(await enrichIntent(updated)); return;
  }

  res.status(400).json({ error: "未知操作" });
});

export default router;
