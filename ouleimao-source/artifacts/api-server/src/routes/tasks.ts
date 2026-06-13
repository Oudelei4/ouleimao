import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { tasksTable, usersTable, clarificationsTable, clarificationRepliesTable, commentsTable } from "@workspace/db";
import { eq, and, gte, lte, ilike, or, inArray } from "drizzle-orm";
import { applicationsTable, orderIntentsTable, paymentOrdersTable } from "@workspace/db";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { expandMediaIds, expandMediaIdsForViewer, sanitizeOwnedMediaIds } from "./storage";
import { attachUser } from "../lib/auth";
import { publicPublishLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

async function enrichTask(task: typeof tasksTable.$inferSelect) {
  const [publisher] = await db.select().from(usersTable).where(eq(usersTable.id, task.publisherId));
  const media = await expandMediaIds((task as any).mediaIds);
  return {
    media,
    mediaIds: (task as any).mediaIds ?? [],
    id: task.id,
    title: task.title,
    category: task.category,
    budgetType: task.budgetType,
    budgetMin: task.budgetMin,
    budgetMax: task.budgetMax,
    budgetFixed: task.budgetFixed,
    deadline: task.deadline,
    isUrgent: task.isUrgent,
    needDeposit: task.needDeposit,
    depositAmount: task.depositAmount,
    allowPhased: task.allowPhased,
    allowNegotiate: task.allowNegotiate,
    applicationCount: task.applicationCount,
    commentCount: task.commentCount,
    clarificationCount: task.clarificationCount,
    status: task.status,
    publisherId: task.publisherId,
    publisherNickname: publisher?.nickname ?? "用户",
    publisherAvatar: publisher?.avatar ?? null,
    publisherCreditScore: publisher?.creditScore ?? 100,
    isOfficialExample: task.isOfficialExample,
    deliveryDays: (task as any).deliveryDays ?? null,
    isClosed: (task as any).isClosed ?? false,
    isHidden: (task as any).isHidden ?? false,
    createdAt: task.createdAt.toISOString(),
    videoType: task.videoType,
    videoDuration: task.videoDuration,
    matchTags: (task as any).matchTags ?? [],
    recommendedProviderTypes: (task as any).recommendedProviderTypes ?? [],
  };
}

function clampDeliveryDays(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = parseInt(String(v), 10);
  if (Number.isNaN(n)) return null;
  return Math.min(365, Math.max(1, n));
}

router.get("/tasks", async (req, res): Promise<void> => {
  const { category, status, page, sort, depositRequired } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let allTasks = await db.select().from(tasksTable);

  // V7.3: 公开列表过滤已删除/已隐藏/已关闭
  allTasks = allTasks.filter((t: any) => !t.isDeleted && !t.isHidden && !t.isClosed);

  if (category && typeof category === "string") {
    allTasks = allTasks.filter(t => t.category === category);
  }
  if (status && typeof status === "string") {
    allTasks = allTasks.filter(t => t.status === status);
  }
  // V8.1-D1: 只看需保证金筛选
  if (depositRequired === "true") {
    allTasks = allTasks.filter((t: any) => t.needDeposit === true);
  }
  // V8.2-B: 按 matchTag 筛选（如"低门槛体验"）
  const { tag } = req.query;
  if (tag && typeof tag === "string") {
    allTasks = allTasks.filter((t: any) => Array.isArray(t.matchTags) && t.matchTags.includes(tag));
  }

  // V7.6-C1.4 排序
  const sortKey = String(sort ?? "latest");
  if (sortKey === "highest") {
    allTasks.sort((a, b) => {
      const va = (a as any).budgetFixed ?? (a as any).budgetMax ?? (a as any).budgetMin ?? 0;
      const vb = (b as any).budgetFixed ?? (b as any).budgetMax ?? (b as any).budgetMin ?? 0;
      return vb - va;
    });
  } else if (sortKey === "hottest") {
    allTasks.sort((a, b) => (b.applicationCount ?? 0) - (a.applicationCount ?? 0));
  } else if (sortKey === "deadline") {
    allTasks.sort((a, b) => {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });
  } else {
    // latest (default)
    allTasks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const total = allTasks.length;
  const paginated = allTasks.slice((pageNum - 1) * pageSize, pageNum * pageSize);
  const tasks = await Promise.all(paginated.map(enrichTask));

  res.json({ tasks, total, page: pageNum, pageSize });
});

router.post("/tasks", requireAuth as any, publicPublishLimiter, async (req: AuthedRequest, res): Promise<void> => {
  const { title, category, description, budgetType, deadline, publishMode,
          budgetMin, budgetMax, budgetFixed } = req.body;
  if (!title || !category || !description || !budgetType || !deadline) {
    res.status(400).json({ error: "请填写标题、品类、描述、预算类型和截止时间" });
    return;
  }
  const risk = checkPublishTexts(title, description);
  if (!risk.ok) { res.status(400).json({ error: risk.reason }); return; }
  // V8.1-D1: 保证金字段处理
  const rawNeedDeposit = req.body.needDeposit === true || req.body.needDeposit === "true";
  let rawDepositAmount: number | null = null;
  if (rawNeedDeposit) {
    const da = parseInt(String(req.body.depositAmount ?? "0"), 10);
    if (isNaN(da) || da < 1000) {
      res.status(400).json({ error: "保证金最小为 ¥10（1000 分）" }); return;
    }
    // 不得超过预算上限（预算以元存储，depositAmount 以分存储）
    const budgetCapYuan = budgetMax ? parseInt(String(budgetMax), 10) : budgetFixed ? parseInt(String(budgetFixed), 10) : null;
    if (budgetCapYuan && da > budgetCapYuan * 100) {
      res.status(400).json({ error: `保证金不得超过预算上限（¥${budgetCapYuan}）` }); return;
    }
    if (!budgetCapYuan && da > 100000) {
      res.status(400).json({ error: "无预算上限时保证金最大为 ¥1000" }); return;
    }
    rawDepositAmount = da;
  }

  const [task] = await db.insert(tasksTable).values({
    publisherId: req.user!.id,
    title,
    category,
    description,
    budgetType,
    budgetMin: budgetMin ?? null,
    budgetMax: budgetMax ?? null,
    budgetFixed: budgetFixed ?? null,
    deadline,
    publishMode: publishMode ?? "quick",
    deliveryDays: clampDeliveryDays(req.body?.deliveryDays),
    guaranteeRequirement: ["none", "suggested", "required"].includes(req.body?.guaranteeRequirement)
      ? req.body.guaranteeRequirement : "none",
    needDeposit: rawNeedDeposit,
    depositAmount: rawDepositAmount,
    matchTags: Array.isArray(req.body.matchTags) ? req.body.matchTags : [],
    recommendedProviderTypes: Array.isArray(req.body.recommendedProviderTypes) ? req.body.recommendedProviderTypes : [],
  } as any).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "task.publish",
    targetType: "task",
    targetId: task.id,
    relatedTaskId: task.id,
    note: `发布需求《${task.title}》`,
  });
  const enriched = await enrichTask(task);
  res.status(201).json(enriched);
});

