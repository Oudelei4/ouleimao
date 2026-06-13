import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { applicationsTable, usersTable, tasksTable, notificationsTable, sellerPayoutAccountsTable } from "@workspace/db";
import { sendNotificationEmail } from "../lib/notify";
import { eq, and, ne } from "drizzle-orm";

// V7.6-B9.1: 撤回/取消方案视为"对用户不可见"
const HIDDEN_APPLICATION_STATUSES = new Set(["已撤回", "已删除", "已取消", "withdrawn", "deleted", "cancelled", "canceled"]);

// V7.6-C2-A: 24 小时有效期（毫秒）
export const APP_EXPIRY_MS = 24 * 60 * 60 * 1000;

/** V7.6-C2-A: 计算方案是否已过 24h 有效期（仅对"待审核"状态方案适用） */
export function computeIsExpired(app: { status: string | null; createdAt: Date }): boolean {
  if (app.status !== "待审核") return false;
  return Date.now() - app.createdAt.getTime() > APP_EXPIRY_MS;
}

import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";

const router: IRouter = Router();

router.get("/tasks/:taskId/applications", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const taskId = parseInt(raw, 10);
  if (isNaN(taskId)) { res.status(400).json({ error: "Invalid taskId" }); return; }

  const rawItems = await db.select().from(applicationsTable).where(eq(applicationsTable.taskId, taskId));
  // V7.6-B9.1: 公开列表过滤掉撤回/删除/取消（含管理员一并隐藏，避免在普通详情页面误展示）
  const items = rawItems.filter(a => !HIDDEN_APPLICATION_STATUSES.has(String(a.status ?? "")));
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));

  const result = await Promise.all(items.map(async (a) => {
    const [applicant] = await db.select().from(usersTable).where(eq(usersTable.id, a.applicantId));
    return {
      id: a.id,
      taskId: a.taskId,
      taskTitle: task?.title ?? "",
      applicantId: a.applicantId,
      applicantNickname: applicant?.nickname ?? "用户",
      applicantAvatar: applicant?.avatar ?? null,
      applicantHasDeposit: applicant?.hasDeposit ?? false,
      applicantCreditScore: applicant?.creditScore ?? 100,
      quoteAmount: a.quoteAmount,
      period: a.period,
      deliverables: a.deliverables,
      revisionCount: a.revisionCount,
      supportPhased: a.supportPhased,
      needDeposit: a.needDeposit,
      depositAmount: a.depositAmount,
      ownershipNotes: a.ownershipNotes,
      description: a.description,
      planNotes: a.planNotes,
      needBuyerProvide: a.needBuyerProvide,
      allowShowcase: a.allowShowcase,
      status: a.status,
      // V7.6-C2-A
      isExpired: computeIsExpired(a),
      expiresAt: new Date(a.createdAt.getTime() + APP_EXPIRY_MS).toISOString(),
      interestStatus: a.interestStatus,
      completenessScore: a.completenessScore,
      createdAt: a.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

// V6.4: 计算方案完整度（0-100）
function calcCompleteness(a: { description: string; planNotes: string | null; needBuyerProvide: string | null; deliverables: string; period: string; supportPhased: boolean }): number {
  let score = 0;
  if (a.description && String(a.description).trim().length >= 30) score += 25;
  else if (a.description && String(a.description).trim().length >= 10) score += 12;
  if (a.deliverables && String(a.deliverables).trim().length >= 5) score += 15;
  if (a.period != null && String(a.period).trim().length >= 2) score += 10;
  if (a.planNotes && String(a.planNotes).trim().length >= 10) score += 25;
  if (a.needBuyerProvide && String(a.needBuyerProvide).trim().length >= 5) score += 15;
  if (a.supportPhased) score += 10;
  return Math.min(100, score);
}

// V6.4: 买家标记方案为「感兴趣 / 不合适 / 撤销标记」
router.patch("/applications/:id/interest", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [app] = await db.select().from(applicationsTable).where(eq(applicationsTable.id, id));
  if (!app) { res.status(404).json({ error: "方案不存在" }); return; }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, app.taskId));
  if (!task || task.publisherId !== req.user!.id) { res.status(403).json({ error: "只有需求发布者可以标记" }); return; }
  const status = req.body?.status;
  if (status !== null && status !== "感兴趣" && status !== "不合适") {
    res.status(400).json({ error: "无效的状态" }); return;
  }
  const [next] = await db.update(applicationsTable).set({ interestStatus: status }).where(eq(applicationsTable.id, id)).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "application.mark_interest",
    targetType: "application",
    targetId: id,
    relatedTaskId: app.taskId,
    relatedApplicationId: id,
    note: `买家标记：${status ?? "撤销标记"}`,
  });
  res.json({ id: next.id, interestStatus: next.interestStatus });
});

