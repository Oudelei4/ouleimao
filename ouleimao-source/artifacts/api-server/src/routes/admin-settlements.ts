import { Router, type IRouter } from "express";
import {
  db, settlementsTable, sellerPayoutAccountsTable, usersTable,
  paymentOrdersTable, systemConfigTable,
} from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { recheckSettlement } from "../lib/settlement-util";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

const yuan = (c: number) => (c / 100).toFixed(2);

const STATUS_LABEL: Record<string, string> = {
  not_ready: "不满足结算条件",
  pending: "等待结算",
  processing: "结算处理中",
  paid: "已结算",
  failed: "结算失败",
  held: "暂缓结算",
  cancelled: "已取消",
};

const PAYOUT_LABEL: Record<string, string> = {
  unbound: "未绑定", pending: "待核验", verified: "已核验", abnormal: "异常",
};

// ─── 加载结算配置（30s 缓存）────────────────────────────────────────────────
const SETTINGS_KEY = "platform_settings";
const DEFAULT_CONFIG = { platformFeeRate: 10, settleWaitDays: 7, autoSettleEnabled: false };

let _configCache: typeof DEFAULT_CONFIG | null = null;
let _configCachedAt = 0;

async function loadSettlementConfig(): Promise<typeof DEFAULT_CONFIG> {
  const now = Date.now();
  if (_configCache && now - _configCachedAt < 30_000) return _configCache;
  try {
    const [row] = await db.select().from(systemConfigTable).where(eq(systemConfigTable.key, SETTINGS_KEY));
    if (row?.value) {
      const v = row.value as any;
      _configCache = {
        platformFeeRate: typeof v.platformFeeRate === "number" ? v.platformFeeRate : DEFAULT_CONFIG.platformFeeRate,
        settleWaitDays: typeof v.settleWaitDays === "number" ? v.settleWaitDays : DEFAULT_CONFIG.settleWaitDays,
        autoSettleEnabled: typeof v.autoSettleEnabled === "boolean" ? v.autoSettleEnabled : DEFAULT_CONFIG.autoSettleEnabled,
      };
      _configCachedAt = now;
      return _configCache;
    }
  } catch (_) {}
  return DEFAULT_CONFIG;
}

export function invalidateSettlementConfigCache() {
  _configCache = null;
}

// ─── 根据费率计算结算金额 ─────────────────────────────────────────────────────
function calcSettlement(grossCents: number, feeRateBasisPoints: number) {
  const platformFee = Math.floor(grossCents * feeRateBasisPoints / 10000);
  const payoutAmount = grossCents - platformFee;
  return { platformFee, payoutAmount };
}

// ─── GET /api/admin/settlements ──────────────────────────────────────────────
router.get("/admin/settlements", async (req: AuthedRequest, res): Promise<void> => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);

  const items = await db
    .select({
      id: settlementsTable.id,
      orderId: settlementsTable.orderId,
      sellerId: settlementsTable.sellerId,
      buyerId: settlementsTable.buyerId,
      grossAmount: settlementsTable.grossAmount,
      platformFee: settlementsTable.platformFee,
      payoutAmount: settlementsTable.payoutAmount,
      payoutType: settlementsTable.payoutType,
      status: settlementsTable.status,
      failReason: settlementsTable.failReason,
      retryCount: settlementsTable.retryCount,
      adminNote: settlementsTable.adminNote,
      paidAt: settlementsTable.paidAt,
      scheduledAt: settlementsTable.scheduledAt,
      createdAt: settlementsTable.createdAt,
      updatedAt: settlementsTable.updatedAt,
      sellerNickname: usersTable.nickname,
    })
    .from(settlementsTable)
    .leftJoin(usersTable, eq(settlementsTable.sellerId, usersTable.id))
    .where(status ? eq(settlementsTable.status, status) : undefined as any)
    .orderBy(desc(settlementsTable.createdAt))
    .limit(limit);

  res.json({
    items: items.map(it => ({
      ...it,
      grossAmountYuan: yuan(it.grossAmount),
      platformFeeYuan: yuan(it.platformFee),
      payoutAmountYuan: yuan(it.payoutAmount),
      statusLabel: STATUS_LABEL[it.status] ?? it.status,
      paidAt: it.paidAt?.toISOString() ?? null,
      scheduledAt: it.scheduledAt?.toISOString() ?? null,
      createdAt: it.createdAt.toISOString(),
      updatedAt: it.updatedAt.toISOString(),
    })),
    total: items.length,
  });
});