router.get("/tasks/featured", async (_req, res): Promise<void> => {
  const tasks = (await db.select().from(tasksTable))
    .filter((t: any) => !t.isDeleted && !t.isHidden && !t.isClosed)
    .slice(0, 8);
  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(enriched);
});

router.get("/tasks/video", async (req, res): Promise<void> => {
  const { videoType, duration, page } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let allTasks = await db.select().from(tasksTable);
  allTasks = allTasks.filter((t: any) => !t.isDeleted && !t.isHidden && !t.isClosed);
  allTasks = allTasks.filter(t => t.category === "AI视频" || t.videoType !== null);

  if (videoType && typeof videoType === "string") {
    allTasks = allTasks.filter(t => t.videoType === videoType);
  }
  if (duration && typeof duration === "string") {
    allTasks = allTasks.filter(t => t.videoDuration === duration);
  }

  const total = allTasks.length;
  const paginated = allTasks.slice((pageNum - 1) * pageSize, pageNum * pageSize);
  const tasks = await Promise.all(paginated.map(enrichTask));

  res.json({ tasks, total, page: pageNum, pageSize });
});

router.get("/tasks/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const tasks = (await db.select().from(tasksTable).where(eq(tasksTable.publisherId, req.user!.id)))
    .filter((t: any) => !t.isDeleted);
  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(enriched);
});

