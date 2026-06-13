import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  worksTable,
  reviewsTable,
  sellerPayoutAccountsTable,
  paymentOrdersTable,
  worksShowcaseTable,
  servicesTable,
  tasksTable,
} from "@workspace/db";
import { eq, and, desc, inArray } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/users/me", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (!user) {
    res.status(404).json({ error: "用户不存在" });
    return;
  }
  res.json({
    id: user.id,
    account: user.account,
    handle: user.handle,
    nickname: user.nickname,
    avatar: user.avatar,
    bio: user.bio,
    role: user.role,
    skills: user.skills,
    aiTools: user.aiTools,
    userRoleIntent: user.userRoleIntent,
    location: user.location,
    gender: user.gender,
    acceptStatus: user.acceptStatus,
    supportPhased: user.supportPhased,
    supportLongVideo: user.supportLongVideo,
    creditScore: user.creditScore,
    hasDeposit: user.hasDeposit,
    isVerified: user.isVerified,
    createdAt: user.createdAt.toISOString(),
  });
});

router.patch("/users/me", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const {
    nickname, avatar, bio,
    skills, aiTools,
    userRoleIntent, location, gender,
    acceptStatus, supportPhased, supportLongVideo,
  } = req.body ?? {};

  const patch: any = {};

  if (typeof nickname === "string" && nickname.trim()) {
    patch.nickname = nickname.trim().slice(0, 32);
  }
  if (typeof bio === "string") {
    patch.bio = bio.trim().slice(0, 200) || null;
  }
  if (typeof avatar === "string") {
    if (avatar.length > 7_500_000) { res.status(413).json({ error: "头像图片不能超过 5MB" }); return; }
    if (avatar && !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(avatar) && !/^https?:\/\//.test(avatar)) {
      res.status(400).json({ error: "头像格式不支持" }); return;
    }
    patch.avatar = avatar || null;
  }
  if (Array.isArray(skills)) {
    patch.skills = skills.filter(s => typeof s === "string").map(s => String(s).slice(0, 32)).slice(0, 20);
  }
  if (Array.isArray(aiTools)) {
    patch.aiTools = aiTools.filter(s => typeof s === "string").map(s => String(s).slice(0, 32)).slice(0, 20);
  }
  const VALID_ROLE_INTENTS = ["需求方", "服务方", "两者都是", "暂不选择"];
  if (typeof userRoleIntent === "string") {
    patch.userRoleIntent = VALID_ROLE_INTENTS.includes(userRoleIntent) ? userRoleIntent : null;
  }
  if (typeof location === "string") {
    patch.location = location.trim().slice(0, 50) || null;
  }
  const VALID_GENDERS = ["男", "女", "undisclosed"];
  if (typeof gender === "string" && VALID_GENDERS.includes(gender)) {
    patch.gender = gender;
  }
  if (typeof acceptStatus === "string" && ["open", "limited", "busy"].includes(acceptStatus)) {
    patch.acceptStatus = acceptStatus;
  }
  if (typeof supportPhased === "boolean") {
    patch.supportPhased = supportPhased;
  }
  if (typeof supportLongVideo === "boolean") {
    patch.supportLongVideo = supportLongVideo;
  }

  if (Object.keys(patch).length === 0) {
    res.status(400).json({ error: "无更新字段" }); return;
  }

  const [row] = await db.update(usersTable).set(patch).where(eq(usersTable.id, req.user!.id)).returning();
  res.json({
    id: row.id,
    nickname: row.nickname,
    avatar: row.avatar,
    bio: row.bio,
    skills: row.skills,
    aiTools: row.aiTools,
    userRoleIntent: row.userRoleIntent,
    location: row.location,
    gender: row.gender,
    acceptStatus: row.acceptStatus,
    supportPhased: row.supportPhased,
    supportLongVideo: row.supportLongVideo,
  });
});

// V7.4-A: 修改接单号（一次性允许，去重校验）
router.patch("/users/me/handle", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const { handle } = req.body ?? {};
  if (typeof handle !== "string") { res.status(400).json({ error: "接单号格式不正确" }); return; }
  const trimmed = handle.trim().toLowerCase();
  if (!/^[a-z0-9_]{4,20}$/.test(trimmed)) {
    res.status(400).json({ error: "接单号仅允许 4-20 位小写字母、数字、下划线" }); return;
  }
  const [exists] = await db.select().from(usersTable).where(eq(usersTable.handle, trimmed));
  if (exists && exists.id !== req.user!.id) {
    res.status(409).json({ error: "该接单号已被占用" }); return;
  }
  const [row] = await db.update(usersTable).set({ handle: trimmed }).where(eq(usersTable.id, req.user!.id)).returning();
  res.json({ ok: true, handle: row.handle });
});

// V7.4-A: 通过 handle 查询用户
router.get("/users/by-handle/:h", async (req, res): Promise<void> => {
  const h = String(req.params.h).trim().toLowerCase();
  if (!/^[a-z0-9_]{1,32}$/.test(h)) { res.status(400).json({ error: "接单号格式不正确" }); return; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.handle, h));
  if (!user) { res.status(404).json({ error: "未找到该接单号" }); return; }
  res.json({ id: user.id, handle: user.handle, nickname: user.nickname, avatar: user.avatar });
});

