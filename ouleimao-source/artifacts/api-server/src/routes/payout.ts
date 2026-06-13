import { Router, type IRouter } from "express";
import {
  db, settlementsTable, sellerPayoutAccountsTable, paymentOrdersTable, usersTable,
  providerDepositsTable,
} from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { recheckSettlement } from "../lib/settlement-util";

const router: IRouter = Router();

const yuan = (c: number) => `¥${(c / 100).toFixed(2)}`;

const SETTLEMENT_LABEL: Record<string, string> = {
  not_ready:  "暂未达到结算条件",
  pending:    "待结算",
  processing: "结算处理中",
  paid:       "已结算",
  failed:     "结算失败",
  held:       "暂缓结算",
  cancelled:  "已取消",
};

const PAYOUT_STATUS_LABEL: Record<string, string> = {
  unbound:  "未绑定",
  pending:  "待平台核验",
  verified: "已核验",
  abnormal: "账户异常",
};

// ─── GET /api/my/payout-account ──────────────────────────────────────────────
router.get("/my/payout-account", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const [acc] = await db
    .select()
    .from(sellerPayoutAccountsTable)
    .where(eq(sellerPayoutAccountsTable.userId, uid))
    .orderBy(desc(sellerPayoutAccountsTable.updatedAt))
    .limit(1);
  if (!acc) { res.json(null); return; }
  res.json({
    id: acc.id,
    payoutType: acc.payoutType,
    account: acc.account,
    realName: acc.realName,
    phone: acc.phone,
    status: acc.status,
    statusLabel: PAYOUT_STATUS_LABEL[acc.status] ?? acc.status,
    verifiedAt: acc.verifiedAt?.toISOString() ?? null,
    rejectedReason: acc.rejectedReason ?? null,
    createdAt: acc.createdAt.toISOString(),
    updatedAt: acc.updatedAt.toISOString(),
    // V8.0-B OAuth 字段（不返回加密 token）
    oauthProvider:  acc.oauthProvider  ?? "manual",
    oauthAuthedAt:  acc.oauthAuthedAt?.toISOString()   ?? null,
    tokenExpiresAt: acc.tokenExpiresAt?.toISOString()  ?? null,
    reauthRequired: acc.reauthRequired ?? false,
    providerOpenIdMasked: acc.providerOpenId
      ? acc.providerOpenId.slice(0, 4) + "****" + acc.providerOpenId.slice(-4)
      : null,
  });
});

// ─── POST /api/my/payout-account ─────────────────────────────────────────────
// 普通用户入口已关闭。收款账户须通过支付宝/微信 OAuth 授权绑定。
// 管理员手动设置 verified 请走 /api/admin/payout-accounts/:id/verify。
router.post("/my/payout-account", requireAuth as any, (_req: AuthedRequest, res): void => {
  res.status(403).json({ error: "请通过支付宝或微信授权绑定收款账户" });
});

// ─── GET /api/my/deposits ────────────────────────────────────────────────────
router.get("/my/deposits", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const rows = await db
    .select()
    .from(providerDepositsTable)
    .where(eq(providerDepositsTable.userId, uid))
    .orderBy(desc(providerDepositsTable.createdAt))
    .limit(100);

  res.json(rows.map(r => ({
    id: r.id,
    depositType: r.depositType,
    taskId: r.taskId,
    // V8.1-D2: 关联字段
    applicationId: r.applicationId ?? null,
    orderIntentId: r.orderIntentId ?? null,
    paymentOrderId: r.paymentOrderId ?? null,
    amountCents: r.amountCents,
    status: r.status,
    forfeitReason: r.forfeitReason,
    note: r.note,
    paidAt: r.paidAt?.toISOString() ?? null,
    releasedAt: r.releasedAt?.toISOString() ?? null,
    forfeitedAt: r.forfeitedAt?.toISOString() ?? null,
    // V8.1-D2: 缴纳截止/过期字段
    payDeadlineAt: r.payDeadlineAt?.toISOString() ?? null,
    expiredAt: r.expiredAt?.toISOString() ?? null,
    expireReason: r.expireReason ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  })));
});

// ─── GET /api/my/settlements ──────────────────────────────────────────────────
router.get("/my/settlements", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const rows = await db
    .select({
      id: settlementsTable.id,
      orderId: settlementsTable.orderId,
      buyerId: settlementsTable.buyerId,
      grossAmount: settlementsTable.grossAmount,
      platformFee: settlementsTable.platformFee,
      payoutAmount: settlementsTable.payoutAmount,
      payoutType: settlementsTable.payoutType,
      status: settlementsTable.status,
      failReason: settlementsTable.failReason,
      scheduledAt: settlementsTable.scheduledAt,
      paidAt: settlementsTable.paidAt,
      createdAt: settlementsTable.createdAt,
      updatedAt: settlementsTable.updatedAt,
      orderTitle: paymentOrdersTable.title,
      buyerNickname: usersTable.nickname,
    })
    .from(settlementsTable)
    .leftJoin(paymentOrdersTable, eq(settlementsTable.orderId, paymentOrdersTable.id))
    .leftJoin(usersTable, eq(settlementsTable.buyerId, usersTable.id))
    .where(eq(settlementsTable.sellerId, uid))
    .orderBy(desc(settlementsTable.createdAt))
    .limit(100);

  res.json(rows.map(r => ({
    ...r,
    grossAmountYuan: yuan(r.grossAmount),
    platformFeeYuan: yuan(r.platformFee),
    payoutAmountYuan: yuan(r.payoutAmount),
    statusLabel: SETTLEMENT_LABEL[r.status] ?? r.status,
    scheduledAt: r.scheduledAt?.toISOString() ?? null,
    paidAt: r.paidAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  })));
});

// ─── POST /api/my/settlements/:id/recheck ────────────────────────────────────
// 服务方主动触发重新检查（例如收款账户刚被核验 / 等待期已过）
router.post("/my/settlements/:id/recheck", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const uid = req.user!.id;

  const [s] = await db
    .select({ id: settlementsTable.id, sellerId: settlementsTable.sellerId, status: settlementsTable.status })
    .from(settlementsTable)
    .where(eq(settlementsTable.id, id));
  if (!s) { res.status(404).json({ error: "结算记录不存在" }); return; }
  if (s.sellerId !== uid) { res.status(403).json({ error: "无权操作" }); return; }
  if (s.status !== "not_ready") {
    res.json({ upgraded: false, newStatus: s.status, reason: "当前状态无需重新检查" }); return;
  }

  const result = await recheckSettlement(id);
  res.json(result);
});

export default router;
