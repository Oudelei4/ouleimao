import {
  db, settlementsTable, sellerPayoutAccountsTable, systemConfigTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "./logger";

const SETTINGS_KEY = "platform_settings";
const DEFAULT_CONFIG = {
  platformFeeRate: 10,
  settleWaitDays: 7,
  autoSettleEnabled: false,
  deliveryDays: 7,
  confirmWindowDays: 3,
};

export async function loadConfig() {
  try {
    const [row] = await db.select().from(systemConfigTable)
      .where(eq(systemConfigTable.key, SETTINGS_KEY));
    if (row?.value) {
      const v = row.value as Record<string, unknown>;
      return {
        platformFeeRate:
          typeof v["platformFeeRate"] === "number" ? v["platformFeeRate"] : DEFAULT_CONFIG.platformFeeRate,
        settleWaitDays:
          typeof v["settleWaitDays"] === "number" ? v["settleWaitDays"] : DEFAULT_CONFIG.settleWaitDays,
        autoSettleEnabled:
          typeof v["autoSettleEnabled"] === "boolean" ? v["autoSettleEnabled"] : DEFAULT_CONFIG.autoSettleEnabled,
        deliveryDays:
          typeof v["deliveryDays"] === "number" ? v["deliveryDays"] : DEFAULT_CONFIG.deliveryDays,
        confirmWindowDays:
          typeof v["confirmWindowDays"] === "number" ? v["confirmWindowDays"] : DEFAULT_CONFIG.confirmWindowDays,
      };
    }
  } catch (_) { /* use defaults */ }
  return { ...DEFAULT_CONFIG };
}

export function calcSettlementAmounts(grossCents: number, feeRateBasisPoints: number) {
  const platformFee = Math.floor(grossCents * feeRateBasisPoints / 10000);
  return { platformFee, payoutAmount: grossCents - platformFee };
}

/**
 * 幂等地为已完成订单生成结算单。
 * 同一 orderId 已有结算单时直接跳过，不报错。
 * 触发点：payment-orders confirm-received（escrowStatus → released）
 */
export async function autoCreateSettlement(
  orderId: number,
  po: { amountCents: number; providerId: number; buyerId: number; releasedAt: Date | null },
): Promise<void> {
  // 幂等检查：已有结算单则跳过
  const [existing] = await db.select({ id: settlementsTable.id })
    .from(settlementsTable).where(eq(settlementsTable.orderId, orderId));
  if (existing) return;

  const config = await loadConfig();
  const { platformFee, payoutAmount } = calcSettlementAmounts(po.amountCents, config.platformFeeRate);

  const releasedMs = po.releasedAt ? po.releasedAt.getTime() : Date.now();
  const waitMs = config.settleWaitDays * 24 * 60 * 60 * 1000;
  const scheduledAt = new Date(releasedMs + waitMs);
  const waitSatisfied = Date.now() >= releasedMs + waitMs;

  // 检查服务方是否有已核验收款账户
  const [verifiedAccount] = await db
    .select()
    .from(sellerPayoutAccountsTable)
    .where(and(
      eq(sellerPayoutAccountsTable.userId, po.providerId),
      eq(sellerPayoutAccountsTable.status, "verified"),
    ));

  let status = "not_ready";
  let failReason: string | null = null;

  if (!verifiedAccount) {
    failReason = "收款账户未验证，请在「我的收款账户」完成绑定后联系平台核验";
  } else if (!waitSatisfied) {
    failReason = `结算等待期（${config.settleWaitDays}天），预计可结算：${scheduledAt.toLocaleDateString("zh-CN")}`;
  } else if (config.autoSettleEnabled) {
    status = "pending";
  } else {
    failReason = "等待期已满，平台将手动处理结算，请耐心等待";
  }

  try {
    await db.insert(settlementsTable).values({
      orderId,
      sellerId: po.providerId,
      buyerId: po.buyerId,
      grossAmount: po.amountCents,
      platformFee,
      payoutAmount,
      payoutType: verifiedAccount?.payoutType ?? null,
      payoutAccountId: verifiedAccount?.id ?? null,
      status,
      failReason,
      scheduledAt,
      adminNote: [
        `费率 ${config.platformFeeRate}/10000（${(config.platformFeeRate / 100).toFixed(2)}%）`,
        `等待期 ${config.settleWaitDays}天（基准：releasedAt）`,
        `收款账户${verifiedAccount ? "已核验" : "未核验"}`,
        `自动结算${config.autoSettleEnabled ? "开启" : "关闭"}`,
      ].join("，"),
    });
    logger.info({ orderId, status }, "settlement auto-created on order release");
  } catch (e: unknown) {
    const code = (e as Record<string, unknown>)?.["code"];
    if (code === "23505") return; // unique violation → 幂等，跳过
    logger.error({ err: e, orderId }, "settlement auto-create failed");
    throw e;
  }
}

/**
 * 重新检查结算条件，条件满足则升级到 pending。
 * 只对 not_ready 状态有效，幂等。
 */
export async function recheckSettlement(
  settlementId: number,
): Promise<{ upgraded: boolean; newStatus: string; reason?: string }> {
  const [s] = await db.select().from(settlementsTable).where(eq(settlementsTable.id, settlementId));
  if (!s) return { upgraded: false, newStatus: "not_found" };
  if (s.status !== "not_ready") return { upgraded: false, newStatus: s.status };

  const config = await loadConfig();
  const [verifiedAccount] = await db
    .select()
    .from(sellerPayoutAccountsTable)
    .where(and(
      eq(sellerPayoutAccountsTable.userId, s.sellerId),
      eq(sellerPayoutAccountsTable.status, "verified"),
    ));

  if (!verifiedAccount) {
    return { upgraded: false, newStatus: "not_ready", reason: "收款账户未验证" };
  }

  const waitSatisfied = !s.scheduledAt || Date.now() >= s.scheduledAt.getTime();
  if (!waitSatisfied) {
    return {
      upgraded: false,
      newStatus: "not_ready",
      reason: `等待期未满，预计可结算：${s.scheduledAt?.toLocaleDateString("zh-CN")}`,
    };
  }

  if (!config.autoSettleEnabled) {
    await db.update(settlementsTable).set({
      failReason: "等待期已满，平台将手动处理结算",
      payoutType: verifiedAccount.payoutType,
      payoutAccountId: verifiedAccount.id,
      updatedAt: new Date(),
    }).where(eq(settlementsTable.id, settlementId));
    return { upgraded: false, newStatus: "not_ready", reason: "等待期已满，平台将手动处理结算" };
  }

  await db.update(settlementsTable).set({
    status: "pending",
    failReason: null,
    payoutType: verifiedAccount.payoutType,
    payoutAccountId: verifiedAccount.id,
    updatedAt: new Date(),
  }).where(eq(settlementsTable.id, settlementId));

  logger.info({ settlementId }, "settlement recheckd → pending");
  return { upgraded: true, newStatus: "pending" };
}