router.get("/tasks/:id", attachUser as any, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  // V7.3：已软删→404；已隐藏/已关闭→仅作者与管理员可见
  const u = (req as AuthedRequest).user;
  const isOwner = !!u && u.id === task.publisherId;
  const isAdmin = !!u && (u.role === "admin" || u.role === "super_admin");
  if ((task as any).isDeleted) { res.status(404).json({ error: "Task not found" }); return; }
  if (((task as any).isHidden || (task as any).isClosed) && !isOwner && !isAdmin) {
    res.status(404).json({ error: "Task not found" }); return;
  }

  const [publisher] = await db.select().from(usersTable).where(eq(usersTable.id, task.publisherId));

  res.json({
    id: task.id,
    title: task.title,
    category: task.category,
    description: task.description,
    budgetType: task.budgetType,
    budgetMin: task.budgetMin,
    budgetMax: task.budgetMax,
    budgetFixed: task.budgetFixed,
    deadline: task.deadline,
    isUrgent: task.isUrgent,
    needDeposit: task.needDeposit,
    depositAmount: task.depositAmount,
    allowPhased: task.allowPhased,
    allowNegotiate: task.allowNegotiate,
    publicComments: task.publicComments,
    deliverables: task.deliverables,
    revisionCount: task.revisionCount,
    ownershipNotes: task.ownershipNotes,
    status: task.status,
    publisherId: task.publisherId,
    publisherNickname: publisher?.nickname ?? "用户",
    publisherAvatar: publisher?.avatar ?? null,
    publisherCreditScore: publisher?.creditScore ?? 100,
    isOfficialExample: task.isOfficialExample,
    deliveryDays: (task as any).deliveryDays ?? null,
    isClosed: (task as any).isClosed ?? false,
    isHidden: (task as any).isHidden ?? false,
    applicationCount: task.applicationCount,
    clarificationCount: task.clarificationCount,
    commentCount: task.commentCount,
    refImages: task.refImages,
    media: await expandMediaIdsForViewer((task as any).mediaIds, {
      viewerId: u?.id ?? null,
      isAdmin,
      ownerId: task.publisherId,
    }),
    mediaIds: (task as any).mediaIds ?? [],
    videoType: task.videoType,
    videoDuration: task.videoDuration,
    videoRatio: task.videoRatio,
    platform: task.platform,
    needScript: task.needScript,
    needVoiceover: task.needVoiceover,
    needSubtitle: task.needSubtitle,
    isCommercial: task.isCommercial,
    isExclusive: task.isExclusive,
    guaranteeRequirement: (task as any).guaranteeRequirement ?? "none",
    matchTags: (task as any).matchTags ?? [],
    recommendedProviderTypes: (task as any).recommendedProviderTypes ?? [],
    createdAt: task.createdAt.toISOString(),
  });
});