// ─── GET /api/admin/settlements/:id ─────────────────────────────────────────
router.get("/admin/settlements/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }

  const [s] = await db.select().from(settlementsTable).where(eq(settlementsTable.id, id));
  if (!s) { res.status(404).json({ error: "结算记录不存在" }); return; }

  const [seller] = await db.select({ nickname: usersTable.nickname, handle: usersTable.handle })
    .from(usersTable).where(eq(usersTable.id, s.sellerId));
  const [buyer] = await db.select({ nickname: usersTable.nickname })
    .from(usersTable).where(eq(usersTable.id, s.buyerId));
  const [po] = await db.select({
    title: paymentOrdersTable.title,
    paymentStatus: paymentOrdersTable.paymentStatus,
    escrowStatus: paymentOrdersTable.escrowStatus,
    releasedAt: paymentOrdersTable.releasedAt,
  }).from(paymentOrdersTable).where(eq(paymentOrdersTable.id, s.orderId));

  const account = s.payoutAccountId
    ? await db.select().from(sellerPayoutAccountsTable).where(eq(sellerPayoutAccountsTable.id, s.payoutAccountId)).then(r => r[0] ?? null)
    : null;

  res.json({
    ...s,
    grossAmountYuan: yuan(s.grossAmount),
    platformFeeYuan: yuan(s.platformFee),
    payoutAmountYuan: yuan(s.payoutAmount),
    statusLabel: STATUS_LABEL[s.status] ?? s.status,
    sellerNickname: seller?.nickname ?? `user#${s.sellerId}`,
    sellerHandle: seller?.handle ?? null,
    buyerNickname: buyer?.nickname ?? `user#${s.buyerId}`,
    orderTitle: po?.title ?? `order#${s.orderId}`,
    orderPaymentStatus: po?.paymentStatus ?? null,
    orderEscrowStatus: po?.escrowStatus ?? null,
    orderCompletedAt: po?.releasedAt?.toISOString() ?? null,
    payoutAccount: account ? {
      ...account,
      statusLabel: PAYOUT_LABEL[account.status] ?? account.status,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    } : null,
    paidAt: s.paidAt?.toISOString() ?? null,
    scheduledAt: s.scheduledAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  });
});

