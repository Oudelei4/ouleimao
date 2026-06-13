import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, tasksTable, ordersTable, reportsTable, transactionsTable,
  applicationsTable, auditLogsTable, categoriesTable, notificationsTable,
  walletsTable, feedbacksTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth.js";
import { logAdminAction } from "../lib/audit.js";

const router: IRouter = Router();

// ─── Stats ────────────────────────────────────────────────────────────────────
router.get("/admin/stats", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);
  const tasks = await db.select().from(tasksTable);
  const orders = await db.select().from(ordersTable);
  const reports = await db.select().from(reportsTable);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const newUsersToday = users.filter(u => new Date(u.createdAt) >= today).length;
  const activeTasks = tasks.filter(t => t.status === "招募中" || t.status === "沟通中" || t.status === "进行中").length;
  const pendingPaymentOrders = orders.filter(o => o.status === "待付款托管").length;
  const arbitrationOrders = orders.filter(o => o.status === "仲裁中").length;
  const pendingReports = reports.filter(r => r.status === "待处理").length;
  const [{ c: pendingFeedbacksCount = 0 } = { c: 0 }] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(feedbacksTable)
    .where(eq(feedbacksTable.status, "待处理"));

  const wallets = await db.select().from(walletsTable);
  const escrowedAmount = wallets.reduce((sum, w) => sum + w.escrowed, 0);
  const depositAmount = wallets.reduce((sum, w) => sum + w.frozenDeposit + w.taskDeposit, 0);
  const pendingWithdrawal = wallets.reduce((sum, w) => sum + w.available, 0);
  const platformFeeTotal = wallets.reduce((sum, w) => sum + w.platformFeeTotal, 0);

  res.json({
    totalUsers: users.length,
    newUsersToday,
    totalTasks: tasks.length,
    activeTasks,
    pendingPaymentOrders,
    arbitrationOrders,
    escrowedAmount,
    depositAmount,
    pendingWithdrawal,
    platformFeeTotal,
    pendingReports,
    pendingFeedbacks: pendingFeedbacksCount,
  });
});

// ─── Users ────────────────────────────────────────────────────────────────────
router.get("/admin/users", async (req, res): Promise<void> => {
  const { page, search, status } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let allUsers = await db.select().from(usersTable);
  if (search && typeof search === "string") {
    const q = search.trim().toLowerCase();
    allUsers = allUsers.filter(u =>
      u.nickname.toLowerCase().includes(q) ||
      (u.handle ?? "").toLowerCase().includes(q) ||
      (u.account ?? "").toLowerCase().includes(q)
    );
  }
  if (status && typeof status === "string") {
    allUsers = allUsers.filter(u => u.status === status);
  }

  const allOrders = await db.select().from(ordersTable);
  const allTasks = await db.select().from(tasksTable);
  const total = allUsers.length;
  const paginated = allUsers.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  const users = paginated.map(u => ({
    id: u.id,
    nickname: u.nickname,
    handle: u.handle,
    account: u.account,
    avatar: u.avatar,
    email: null,
    phone: null,
    creditScore: u.creditScore,
    hasDeposit: u.hasDeposit,
    isVerified: u.isVerified,
    status: u.status,
    role: u.role,
    mutedUntil: u.mutedUntil ? u.mutedUntil.toISOString() : null,
    bannedUntil: u.bannedUntil ? u.bannedUntil.toISOString() : null,
    taskCount: allTasks.filter(t => t.publisherId === u.id).length,
    orderCount: allOrders.filter(o => o.buyerId === u.id || o.sellerId === u.id).length,
    violationCount: (u as any).violationCount ?? 0,
    createdAt: u.createdAt.toISOString(),
  }));

  res.json({ users, total, page: pageNum });
});