router.get("/users/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "用户不存在" }); return; }

  const [payoutRow] = await db
    .select({ id: sellerPayoutAccountsTable.id })
    .from(sellerPayoutAccountsTable)
    .where(and(
      eq(sellerPayoutAccountsTable.userId, id),
      eq(sellerPayoutAccountsTable.status, "verified"),
    ))
    .limit(1);

  const completedRows = await db
    .select({ id: paymentOrdersTable.id })
    .from(paymentOrdersTable)
    .where(and(
      eq(paymentOrdersTable.providerId, id),
      eq(paymentOrdersTable.escrowStatus, "released"),
    ));

  res.json({
    id: user.id,
    nickname: user.nickname,
    handle: user.handle,
    avatar: user.avatar,
    bio: user.bio,
    skills: user.skills,
    aiTools: user.aiTools,
    userRoleIntent: user.userRoleIntent,
    location: user.location,
    gender: user.gender,
    orderCount: user.orderCount,
    completedOrderCount: completedRows.length,
    goodRating: parseFloat(user.goodRating),
    onTimeRate: parseFloat(user.onTimeRate),
    avgResponseTime: user.avgResponseTime,
    acceptStatus: user.acceptStatus,
    supportPhased: user.supportPhased,
    supportLongVideo: user.supportLongVideo,
    hasDeposit: user.hasDeposit,
    isPayoutVerified: !!payoutRow,
    creditScore: user.creditScore,
    isVerified: user.isVerified,
    createdAt: user.createdAt.toISOString(),
  });
});

// V8.0-H: 服务方已完成案例（脱敏，仅 released 订单）
router.get("/users/:id/completed-cases", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const orders = await db
    .select({
      id: paymentOrdersTable.id,
      taskId: paymentOrdersTable.taskId,
      releasedAt: paymentOrdersTable.releasedAt,
      updatedAt: paymentOrdersTable.updatedAt,
    })
    .from(paymentOrdersTable)
    .where(and(
      eq(paymentOrdersTable.providerId, id),
      eq(paymentOrdersTable.escrowStatus, "released"),
    ))
    .orderBy(desc(paymentOrdersTable.releasedAt))
    .limit(20);

  if (orders.length === 0) { res.json({ cases: [] }); return; }

  const taskIds = orders.map(o => o.taskId).filter((t): t is number => t != null);
  const orderIds = orders.map(o => o.id);

  const [taskRows, reviewRows] = await Promise.all([
    taskIds.length > 0
      ? db.select({
          id: tasksTable.id,
          title: tasksTable.title,
          category: tasksTable.category,
          isHidden: tasksTable.isHidden,
          isDeleted: tasksTable.isDeleted,
        }).from(tasksTable).where(inArray(tasksTable.id, taskIds))
      : Promise.resolve([]),
    db.select({
      orderId: reviewsTable.orderId,
      rating: reviewsTable.rating,
      content: reviewsTable.content,
    }).from(reviewsTable).where(inArray(reviewsTable.orderId, orderIds)),
  ]);

  const taskMap = new Map(taskRows.map(t => [t.id, t]));
  const reviewMap = new Map(reviewRows.map(r => [r.orderId, r]));

  const cases = orders.map(o => {
    const task = o.taskId != null ? taskMap.get(o.taskId) : null;
    const review = reviewMap.get(o.id);
    const isTaskVisible = !!(task && !task.isHidden && !task.isDeleted);
    const content = review?.content ?? "";
    return {
      paymentOrderId: o.id,
      taskTitle: isTaskVisible ? task!.title : "已完成一笔订单",
      taskCategory: isTaskVisible ? (task!.category ?? null) : null,
      completedAt: (o.releasedAt ?? o.updatedAt).toISOString(),
      rating: review?.rating ?? null,
      reviewSnippet: content ? (content.length > 60 ? content.slice(0, 60) + "…" : content) : null,
      isTaskVisible,
    };
  });

  res.json({ cases });
});

router.get("/users/:id/works", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const works = await db.select().from(worksTable).where(eq(worksTable.userId, id));
  const showcase = await db.select().from(worksShowcaseTable).where(
    and(
      eq(worksShowcaseTable.userId, id),
      eq(worksShowcaseTable.isHidden, false),
    )
  );

  const legacyWorks = works.map(w => ({
    id: `w-${w.id}`,
    userId: w.userId,
    title: w.title,
    description: w.description,
    workType: w.category,
    tags: w.tags,
    likeCount: w.likeCount,
    createdAt: w.createdAt.toISOString(),
  }));

  const showcaseWorks = showcase.map(w => ({
    id: `sw-${w.id}`,
    userId: w.userId,
    title: w.title,
    description: w.description,
    workType: w.workType,
    aiTools: w.aiTools,
    workUrl: w.workUrl,
    createdAt: w.createdAt.toISOString(),
  }));

  res.json([...showcaseWorks, ...legacyWorks]);
});

router.get("/users/:id/services", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const svcs = await db.select().from(servicesTable).where(
    and(
      eq(servicesTable.ownerId, id),
      eq(servicesTable.status, "approved"),
      eq(servicesTable.isHidden, false),
      eq(servicesTable.isDeleted, false),
    )
  ).limit(6);

  res.json(svcs.map(s => ({
    id: s.id,
    title: s.title,
    category: s.category,
    summary: s.summary,
    quoteMode: s.quoteMode,
    startingPrice: s.startingPrice,
    fixedPrice: s.fixedPrice,
    period: s.period,
    skills: s.skills,
    createdAt: s.createdAt.toISOString(),
  })));
});

router.get("/users/:id/reviews", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const reviews = await db.select().from(reviewsTable).where(eq(reviewsTable.targetId, id));
  const result = await Promise.all(reviews.map(async (r) => {
    const [reviewer] = await db.select().from(usersTable).where(eq(usersTable.id, r.reviewerId));
    return {
      id: r.id,
      orderId: r.orderId,
      reviewerId: r.reviewerId,
      reviewerNickname: reviewer?.nickname ?? "用户",
      reviewerAvatar: reviewer?.avatar ?? null,
      targetId: r.targetId,
      rating: r.rating,
      content: r.content,
      tags: r.tags,
      createdAt: r.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

export default router;