// ─── POST /api/admin/settlements/create-for-order ───────────────────────────
// settleWaitDays 基准：order.releasedAt（买家确认完成时间 = completedAt）
// 只有 escrowStatus="released" 的订单才允许进入结算等待期。
router.post("/admin/settlements/create-for-order", async (req: AuthedRequest, res): Promise<void> => {
  const orderId = parseInt(String(req.body?.orderId ?? ""), 10);
  if (isNaN(orderId)) { res.status(400).json({ error: "orderId 必填" }); return; }

  const [po] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, orderId));
  if (!po) { res.status(404).json({ error: "订单不存在" }); return; }
  if (po.paymentStatus !== "paid") {
    res.status(409).json({ error: "只能为已付款订单创建结算单" }); return;
  }

  // ⚠️ 必须订单已完成（escrowStatus=released + releasedAt 存在）才允许进入结算
  if (po.escrowStatus !== "released" || !po.releasedAt) {
    res.status(409).json({
      error: `订单尚未完成（当前 escrowStatus=${po.escrowStatus}）。只有买家确认完成（released）后才能创建结算单。`,
    }); return;
  }

  // 检查是否已有结算单
  const [existing] = await db.select({ id: settlementsTable.id }).from(settlementsTable)
    .where(eq(settlementsTable.orderId, orderId));
  if (existing) {
    res.status(409).json({ error: `订单已有结算单 #${existing.id}，不可重复创建` }); return;
  }

  const config = await loadSettlementConfig();
  const grossAmount = po.amountCents;
  const { platformFee, payoutAmount } = calcSettlement(grossAmount, config.platformFeeRate);

  // settleWaitDays 基准：releasedAt（订单完成时间），不是 paidAt
  const now = Date.now();
  const completedAt = po.releasedAt.getTime(); // 一定存在（上面已检查）
  const waitMs = config.settleWaitDays * 24 * 60 * 60 * 1000;
  const waitSatisfied = (now - completedAt) >= waitMs;
  const scheduledAt = new Date(completedAt + waitMs);

  // autoSettleEnabled：等待期满 + 自动结算开启 → pending；否则 → not_ready
  const initialStatus = (waitSatisfied && config.autoSettleEnabled) ? "pending" : "not_ready";

  const [s] = await db.insert(settlementsTable).values({
    orderId,
    sellerId: po.providerId,
    buyerId: po.buyerId,
    grossAmount,
    platformFee,
    payoutAmount,
    status: initialStatus,
    adminNote: [
      `费率 ${config.platformFeeRate}/10000（${(config.platformFeeRate / 100).toFixed(2)}%）`,
      `等待期 ${config.settleWaitDays}天`,
      `订单完成时间 ${po.releasedAt.toLocaleDateString("zh-CN")}`,
      `等待期${waitSatisfied ? "已满" : "未满"}`,
      `自动结算${config.autoSettleEnabled ? "开启" : "关闭"}`,
    ].join("，"),
    scheduledAt,
  }).returning();

  await logAdminAction(req, "settlement.create", "settlement", s.id, null, {
    before: null,
    after: {
      orderId,
      grossAmount,
      platformFee,
      payoutAmount,
      status: initialStatus,
      feeRate: config.platformFeeRate,
      settleWaitDays: config.settleWaitDays,
      completedAt: po.releasedAt.toISOString(),
      waitSatisfied,
      autoSettleEnabled: config.autoSettleEnabled,
    },
    reason: "管理员手动创建结算单",
  });

  res.json({
    ok: true,
    settlement: {
      ...s,
      grossAmountYuan: yuan(s.grossAmount),
      platformFeeYuan: yuan(s.platformFee),
      payoutAmountYuan: yuan(s.payoutAmount),
      statusLabel: STATUS_LABEL[s.status] ?? s.status,
    },
    config: {
      platformFeeRate: config.platformFeeRate,
      platformFeeRateDisplay: `${(config.platformFeeRate / 100).toFixed(2)}%（万分之 ${config.platformFeeRate}）`,
      settleWaitDays: config.settleWaitDays,
      autoSettleEnabled: config.autoSettleEnabled,
      waitSatisfied,
      completedAt: po.releasedAt.toISOString(),
      scheduledAt: scheduledAt.toISOString(),
    },
    notice: [
      "结算单已创建。",
      "⚠ settlement.paid 只能由真实第三方打款成功后系统写入，管理员不可手动设置。",
      `本次结算等待期基准：订单完成时间 releasedAt（不是 paidAt）。`,
    ].join(" "),
  });
});