// ─── Tasks ────────────────────────────────────────────────────────────────────
router.get("/admin/tasks", async (req, res): Promise<void> => {
  const { page, status } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let allTasks = await db.select().from(tasksTable);
  if (status && typeof status === "string") {
    allTasks = allTasks.filter(t => t.status === status);
  }

  const total = allTasks.length;
  const paginated = allTasks.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  const tasks = await Promise.all(paginated.map(async t => {
    const [publisher] = await db.select().from(usersTable).where(eq(usersTable.id, t.publisherId));
    return {
      id: t.id, title: t.title, category: t.category,
      budgetType: t.budgetType, budgetMin: t.budgetMin, budgetMax: t.budgetMax, budgetFixed: t.budgetFixed,
      deadline: t.deadline, isUrgent: t.isUrgent, needDeposit: t.needDeposit,
      allowPhased: t.allowPhased, allowNegotiate: t.allowNegotiate,
      applicationCount: t.applicationCount, commentCount: t.commentCount, clarificationCount: t.clarificationCount,
      status: t.status, publisherId: t.publisherId,
      publisherNickname: publisher?.nickname ?? "用户",
      publisherAvatar: publisher?.avatar ?? null,
      publisherCreditScore: publisher?.creditScore ?? 100,
      createdAt: t.createdAt.toISOString(),
      videoType: t.videoType, videoDuration: t.videoDuration,
      isHidden: t.isHidden, isClosed: t.isClosed,
    };
  }));

  res.json({ tasks, total, page: pageNum, pageSize });
});

// ─── Orders ───────────────────────────────────────────────────────────────────
router.get("/admin/orders", async (req, res): Promise<void> => {
  const { page, status } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let allOrders = await db.select().from(ordersTable);
  if (status && typeof status === "string") {
    allOrders = allOrders.filter(o => o.status === status);
  }

  const paginated = allOrders.slice((pageNum - 1) * pageSize, pageNum * pageSize);
  const result = await Promise.all(paginated.map(async o => {
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, o.taskId));
    const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, o.buyerId));
    const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, o.sellerId));
    return {
      id: o.id, taskId: o.taskId, taskTitle: task?.title ?? "",
      buyerId: o.buyerId, buyerNickname: buyer?.nickname ?? "买家", buyerAvatar: buyer?.avatar ?? null,
      sellerId: o.sellerId, sellerNickname: seller?.nickname ?? "卖家", sellerAvatar: seller?.avatar ?? null,
      amount: o.amount, status: o.status, paymentStatus: o.paymentStatus,
      isPhased: o.isPhased, stageCount: o.stageCount, deadline: o.deadline,
      createdAt: o.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

// ─── Reports ──────────────────────────────────────────────────────────────────
router.get("/admin/reports", async (req, res): Promise<void> => {
  const { page, status } = req.query;
  const pageNum = parseInt(String(page ?? "1"), 10);
  const pageSize = 20;

  let items = await db.select().from(reportsTable);
  if (status && typeof status === "string") {
    items = items.filter(r => r.status === status);
  }
  const paginated = items.slice((pageNum - 1) * pageSize, pageNum * pageSize);
  res.json(paginated.map(r => ({
    id: r.id, reporterId: r.reporterId, targetType: r.targetType, targetId: r.targetId,
    reason: r.reason, description: r.description, status: r.status,
    createdAt: r.createdAt.toISOString(),
  })));
});

// ─── Arbitrations ─────────────────────────────────────────────────────────────
router.get("/admin/arbitrations", async (_req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable);
  const arbitrationOrders = orders.filter(o => o.status === "仲裁中");
  const result = await Promise.all(arbitrationOrders.map(async o => {
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, o.taskId));
    const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, o.buyerId));
    const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, o.sellerId));
    return {
      id: o.id, orderId: o.id, orderTitle: task?.title ?? "订单",
      buyerNickname: buyer?.nickname ?? "买家", sellerNickname: seller?.nickname ?? "卖家",
      amount: o.amount, reason: "双方对交付内容存在争议", status: "待仲裁",
      createdAt: o.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

// ─── Withdrawals ──────────────────────────────────────────────────────────────
router.get("/admin/withdrawals", async (req, res): Promise<void> => {
  const { status } = req.query;
  // Mock withdrawal requests
  const mockWithdrawals = [
    { id: 1, userId: 2, userNickname: "视频创作者小明", amount: 3000, method: "微信", accountInfo: "wx_12345678", status: "待审核", adminNote: null, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 2, userId: 3, userNickname: "AI生成专家", amount: 1500, method: "支付宝", accountInfo: "alipay_user@163.com", status: "待审核", adminNote: null, createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: 3, userId: 4, userNickname: "设计达人", amount: 800, method: "银行卡", accountInfo: "工商银行 **** 6789", status: "已通过", adminNote: "已转账", createdAt: new Date(Date.now() - 86400000).toISOString() },
  ];
  const filtered = status && typeof status === "string" ? mockWithdrawals.filter(w => w.status === status) : mockWithdrawals;
  res.json(filtered);
});

// ─── Transactions ─────────────────────────────────────────────────────────────
router.get("/admin/transactions", async (_req, res): Promise<void> => {
  const txs = await db.select().from(transactionsTable);
  res.json(txs.map(t => ({
    id: t.id, userId: t.userId, type: t.type, amount: t.amount,
    description: t.description, status: t.status, relatedOrderId: t.relatedOrderId,
    createdAt: t.createdAt.toISOString(),
  })));
});

// ─── Deposits ─────────────────────────────────────────────────────────────────
router.get("/admin/deposits", async (_req, res): Promise<void> => {
  const wallets = await db.select().from(walletsTable);
  const result = await Promise.all(wallets.map(async w => {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, w.userId));
    return {
      id: w.id, userId: w.userId, userNickname: user?.nickname ?? "用户",
      depositType: "基础保证金", amount: w.frozenDeposit + w.taskDeposit,
      status: w.baseDepositStatus, createdAt: new Date().toISOString(),
    };
  }));
  res.json(result);
});