// V7.3: 作者编辑/关闭/隐藏/恢复（PATCH）；V7.8-D: 管理员可 hide/unhide 任何帖
router.patch("/tasks/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) { res.status(404).json({ error: "不存在" }); return; }
  const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
  const isOwner = task.publisherId === req.user!.id;
  const b = req.body || {};
  const adminOnlyActions = ["hide", "unhide"];
  if (!isOwner && !(isAdmin && adminOnlyActions.includes(b.action))) {
    res.status(403).json({ error: "无权限" }); return;
  }
  if ((task as any).isOfficialExample && !isAdmin) { res.status(403).json({ error: "官方示例不可编辑" }); return; }
  const upd: any = {};
  if (b.title !== undefined) upd.title = String(b.title).slice(0, 80);
  if (b.description !== undefined) upd.description = String(b.description).slice(0, 5000);
  if (b.category !== undefined) upd.category = String(b.category).slice(0, 30);
  if (b.budgetMin !== undefined) upd.budgetMin = b.budgetMin === null ? null : parseInt(String(b.budgetMin), 10);
  if (b.budgetMax !== undefined) upd.budgetMax = b.budgetMax === null ? null : parseInt(String(b.budgetMax), 10);
  if (b.budgetFixed !== undefined) upd.budgetFixed = b.budgetFixed === null ? null : parseInt(String(b.budgetFixed), 10);
  if (b.deliveryDays !== undefined) upd.deliveryDays = clampDeliveryDays(b.deliveryDays);
  if (b.deadline !== undefined && b.deadline) upd.deadline = b.deadline;
  if (b.mediaIds !== undefined) upd.mediaIds = await sanitizeOwnedMediaIds(b.mediaIds, req.user!.id);
  // V8.1-D1: 保证金字段编辑
  if (b.needDeposit !== undefined) {
    const nd = b.needDeposit === true || b.needDeposit === "true";
    upd.needDeposit = nd;
    if (nd && b.depositAmount !== undefined) {
      const da = parseInt(String(b.depositAmount), 10);
      upd.depositAmount = (!isNaN(da) && da >= 1000) ? da : null;
    }
    if (!nd) upd.depositAmount = null;
  }
  if (Array.isArray(b.matchTags)) upd.matchTags = b.matchTags;
  if (Array.isArray(b.recommendedProviderTypes)) upd.recommendedProviderTypes = b.recommendedProviderTypes;
  if (b.action === "close") upd.isClosed = true;
  if (b.action === "reopen") { upd.isClosed = false; upd.isHidden = false; }
  if (b.action === "hide") upd.isHidden = true;
  if (b.action === "unhide") upd.isHidden = false;
  if (Object.keys(upd).length === 0) { res.status(400).json({ error: "无可更新字段" }); return; }
  const [next] = await db.update(tasksTable).set(upd).where(eq(tasksTable.id, id)).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "task.update",
    targetType: "task",
    targetId: id,
    relatedTaskId: id,
    note: b.action ? `动作=${b.action}` : "字段编辑",
  });
  const enriched = await enrichTask(next);
  res.json(enriched);
});

// V7.3: 作者删除（有已付款订单→禁止删；否则软删）；V7.8-D: 有方案/意向不再阻断，改为软关闭
router.delete("/tasks/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) { res.status(404).json({ error: "不存在" }); return; }
  if (task.publisherId !== req.user!.id) { res.status(403).json({ error: "无权限" }); return; }
  if ((task as any).isOfficialExample) { res.status(403).json({ error: "官方示例不可删除" }); return; }

  // 只有已付款订单才阻止删除（有方案/未付款意向允许发布者关闭）
  const paidOrders = await db.select({ id: paymentOrdersTable.id })
    .from(paymentOrdersTable)
    .where(and(eq(paymentOrdersTable.taskId, id), eq(paymentOrdersTable.paymentStatus, "paid")));
  if (paidOrders.length > 0) {
    res.status(409).json({
      error: "已有已付款订单，禁止删除。如需关闭，请先走取消/退款流程。",
      paidOrderCount: paidOrders.length,
    });
    return;
  }
  await db.update(tasksTable).set({ isDeleted: true, isHidden: true, isClosed: true } as any).where(eq(tasksTable.id, id));
  await logActivity({
    actorUserId: req.user!.id, action: "task.delete", targetType: "task", targetId: id, relatedTaskId: id,
    note: `软删除：${task.title}`,
  });
  res.json({ ok: true, soft: true });
});