// V6.4: 创作者撤回方案
router.post("/applications/:id/withdraw", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [app] = await db.select().from(applicationsTable).where(eq(applicationsTable.id, id));
  if (!app) { res.status(404).json({ error: "方案不存在" }); return; }
  if (app.applicantId !== req.user!.id) { res.status(403).json({ error: "只能撤回自己的方案" }); return; }
  if (app.status === "已被选择") { res.status(400).json({ error: "已被选择的方案不能撤回" }); return; }
  if (app.status === "已撤回") { res.status(400).json({ error: "已撤回过了" }); return; }
  const [next] = await db.update(applicationsTable).set({ status: "已撤回" }).where(eq(applicationsTable.id, id)).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "application.withdraw",
    targetType: "application",
    targetId: id,
    relatedTaskId: app.taskId,
    relatedApplicationId: id,
    note: `撤回方案`,
  });
  res.json({ id: next.id, status: next.status });
});

router.post("/tasks/:taskId/applications", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const taskId = parseInt(raw, 10);
  if (isNaN(taskId)) { res.status(400).json({ error: "Invalid taskId" }); return; }

  const { quoteAmount, period, deliverables, revisionCount, supportPhased, needDeposit, depositAmount, ownershipNotes, description, planNotes, needBuyerProvide, allowShowcase } = req.body;
  if (!quoteAmount || !period || !deliverables || !description) {
    res.status(400).json({ error: "请填写报价、周期、交付物与方案说明" }); return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) { res.status(404).json({ error: "需求不存在" }); return; }
  if (task.publisherId === req.user!.id) { res.status(400).json({ error: "不能给自己的需求提交方案" }); return; }
  if (task.status !== "招募中") { res.status(400).json({ error: `需求当前状态为「${task.status}」，不接受新方案` }); return; }
  if (task.isClosed) { res.status(400).json({ error: "该需求已关闭招募，不再接受新方案" }); return; }

  // 收款账户校验：投方案前需有至少一个已核验的收款账户
  const [payoutAccount] = await db.select().from(sellerPayoutAccountsTable)
    .where(and(
      eq(sellerPayoutAccountsTable.userId, req.user!.id),
      eq(sellerPayoutAccountsTable.status, "verified"),
    ));
  if (!payoutAccount) {
    res.status(400).json({
      error: "投方案前需先绑定并通过核验的收款账户。请前往「我的」→「我的收款账户」完成绑定。",
      code: "PAYOUT_ACCOUNT_REQUIRED",
    });
    return;
  }

  // 一人一单去重（V8.1-D1：只在有效申请时阻止；已撤回/已失效/已取消/已删除允许重新提交）
  const VALID_STATUSES = new Set(["待审核", "已被选择"]);
  const existing = await db.select().from(applicationsTable)
    .where(and(eq(applicationsTable.taskId, taskId), eq(applicationsTable.applicantId, req.user!.id)));
  const hasValidApp = existing.some(a => VALID_STATUSES.has(a.status ?? ""));
  if (hasValidApp) { res.status(400).json({ error: "你已提交过有效方案，可修改或撤回后再操作。" }); return; }

  const completenessScore = calcCompleteness({
    description, planNotes: planNotes ?? null, needBuyerProvide: needBuyerProvide ?? null,
    deliverables, period, supportPhased: supportPhased ?? false,
  });
  const [app] = await db.insert(applicationsTable).values({
    taskId,
    applicantId: req.user!.id,
    quoteAmount: parseInt(quoteAmount, 10),
    period, deliverables,
    revisionCount: revisionCount ?? 2,
    supportPhased: supportPhased ?? false,
    needDeposit: needDeposit ?? false,
    depositAmount: depositAmount ?? null,
    ownershipNotes: ownershipNotes ?? null,
    description,
    planNotes: planNotes ?? null,
    needBuyerProvide: needBuyerProvide ?? null,
    allowShowcase: allowShowcase ?? true,
    completenessScore,
  }).returning();

  // 通知买家：relatedId 存 taskId，前端 case "application" → /tasks/:taskId?tab=applications
  await db.insert(notificationsTable).values({
    userId: task.publisherId,
    type: "application",
    title: "你的需求收到新方案",
    content: `《${task.title}》收到新报价 ¥${app.quoteAmount} · ${app.period}`,
    relatedId: taskId, relatedType: "application",
  });
  sendNotificationEmail(task.publisherId, {
    subject: "【欧雷猫】你的需求收到新方案",
    title: "你的需求收到新方案",
    body: `《${task.title}》收到了新报价 ¥${app.quoteAmount}，报价周期：${app.period}，快来看看吧！`,
    ctaPath: `/tasks/${taskId}?tab=applications`,
    ctaText: "查看方案",
  });

  await logActivity({
    actorUserId: req.user!.id,
    action: "application.submit",
    targetType: "application",
    targetId: app.id,
    relatedTaskId: taskId,
    relatedApplicationId: app.id,
    note: `提交方案：¥${app.quoteAmount} · ${app.period}`,
  });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  res.status(201).json({
    id: app.id, taskId: app.taskId, taskTitle: task.title,
    applicantId: app.applicantId,
    applicantNickname: user?.nickname ?? "我",
    applicantAvatar: user?.avatar ?? null,
    applicantHasDeposit: user?.hasDeposit ?? false,
    applicantCreditScore: user?.creditScore ?? 100,
    quoteAmount: app.quoteAmount, period: app.period, deliverables: app.deliverables,
    revisionCount: app.revisionCount, supportPhased: app.supportPhased,
    needDeposit: app.needDeposit, depositAmount: app.depositAmount,
    ownershipNotes: app.ownershipNotes, description: app.description, status: app.status,
    planNotes: app.planNotes, needBuyerProvide: app.needBuyerProvide, allowShowcase: app.allowShowcase,
    isExpired: false,
    expiresAt: new Date(app.createdAt.getTime() + APP_EXPIRY_MS).toISOString(),
    createdAt: app.createdAt.toISOString(),
  });
});