// ─── POST /api/admin/settlements/:id/action ──────────────────────────────────
// 管理员可手动标记：pending / not_ready / held / failed / cancelled
// ⚠ paid 状态禁止手动设置，只能由真实打款成功后系统写入
router.post("/admin/settlements/:id/action", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }

  const action = String(req.body?.action ?? "");
  const note = String(req.body?.note ?? "").slice(0, 500);
  const ALLOWED = ["pending", "held", "cancelled", "failed", "not_ready"];
  if (!ALLOWED.includes(action)) {
    res.status(400).json({
      error: `不允许手动设置「${action}」。settlement.paid 只能由系统在真实打款成功后写入，管理员无权设置。`,
    }); return;
  }

  const [s] = await db.select().from(settlementsTable).where(eq(settlementsTable.id, id));
  if (!s) { res.status(404).json({ error: "结算记录不存在" }); return; }
  if (s.status === "paid") {
    res.status(409).json({ error: "已结算记录不可修改状态" }); return;
  }

  const before = { status: s.status, adminNote: s.adminNote };
  const [updated] = await db.update(settlementsTable).set({
    status: action,
    adminNote: note || s.adminNote,
    failReason: action === "failed" ? (note || s.failReason) : s.failReason,
    updatedAt: new Date(),
  }).where(eq(settlementsTable.id, id)).returning();

  await logAdminAction(req, `settlement.${action}`, "settlement", id, note || null, {
    before: before as any,
    after: { status: action, adminNote: note || s.adminNote },
    reason: note || null,
  });

  res.json({
    ok: true,
    status: updated.status,
    statusLabel: STATUS_LABEL[updated.status] ?? updated.status,
    updatedAt: updated.updatedAt.toISOString(),
  });
});

// ─── GET /api/admin/payout-accounts ─────────────────────────────────────────
router.get("/admin/payout-accounts", async (req: AuthedRequest, res): Promise<void> => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);

  const rows = await db
    .select({
      id: sellerPayoutAccountsTable.id,
      userId: sellerPayoutAccountsTable.userId,
      payoutType: sellerPayoutAccountsTable.payoutType,
      account: sellerPayoutAccountsTable.account,
      realName: sellerPayoutAccountsTable.realName,
      phone: sellerPayoutAccountsTable.phone,
      status: sellerPayoutAccountsTable.status,
      createdAt: sellerPayoutAccountsTable.createdAt,
      updatedAt: sellerPayoutAccountsTable.updatedAt,
      userNickname: usersTable.nickname,
      // V8.0-B OAuth 字段
      oauthProvider:  sellerPayoutAccountsTable.oauthProvider,
      providerOpenId: sellerPayoutAccountsTable.providerOpenId,
      oauthAuthedAt:  sellerPayoutAccountsTable.oauthAuthedAt,
      reauthRequired: sellerPayoutAccountsTable.reauthRequired,
    })
    .from(sellerPayoutAccountsTable)
    .leftJoin(usersTable, eq(sellerPayoutAccountsTable.userId, usersTable.id))
    .where(status ? eq(sellerPayoutAccountsTable.status, status) : undefined as any)
    .orderBy(desc(sellerPayoutAccountsTable.createdAt))
    .limit(limit);

  res.json({
    items: rows.map(r => ({
      ...r,
      accountMasked: r.account.replace(/(.{3}).*(.{4})/, "$1****$2"),
      statusLabel: PAYOUT_LABEL[r.status] ?? r.status,
      oauthProviderLabel:
        r.oauthProvider === "alipay" ? "支付宝授权" :
        r.oauthProvider === "wechat" ? "微信授权" : "人工核验",
      providerOpenIdMasked: r.providerOpenId
        ? r.providerOpenId.slice(0, 4) + "****" + r.providerOpenId.slice(-4)
        : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      oauthAuthedAt: r.oauthAuthedAt?.toISOString() ?? null,
    })),
    total: rows.length,
  });
});

