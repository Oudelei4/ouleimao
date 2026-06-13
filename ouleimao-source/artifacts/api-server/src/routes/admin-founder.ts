import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, tasksTable, taskSubmissionsTable, providerApplicationsTable,
  resourcesTable, servicesTable, circlePostsTable, worksShowcaseTable,
  uploadsMediaTable, messagesTable, orderIntentsTable, supportTicketsTable,
  creatorBoostSubmissionsTable, reportsTable, feedbacksTable,
  pageViewsTable, paymentOrdersTable, paymentAttemptsTable, settlementsTable,
} from "@workspace/db";
import { sql, and, gte, eq, desc, isNotNull, inArray, or } from "drizzle-orm";

const APP_VERSION = "V8.4-A";

const router: IRouter = Router();

async function count(table: any, cond?: any): Promise<number> {
  const [r] = await db.select({ c: sql<number>`count(*)::int` }).from(table).where(cond ?? sql`true`);
  return r?.c ?? 0;
}

router.get("/admin/founder-summary", async (_req, res): Promise<void> => {
  try {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const today = sql`${start.toISOString()}::timestamptz`;
    const week = new Date(); week.setDate(week.getDate() - 7); week.setHours(0, 0, 0, 0);
    const weekStart = sql`${week.toISOString()}::timestamptz`;

    // 区域 1：实时概览
    const [
      totalUsers, newUsersToday,
      totalTasks, newTasksToday,
      totalCards, newCardsToday,
      totalResources, newResourcesToday,
      totalServices, newServicesToday,
      totalMedia, newMediaToday,
      totalMessages, newMessagesToday,
      totalIntents, newIntentsToday,
    ] = await Promise.all([
      count(usersTable),
      count(usersTable, gte(usersTable.createdAt, start)),
      count(tasksTable),
      count(tasksTable, gte(tasksTable.createdAt, start)),
      count(providerApplicationsTable),
      count(providerApplicationsTable, gte(providerApplicationsTable.createdAt, start)),
      count(resourcesTable),
      count(resourcesTable, gte(resourcesTable.createdAt, start)),
      count(servicesTable),
      count(servicesTable, gte(servicesTable.createdAt, start)),
      count(uploadsMediaTable),
      count(uploadsMediaTable, gte(uploadsMediaTable.createdAt, start)),
      count(messagesTable),
      count(messagesTable, gte(messagesTable.createdAt, start)),
      count(orderIntentsTable),
      count(orderIntentsTable, gte(orderIntentsTable.createdAt, start)),
    ]);

    // 区域 2：待处理事项
    const [
      pendingSupport, pendingBoost, pendingReports, pendingFeedbacks,
      pendingSubmissions, pendingResources, pendingServices,
    ] = await Promise.all([
      count(supportTicketsTable, eq(supportTicketsTable.status, "pending")),
      count(creatorBoostSubmissionsTable, eq(creatorBoostSubmissionsTable.status, "pending")),
      count(reportsTable, eq(reportsTable.status, "待处理")),
      count(feedbacksTable, eq(feedbacksTable.status, "待处理")),
      count(taskSubmissionsTable, eq(taskSubmissionsTable.status, "pending")),
      count(resourcesTable, eq(resourcesTable.status, "pending")),
      count(servicesTable, eq(servicesTable.status, "pending")),
    ]);

    // 区域 3：资金风险总览（真实数据）
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const sumWhere = async (where: any) => {
      const [r] = await db.select({
        total: sql<number>`coalesce(sum(${paymentOrdersTable.amountCents}), 0)::bigint`,
        cnt: sql<number>`count(*)::int`,
      }).from(paymentOrdersTable).where(where);
      return { totalCents: Number(r?.total ?? 0), count: Number(r?.cnt ?? 0) };
    };
    const isReal = eq(paymentOrdersTable.isMockPayment, false);
    const [
      todayPaidStats, unpaidCount, paidNotStartedCount,
      workingCount, deliveredCount, completedPendingSettle,
      settleFailedCount, refundRequestedCount,
      paymentAttemptsTodayCount,
    ] = await Promise.all([
      sumWhere(and(isReal, eq(paymentOrdersTable.paymentStatus, "paid"), gte(paymentOrdersTable.paidAt, today0))),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.paymentStatus, "unpaid"))),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.paymentStatus, "paid"), eq(paymentOrdersTable.escrowStatus, "not_started"))),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.escrowStatus, "working"))),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.escrowStatus, "delivered"))),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.settlementStatus, "pending"))),
      count(settlementsTable, eq(settlementsTable.status, "failed")),
      count(paymentOrdersTable, and(isReal, eq(paymentOrdersTable.refundStatus, "requested"))),
      count(paymentAttemptsTable, gte(paymentAttemptsTable.createdAt, today0)),
    ]);

    // 最近 20 条风险记录（支付/退款/结算相关）
    const riskLogs = await db
      .select({
        id: paymentOrdersTable.id,
        title: paymentOrdersTable.title,
        amountCents: paymentOrdersTable.amountCents,
        paymentStatus: paymentOrdersTable.paymentStatus,
        escrowStatus: paymentOrdersTable.escrowStatus,
        refundStatus: paymentOrdersTable.refundStatus,
        settlementStatus: paymentOrdersTable.settlementStatus,
        paymentChannel: paymentOrdersTable.paymentChannel,
        isMockPayment: paymentOrdersTable.isMockPayment,
        paidAt: paymentOrdersTable.paidAt,
        updatedAt: paymentOrdersTable.updatedAt,
      })
      .from(paymentOrdersTable)
      .where(or(
        eq(paymentOrdersTable.paymentStatus, "paid"),
        eq(paymentOrdersTable.refundStatus, "requested"),
        eq(paymentOrdersTable.refundStatus, "approved"),
        eq(paymentOrdersTable.escrowStatus, "disputed"),
      ))
      .orderBy(desc(paymentOrdersTable.updatedAt))
      .limit(20);

    const finance = {
      todayPaidCents: todayPaidStats.totalCents,
      todayPaidYuan: (todayPaidStats.totalCents / 100).toFixed(2),
      todayPaidCount: todayPaidStats.count,
      unpaidCount,
      paidNotStartedCount,
      workingCount,
      deliveredCount,
      completedPendingSettle,
      settleFailedCount,
      refundRequestedCount,
      paymentAttemptsTodayCount,
      riskLogs: riskLogs.map(r => ({
        ...r,
        amountYuan: (r.amountCents / 100).toFixed(2),
        paidAt: r.paidAt?.toISOString() ?? null,
        updatedAt: r.updatedAt.toISOString(),
      })),
    };

    // 区域 4：内容来源统计
    const contentSources = {
      tasks: {
        real: await count(tasksTable, sql`${tasksTable.isOfficialExample} = false AND ${tasksTable.title} NOT LIKE '[内测演示]%'`),
        official: await count(tasksTable, eq(tasksTable.isOfficialExample, true)),
        demo: await count(tasksTable, sql`${tasksTable.title} LIKE '[内测演示]%'`),
        hidden: await count(tasksTable, eq(tasksTable.status, "已隐藏")),
      },
      submissions: {
        real: await count(taskSubmissionsTable, sql`${taskSubmissionsTable.isOfficialExample} = false`),
        official: await count(taskSubmissionsTable, eq(taskSubmissionsTable.isOfficialExample, true)),
        hidden: await count(taskSubmissionsTable, eq(taskSubmissionsTable.isHidden, true)),
      },
      resources: {
        real: await count(resourcesTable, eq(resourcesTable.isOfficialExample, false)),
        official: await count(resourcesTable, eq(resourcesTable.isOfficialExample, true)),
      },
      services: {
        real: await count(servicesTable, eq(servicesTable.isOfficialExample, false)),
        official: await count(servicesTable, eq(servicesTable.isOfficialExample, true)),
      },
      circlePosts: {
        real: await count(circlePostsTable, eq(circlePostsTable.isOfficial, false)),
        official: await count(circlePostsTable, eq(circlePostsTable.isOfficial, true)),
        hidden: await count(circlePostsTable, eq(circlePostsTable.isHidden, true)),
      },
      providerApplications: {
        total: totalCards,
        recommended: await count(providerApplicationsTable, eq(providerApplicationsTable.isHomeRecommended, true)),
      },
      worksShowcase: {
        total: await count(worksShowcaseTable),
        hidden: await count(worksShowcaseTable, eq(worksShowcaseTable.isHidden, true)),
      },
      creatorBoostSubmissions: {
        total: await count(creatorBoostSubmissionsTable),
      },
    };

    // 区域 5：系统状态
    const system = {
      version: APP_VERSION,
      nodeEnv: process.env.NODE_ENV ?? "unknown",
      isProduction: process.env.NODE_ENV === "production",
      databaseConfigured: !!process.env.DATABASE_URL,
      sessionSecretConfigured: !!process.env.SESSION_SECRET,
      objectStorageConfigured: !!process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID
        && !!process.env.PRIVATE_OBJECT_DIR
        && !!process.env.PUBLIC_OBJECT_SEARCH_PATHS,
      bootstrapTokenConfigured: !!process.env.BOOTSTRAP_TOKEN,
      cookieSecure: process.env.NODE_ENV === "production",
      rateLimitEnabled: true,
      backupNote: "暂未集成自动备份；上线前请使用 pg_dump 手工备份数据库 + 镜像 Object Storage",
      recommendation: process.env.NODE_ENV === "production"
        ? "可准备上线（请先备份 + 数据治理隐藏 mock 数据）"
        : "当前为内测环境，建议小范围内测",
    };

    // 区域 6：访客统计
    const [todayPv, todayUv, totalPv, totalUv, loggedInToday] = await Promise.all([
      count(pageViewsTable, gte(pageViewsTable.createdAt, start)),
      db.select({ c: sql<number>`count(distinct visitor_id)::int` }).from(pageViewsTable).where(gte(pageViewsTable.createdAt, start)).then(r => r[0]?.c ?? 0),
      count(pageViewsTable),
      db.select({ c: sql<number>`count(distinct visitor_id)::int` }).from(pageViewsTable).then(r => r[0]?.c ?? 0),
      count(pageViewsTable, and(gte(pageViewsTable.createdAt, start), isNotNull(pageViewsTable.userId))),
    ]);
    const topPaths = await db
      .select({ path: pageViewsTable.path, c: sql<number>`count(*)::int` })
      .from(pageViewsTable).where(gte(pageViewsTable.createdAt, weekStart))
      .groupBy(pageViewsTable.path).orderBy(desc(sql`count(*)`)).limit(10);
    const topReferrers = await db
      .select({ referrer: pageViewsTable.referrer, c: sql<number>`count(*)::int` })
      .from(pageViewsTable)
      .where(and(gte(pageViewsTable.createdAt, weekStart), isNotNull(pageViewsTable.referrer)))
      .groupBy(pageViewsTable.referrer).orderBy(desc(sql`count(*)`)).limit(10);
    const week7 = await db
      .select({ d: sql<string>`to_char(${pageViewsTable.createdAt}, 'YYYY-MM-DD')`, c: sql<number>`count(*)::int` })
      .from(pageViewsTable).where(gte(pageViewsTable.createdAt, weekStart))
      .groupBy(sql`1`).orderBy(sql`1`);

    res.json({
      overview: {
        totalUsers, newUsersToday,
        totalTasks, newTasksToday,
        totalCards, newCardsToday,
        totalResources, newResourcesToday,
        totalServices, newServicesToday,
        totalMedia, newMediaToday,
        totalMessages, newMessagesToday,
        totalIntents, newIntentsToday,
      },
      pending: {
        support: pendingSupport,
        creatorBoost: pendingBoost,
        reports: pendingReports,
        feedbacks: pendingFeedbacks,
        submissions: pendingSubmissions,
        resources: pendingResources,
        services: pendingServices,
      },
      finance,
      contentSources,
      system,
      analytics: {
        todayPv, todayUv, totalPv, totalUv,
        loggedInTodayPv: loggedInToday,
        loggedInRatio: todayPv > 0 ? Math.round((loggedInToday / todayPv) * 100) : 0,
        topPaths,
        topReferrers,
        last7Days: week7,
      },
    });
  } catch (e) {
    console.error("[founder-summary]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// 运营收件箱：聚合最近所有需要处理的事项
router.get("/admin/inbox", async (req, res): Promise<void> => {
  try {
    const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);

    const [tickets, boosts, reports, feedbacks, subs, resources, cards] = await Promise.all([
      db.select({
        id: supportTicketsTable.id, type: supportTicketsTable.type,
        title: supportTicketsTable.title, status: supportTicketsTable.status,
        userId: supportTicketsTable.userId, createdAt: supportTicketsTable.createdAt,
      }).from(supportTicketsTable).orderBy(desc(supportTicketsTable.createdAt)).limit(limit),

      db.select({
        id: creatorBoostSubmissionsTable.id, platform: creatorBoostSubmissionsTable.platform,
        accountName: creatorBoostSubmissionsTable.accountName,
        status: creatorBoostSubmissionsTable.status,
        userId: creatorBoostSubmissionsTable.userId,
        createdAt: creatorBoostSubmissionsTable.createdAt,
      }).from(creatorBoostSubmissionsTable).orderBy(desc(creatorBoostSubmissionsTable.createdAt)).limit(limit),

      db.select({
        id: reportsTable.id, reason: reportsTable.reason,
        targetType: reportsTable.targetType, targetId: reportsTable.targetId,
        status: reportsTable.status, userId: reportsTable.reporterId,
        createdAt: reportsTable.createdAt,
      }).from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(limit),

      db.select({
        id: feedbacksTable.id, type: feedbacksTable.type,
        content: feedbacksTable.content, status: feedbacksTable.status,
        userId: feedbacksTable.userId, createdAt: feedbacksTable.createdAt,
      }).from(feedbacksTable).orderBy(desc(feedbacksTable.createdAt)).limit(limit),

      db.select({
        id: tasksTable.id, title: tasksTable.title, status: tasksTable.status,
        userId: tasksTable.publisherId, createdAt: tasksTable.createdAt,
      }).from(tasksTable).orderBy(desc(tasksTable.createdAt)).limit(limit),

      db.select({
        id: resourcesTable.id, title: resourcesTable.title, status: resourcesTable.status,
        userId: resourcesTable.ownerId, createdAt: resourcesTable.createdAt,
      }).from(resourcesTable).orderBy(desc(resourcesTable.createdAt)).limit(limit),

      db.select({
        id: providerApplicationsTable.id, nickname: providerApplicationsTable.nickname,
        status: providerApplicationsTable.status, userId: providerApplicationsTable.userId,
        createdAt: providerApplicationsTable.createdAt,
      }).from(providerApplicationsTable).orderBy(desc(providerApplicationsTable.createdAt)).limit(limit),
    ]);

    const userIds = Array.from(new Set([
      ...tickets.map(t => t.userId).filter(Boolean) as number[],
      ...boosts.map(b => b.userId).filter(Boolean) as number[],
      ...reports.map(r => r.userId).filter(Boolean) as number[],
      ...feedbacks.map(f => f.userId).filter(Boolean) as number[],
      ...subs.map(s => s.userId).filter(Boolean) as number[],
      ...resources.map(r => r.userId).filter(Boolean) as number[],
      ...cards.map(c => c.userId).filter(Boolean) as number[],
    ]));
    const users = userIds.length > 0
      ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const nick = new Map(users.map(u => [u.id, u.nickname]));

    type Item = {
      kind: string; kindLabel: string; id: number; title: string;
      status: string; pending: boolean; userId: number | null; userNickname: string;
      createdAt: string; href: string;
    };
    const items: Item[] = [
      ...tickets.map(t => ({
        kind: "support", kindLabel: "客服", id: t.id, title: `[${t.type}] ${t.title}`,
        status: t.status, pending: t.status === "pending",
        userId: t.userId, userNickname: nick.get(t.userId!) ?? "—",
        createdAt: (t.createdAt as Date).toISOString(), href: "/admin/support-tickets",
      })),
      ...boosts.map(b => ({
        kind: "creator_boost", kindLabel: "投稿", id: b.id,
        title: `${b.platform} · ${b.accountName}`, status: b.status,
        pending: b.status === "pending",
        userId: b.userId, userNickname: nick.get(b.userId!) ?? "—",
        createdAt: (b.createdAt as Date).toISOString(), href: "/admin/creator-boost",
      })),
      ...reports.map(r => ({
        kind: "report", kindLabel: "举报", id: r.id,
        title: `${r.reason}（${r.targetType} #${r.targetId}）`, status: r.status,
        pending: r.status === "待处理",
        userId: r.userId, userNickname: nick.get(r.userId!) ?? "—",
        createdAt: (r.createdAt as Date).toISOString(), href: "/admin/reports",
      })),
      ...feedbacks.map(f => ({
        kind: "feedback", kindLabel: "反馈", id: f.id,
        title: `[${f.type}] ${String(f.content).slice(0, 50)}`, status: f.status,
        pending: f.status === "待处理",
        userId: f.userId, userNickname: f.userId ? (nick.get(f.userId) ?? "—") : "匿名",
        createdAt: (f.createdAt as Date).toISOString(), href: "/admin/feedbacks",
      })),
      ...subs.map(s => ({
        kind: "task", kindLabel: "需求", id: s.id, title: s.title,
        status: s.status, pending: false,
        userId: s.userId, userNickname: nick.get(s.userId!) ?? "—",
        createdAt: (s.createdAt as Date).toISOString(), href: "/admin/tasks",
      })),
      ...resources.map(r => ({
        kind: "resource", kindLabel: "1元内容", id: r.id, title: r.title,
        status: r.status, pending: r.status === "pending",
        userId: r.userId, userNickname: nick.get(r.userId!) ?? "—",
        createdAt: (r.createdAt as Date).toISOString(), href: "/admin/resources",
      })),
      ...cards.map(c => ({
        kind: "provider", kindLabel: "接单名片", id: c.id, title: c.nickname,
        status: c.status, pending: c.status === "pending",
        userId: c.userId, userNickname: nick.get(c.userId!) ?? "—",
        createdAt: (c.createdAt as Date).toISOString(), href: "/admin/providers",
      })),
    ];
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({
      items: items.slice(0, limit),
      pendingTotal: items.filter(i => i.pending).length,
    });
  } catch (e) {
    console.error("[admin-inbox]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

export default router;