// ─── Audit Logs ───────────────────────────────────────────────────────────────
router.get("/admin/audit-logs", async (_req, res): Promise<void> => {
  const logs = await db.select().from(auditLogsTable);
  const result = await Promise.all(logs.map(async l => {
    const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, l.adminId));
    return {
      id: l.id, adminId: l.adminId, adminNickname: admin?.nickname ?? "管理员",
      action: l.action, targetType: l.targetType, targetId: l.targetId,
      note: l.note, createdAt: l.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

// ─── Categories ───────────────────────────────────────────────────────────────
router.get("/admin/categories", async (_req, res): Promise<void> => {
  const cats = await db.select().from(categoriesTable);
  res.json(cats.map(c => ({
    id: c.id, name: c.name, slug: c.slug, parentId: c.parentId,
    icon: c.icon, sortOrder: c.sortOrder, isHidden: c.isHidden,
  })));
});

router.post("/admin/categories/:id/disable", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (!cat) { res.status(404).json({ error: "分类不存在" }); return; }
  await db.update(categoriesTable).set({ isHidden: true }).where(eq(categoriesTable.id, id));
  await logAdminAction(req, "category.disable", "category", id, cat.name);
  res.json({ ok: true });
});

router.post("/admin/categories/:id/enable", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (!cat) { res.status(404).json({ error: "分类不存在" }); return; }
  await db.update(categoriesTable).set({ isHidden: false }).where(eq(categoriesTable.id, id));
  await logAdminAction(req, "category.enable", "category", id, cat.name);
  res.json({ ok: true });
});

// ─── Tasks hide/unhide ────────────────────────────────────────────────────────
router.post("/admin/tasks/:id/hide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) { res.status(404).json({ error: "任务不存在" }); return; }
  await db.update(tasksTable).set({ isHidden: true }).where(eq(tasksTable.id, id));
  await logAdminAction(req, "task.hide", "task", id, task.title);
  res.json({ ok: true });
});

router.post("/admin/tasks/:id/unhide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) { res.status(404).json({ error: "任务不存在" }); return; }
  await db.update(tasksTable).set({ isHidden: false }).where(eq(tasksTable.id, id));
  await logAdminAction(req, "task.unhide", "task", id, task.title);
  res.json({ ok: true });
});

// ─── Content Reviews ──────────────────────────────────────────────────────────
router.get("/admin/content-reviews", async (_req, res): Promise<void> => {
  // Mock content review items
  const mockItems = [
    { id: 1, type: "work", targetId: 1, targetTitle: "AI生成品牌宣传片案例", userId: 2, userNickname: "视频创作者小明", riskLevel: "medium", reason: "含第三方商标素材，需确认授权", status: "待审核", createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 2, type: "work", targetId: 2, targetTitle: "AI数字人口播视频作品", userId: 3, userNickname: "AI生成专家", riskLevel: "high", reason: "疑似包含未授权人脸素材", status: "待审核", createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: 3, type: "task", targetId: 5, targetTitle: "AI换脸视频制作", userId: 5, userNickname: "新用户张三", riskLevel: "high", reason: "可能违反平台规则", status: "待审核", createdAt: new Date(Date.now() - 10800000).toISOString() },
    { id: 4, type: "work", targetId: 3, targetTitle: "科幻概念短片作品集", userId: 4, userNickname: "设计达人", riskLevel: "low", reason: "常规内容审核", status: "已通过", createdAt: new Date(Date.now() - 86400000).toISOString() },
  ];
  res.json(mockItems);
});

export default router;