// ─── POST /api/admin/payout-accounts/:id/verify ──────────────────────────────
router.post("/admin/payout-accounts/:id/verify", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }

  const action = String(req.body?.action ?? "verified");
  const note = String(req.body?.note ?? "").slice(0, 300);
  const ALLOWED = ["verified", "abnormal", "pending", "reset_oauth"];
  if (!ALLOWED.includes(action)) { res.status(400).json({ error: "非法操作" }); return; }

  const [acc] = await db.select().from(sellerPayoutAccountsTable).where(eq(sellerPayoutAccountsTable.id, id));
  if (!acc) { res.status(404).json({ error: "账户不存在" }); return; }

  const now = new Date();
  const before = { status: acc.status };
  const updatePayload: Record<string, any> = {
    status: action,
    updatedAt: now,
  };
  if (action === "verified") {
    updatePayload.verifiedAt = now;
    updatePayload.rejectedReason = null;
  } else if (action === "abnormal") {
    updatePayload.rejectedReason = note || null;
    updatePayload.verifiedAt = null;
  } else if (action === "pending") {
    updatePayload.verifiedAt = null;
    updatePayload.rejectedReason = null;
  } else if (action === "reset_oauth") {
    // V8.0-B: 重置 OAuth 授权（清空 token，需重新授权）
    updatePayload.status = "pending";
    updatePayload.accessTokenEnc  = null;
    updatePayload.refreshTokenEnc = null;
    updatePayload.reauthRequired  = true;
    updatePayload.verifiedAt      = null;
    updatePayload.rejectedReason  = null;
  }

  const [updated] = await db.update(sellerPayoutAccountsTable).set(updatePayload)
    .where(eq(sellerPayoutAccountsTable.id, id)).returning();

  await logAdminAction(req, `payout_account.${action}`, "payout_account", id, note || null, {
    before: before as any,
    after: { status: action, rejectedReason: updatePayload.rejectedReason ?? null },
    reason: note || null,
  });

  res.json({ ok: true, status: updated.status, statusLabel: PAYOUT_LABEL[updated.status] ?? updated.status });
});

// ─── POST /api/admin/settlements/:id/recheck ─────────────────────────────────
// 管理员重新检查结算条件（收款账户已核验 / 等待期满）
router.post("/admin/settlements/:id/recheck", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }

  const result = await recheckSettlement(id);

  if (result.upgraded) {
    await logAdminAction(req, "settlement.recheck_upgraded", "settlement", id, null, {
      before: { status: "not_ready" },
      after: { status: "pending" },
      reason: "管理员触发重新检查后升级为待结算",
    });
  }

  res.json(result);
});

// ─── GET /api/admin/settlement-stats ─────────────────────────────────────────
router.get("/admin/settlement-stats", async (_req: AuthedRequest, res): Promise<void> => {
  const statuses = ["not_ready", "pending", "processing", "paid", "failed", "held", "cancelled"] as const;
  const counts = await Promise.all(statuses.map(async s => {
    const [r] = await db.select({ c: sql<number>`count(*)::int` }).from(settlementsTable).where(eq(settlementsTable.status, s));
    return { status: s, count: r?.c ?? 0 };
  }));

  const [totalPayout] = await db.select({
    total: sql<number>`coalesce(sum(payout_amount), 0)::bigint`,
  }).from(settlementsTable).where(eq(settlementsTable.status, "paid"));

  const [totalFee] = await db.select({
    total: sql<number>`coalesce(sum(platform_fee), 0)::bigint`,
  }).from(settlementsTable).where(eq(settlementsTable.status, "paid"));

  const config = await loadSettlementConfig();
  const byStatus: Record<string, number> = {};
  for (const c of counts) byStatus[c.status] = c.count;

  res.json({
    byStatus,
    totalPayoutCents: Number(totalPayout?.total ?? 0),
    totalPayoutYuan: yuan(Number(totalPayout?.total ?? 0)),
    totalPlatformFeeCents: Number(totalFee?.total ?? 0),
    totalPlatformFeeYuan: yuan(Number(totalFee?.total ?? 0)),
    statusLabels: STATUS_LABEL,
    config: {
      platformFeeRate: config.platformFeeRate,
      platformFeeRateDisplay: `${(config.platformFeeRate / 100).toFixed(2)}%（万分之 ${config.platformFeeRate}）`,
      settleWaitDays: config.settleWaitDays,
      settleWaitDaysNote: "等待期从订单完成时间（releasedAt）开始算，不是付款时间（paidAt）",
      autoSettleEnabled: config.autoSettleEnabled,
    },
  });
});

export default router;