router.get("/tasks/:id/clarifications", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const items = await db.select().from(clarificationsTable)
    .where(and(eq(clarificationsTable.taskId, id), eq(clarificationsTable.isDeleted, false)));
  const clarIds = items.map(c => c.id);
  const replies = clarIds.length
    ? await db.select().from(clarificationRepliesTable)
        .where(and(
          inArray(clarificationRepliesTable.clarificationId, clarIds),
          eq(clarificationRepliesTable.isDeleted, false),
        ))
    : [];
  const userIds = Array.from(new Set([
    ...items.map(c => c.userId),
    ...replies.map(r => r.userId),
    ...replies.map(r => r.replyToUserId).filter((x): x is number => typeof x === "number"),
  ]));
  const users = userIds.length
    ? await db.select({ id: usersTable.id, nickname: usersTable.nickname, avatar: usersTable.avatar }).from(usersTable).where(inArray(usersTable.id, userIds))
    : [];
  const uMap = new Map(users.map(u => [u.id, u]));
  const repliesByClar = new Map<number, any[]>();
  for (const r of replies) {
    const arr = repliesByClar.get(r.clarificationId) ?? [];
    arr.push({
      id: r.id,
      clarificationId: r.clarificationId,
      userId: r.userId,
      userNickname: uMap.get(r.userId)?.nickname ?? `用户${r.userId}`,
      userAvatar: uMap.get(r.userId)?.avatar ?? null,
      content: r.content,
      replyToUserId: r.replyToUserId,
      replyToNickname: r.replyToUserId ? (uMap.get(r.replyToUserId)?.nickname ?? `用户${r.replyToUserId}`) : null,
      createdAt: r.createdAt.toISOString(),
    });
    repliesByClar.set(r.clarificationId, arr);
  }
  for (const arr of repliesByClar.values()) {
    arr.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }
  const result = items.map((c) => ({
    id: c.id,
    taskId: c.taskId,
    userId: c.userId,
    userNickname: uMap.get(c.userId)?.nickname ?? "用户",
    userAvatar: uMap.get(c.userId)?.avatar ?? null,
    question: c.question,
    answer: c.answer,
    replies: repliesByClar.get(c.id) ?? [],
    createdAt: c.createdAt.toISOString(),
  }));
  res.json(result);
});

router.post("/tasks/:id/clarifications", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const question = String(req.body?.question ?? "").trim();
  if (!question) { res.status(400).json({ error: "请输入问题内容" }); return; }
  if (question.length > 500) { res.status(400).json({ error: "问题不能超过 500 字" }); return; }

  const [c] = await db.insert(clarificationsTable).values({
    taskId: id, userId: req.user!.id, question,
  }).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "task.clarify",
    targetType: "clarification",
    targetId: c.id,
    relatedTaskId: id,
    note: question.slice(0, 80),
  });
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  res.status(201).json({
    id: c.id, taskId: c.taskId, userId: c.userId,
    userNickname: u?.nickname ?? "用户", userAvatar: u?.avatar ?? null,
    question: c.question, answer: c.answer, replies: [],
    createdAt: c.createdAt.toISOString(),
  });
});

