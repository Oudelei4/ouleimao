// V8.0-E: 运营工作台 Dashboard — GET /api/admin/ops-dashboard
// 所有路由已由 routes/index.ts 的 requireAdmin 守卫
import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  sellerPayoutAccountsTable,
  reportsTable,
  settlementsTable,
  providerDepositsTable,
  uploadsMediaTable,
  paymentOrdersTable,
  usersTable,
  tasksTable,
  applicationsTable,
  auditLogsTable,
} from "@workspace/db";
import { sql, eq, gte, and, lt, isNotNull, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/admin/ops-dashboard", async (_req, res): Promise<void> => {
  try {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    // ── 24h 内即将超时阈值 ──────────────────────────────────────────────
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // ── 待处理事项 ─────────────────────────────────────────────────────

    const [{ c: payoutAccountsPending = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(sellerPayoutAccountsTable)
      .where(eq(sellerPayoutAccountsTable.status, "pending"));

    const [{ c: reportsPending = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(reportsTable)
      .where(eq(reportsTable.status, "待处理"));

    const [{ c: settlementsReady = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(settlementsTable)
      .where(eq(settlementsTable.status, "pending"));

    const [{ c: settlementsHeld = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(settlementsTable)
      .where(eq(settlementsTable.status, "held"));

    // provider_deposits 无 refund_requested 状态，用 "pending"（待确认缴纳）
    const [{ c: depositsPending = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(providerDepositsTable)
      .where(eq(providerDepositsTable.status, "pending"));

    // 媒体待审核
    const [{ c: mediaReviewsPending = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(uploadsMediaTable)
      .where(eq(uploadsMediaTable.moderationStatus, "pending"));

    // ── 订单风险提醒 ───────────────────────────────────────────────────

    // 交付即将超时：working 状态，deliveryDeadlineAt 在 24h 内
    const [{ c: deliveryDueSoon = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentOrdersTable)
      .where(
        and(
          eq(paymentOrdersTable.escrowStatus, "working"),
          isNotNull(paymentOrdersTable.deliveryDeadlineAt),
          lt(paymentOrdersTable.deliveryDeadlineAt, in24h),
          gte(paymentOrdersTable.deliveryDeadlineAt, now),
        ) as any,
      );

    // 买家确认即将超时：delivered 状态，confirmDeadlineAt 在 24h 内
    const [{ c: confirmDueSoon = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentOrdersTable)
      .where(
        and(
          eq(paymentOrdersTable.escrowStatus, "delivered"),
          isNotNull(paymentOrdersTable.confirmDeadlineAt),
          lt(paymentOrdersTable.confirmDeadlineAt, in24h),
          gte(paymentOrdersTable.confirmDeadlineAt, now),
        ) as any,
      );

    // 争议中
    const [{ c: disputedOrders = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentOrdersTable)
      .where(eq(paymentOrdersTable.escrowStatus, "disputed"));

    // 待付款即将超时（unpaid，创建超过 20h 的）
    const createdBefore = new Date(now.getTime() - 20 * 60 * 60 * 1000);
    const [{ c: paymentDueSoon = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentOrdersTable)
      .where(
        and(
          eq(paymentOrdersTable.paymentStatus, "unpaid"),
          lt(paymentOrdersTable.createdAt, createdBefore),
        ) as any,
      );

    // ── 今日数据 ───────────────────────────────────────────────────────

    const [{ c: newUsers = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(gte(usersTable.createdAt, today));

    const [{ c: newTasks = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(tasksTable)
      .where(gte(tasksTable.createdAt, today));

    const [{ c: newApplications = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(applicationsTable)
      .where(gte(applicationsTable.createdAt, today));

    const [{ c: paidOrders = 0 } = { c: 0 }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentOrdersTable)
      .where(
        and(
          eq(paymentOrdersTable.paymentStatus, "paid"),
          isNotNull(paymentOrdersTable.paidAt),
          gte(paymentOrdersTable.paidAt, today),
        ) as any,
      );

    const [{ s: paidAmountCents = 0 } = { s: 0 }] = await db
      .select({ s: sql<number>`coalesce(sum(amount_cents),0)::int` })
      .from(paymentOrdersTable)
      .where(
        and(
          eq(paymentOrdersTable.paymentStatus, "paid"),
          isNotNull(paymentOrdersTable.paidAt),
          gte(paymentOrdersTable.paidAt, today),
        ) as any,
      );

    const [{ s: settlementAmountCents = 0 } = { s: 0 }] = await db
      .select({ s: sql<number>`coalesce(sum(payout_amount),0)::int` })
      .from(settlementsTable)
      .where(
        and(
          eq(settlementsTable.status, "paid"),
          isNotNull(settlementsTable.paidAt),
          gte(settlementsTable.paidAt, today),
        ) as any,
      );

    // ── 最近操作日志（10 条） ──────────────────────────────────────────
    const recentAuditLogs = await db
      .select({
        id: auditLogsTable.id,
        adminId: auditLogsTable.adminId,
        action: auditLogsTable.action,
        targetType: auditLogsTable.targetType,
        targetId: auditLogsTable.targetId,
        note: auditLogsTable.note,
        createdAt: auditLogsTable.createdAt,
      })
      .from(auditLogsTable)
      .orderBy(desc(auditLogsTable.createdAt))
      .limit(10);

    res.json({
      todo: {
        payoutAccountsPending,
        reportsPending,
        settlementsReady,
        settlementsHeld,
        depositsPending,
        mediaReviewsPending,
      },
      orderRisks: {
        deliveryDueSoon,
        confirmDueSoon,
        disputedOrders,
        paymentDueSoon,
      },
      today: {
        newUsers,
        newTasks,
        newApplications,
        paidOrders,
        paidAmountCents: Number(paidAmountCents),
        settlementAmountCents: Number(settlementAmountCents),
      },
      recentAuditLogs,
    });
  } catch (e: any) {
    logger.error({ err: e }, "[admin/ops-dashboard]");
    res.status(500).json({ error: "查询失败", message: e?.message });
  }
});

export default router;