router.get("/applications/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rawItems = await db.select().from(applicationsTable).where(eq(applicationsTable.applicantId, req.user!.id));
  // V7.6-B9.1: 默认隐藏已撤回；显式传 ?includeWithdrawn=1 才返回
  const includeWithdrawn = String(req.query.includeWithdrawn ?? "") === "1";
  const items = includeWithdrawn ? rawItems : rawItems.filter(a => !HIDDEN_APPLICATION_STATUSES.has(String(a.status ?? "")));
  const [me] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  const result = await Promise.all(items.map(async (a) => {
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, a.taskId));
    return {
      id: a.id,
      taskId: a.taskId,
      taskTitle: task?.title ?? "",
      applicantId: a.applicantId,
      applicantNickname: me?.nickname ?? "我",
      applicantAvatar: me?.avatar ?? null,
      applicantHasDeposit: false,
      applicantCreditScore: 100,
      quoteAmount: a.quoteAmount,
      period: a.period,
      deliverables: a.deliverables,
      revisionCount: a.revisionCount,
      supportPhased: a.supportPhased,
      needDeposit: a.needDeposit,
      depositAmount: a.depositAmount,
      ownershipNotes: a.ownershipNotes,
      description: a.description,
      status: a.status,
      isExpired: computeIsExpired(a),
      expiresAt: new Date(a.createdAt.getTime() + APP_EXPIRY_MS).toISOString(),
      createdAt: a.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

export default router;