// V7.6-B9: 问答回复（一层）— 任何登录用户可回复，含 @某人
router.post("/tasks/:taskId/clarifications/:cid/replies", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const taskId = parseInt(String(req.params.taskId), 10);
  const cid = parseInt(String(req.params.cid), 10);
  if (isNaN(taskId) || isNaN(cid)) { res.status(400).json({ error: "无效id" }); return; }
  const content = String(req.body?.content ?? "").trim();
  if (!content) { res.status(400).json({ error: "请输入回复内容" }); return; }
  if (content.length > 500) { res.status(400).json({ error: "回复不能超过 500 字" }); return; }
  const [clar] = await db.select().from(clarificationsTable).where(eq(clarificationsTable.id, cid));
  if (!clar || clar.isDeleted || clar.taskId !== taskId) { res.status(404).json({ error: "问题不存在" }); return; }
  let replyToUserId: number | null = clar.userId; // 默认回复给提问者
  if (req.body?.replyToUserId != null) {
    const r = Number(req.body.replyToUserId);
    if (!Number.isInteger(r)) { res.status(400).json({ error: "无效的回复目标" }); return; }
    // 仅允许回复：提问者 / 本问题下已存在的回复人
    const validIds = new Set<number>([clar.userId]);
    const existing = await db.select({ userId: clarificationRepliesTable.userId }).from(clarificationRepliesTable)
      .where(and(eq(clarificationRepliesTable.clarificationId, cid), eq(clarificationRepliesTable.isDeleted, false)));
    for (const e of existing) validIds.add(e.userId);
    if (!validIds.has(r)) { res.status(400).json({ error: "只能 @ 本问题下已参与的用户" }); return; }
    replyToUserId = r;
  }
  const [r] = await db.insert(clarificationRepliesTable).values({
    clarificationId: cid, taskId, userId: req.user!.id, content, replyToUserId,
  }).returning();
  await logActivity({
    actorUserId: req.user!.id, action: "task.clarify_reply", targetType: "clarification_reply",
    targetId: r.id, relatedTaskId: taskId, note: content.slice(0, 80),
  });
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  const [target] = replyToUserId ? await db.select({ nickname: usersTable.nickname }).from(usersTable).where(eq(usersTable.id, replyToUserId)) : [null];
  res.status(201).json({
    id: r.id, clarificationId: cid, userId: r.userId,
    userNickname: u?.nickname ?? "用户", userAvatar: u?.avatar ?? null,
    content: r.content, replyToUserId, replyToNickname: target?.nickname ?? null,
    createdAt: r.createdAt.toISOString(),
  });
});

// V7.6-B9: 回复软删除（仅作者或管理员）
router.delete("/tasks/clarification-replies/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "无效id" }); return; }
  const [r] = await db.select().from(clarificationRepliesTable).where(eq(clarificationRepliesTable.id, id));
  if (!r || r.isDeleted) { res.status(404).json({ error: "回复不存在" }); return; }
  const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
  if (!isAdmin && r.userId !== req.user!.id) { res.status(403).json({ error: "只能删除自己的回复" }); return; }
  await db.update(clarificationRepliesTable).set({ isDeleted: true }).where(eq(clarificationRepliesTable.id, id));
  await logActivity({ actorUserId: req.user!.id, action: "task.clarify_reply_delete", targetType: "clarification_reply", targetId: id });
  res.json({ ok: true });
});

// V7.6-B9: 问题软删除（仅作者或管理员）
router.delete("/tasks/clarifications/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "无效id" }); return; }
  const [c] = await db.select().from(clarificationsTable).where(eq(clarificationsTable.id, id));
  if (!c || c.isDeleted) { res.status(404).json({ error: "问题不存在" }); return; }
  const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
  if (!isAdmin && c.userId !== req.user!.id) { res.status(403).json({ error: "只能删除自己的提问" }); return; }
  await db.update(clarificationsTable).set({ isDeleted: true }).where(eq(clarificationsTable.id, id));
  await logActivity({ actorUserId: req.user!.id, action: "task.clarify_delete", targetType: "clarification", targetId: id });
  res.json({ ok: true });
});

router.get("/tasks/:id/price-comments", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const items = await db.select().from(commentsTable).where(eq(commentsTable.taskId, id));
  const result = await Promise.all(items.map(async (c) => {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId));
    return {
      id: c.id, taskId: c.taskId, userId: c.userId,
      userNickname: user?.nickname ?? "用户",
      userAvatar: user?.avatar ?? null,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

export default router;
