// V8.3-C: 微信支付成功后标记订单 paid 的共享工具。
// 被 notify 路由（payment-misc.ts）与主动查单（payment-orders.ts sync-wechat）复用，
// 保证「微信付款成功 → 订单变 paid」只有一套逻辑，避免两处实现漂移。
//
// 资金流向：买家 → 微信支付 → 平台微信商户号。
// 本轮不分账、不商家转账、不写服务方自动收款；仅推进买家侧 paymentStatus=paid。
import { db, paymentOrdersTable, paymentAttemptsTable } from "@workspace/db";
import { eq, and, ne } from "drizzle-orm";
import { notifyWithEmail } from "../notify";
import { logActivity } from "../activity";
import { loadConfig } from "../settlement-util";

export interface WechatPaidInput {
  transactionId: string;     // 微信支付订单号 transaction_id
  amountTotalCents: number;  // 微信回调/查单 amount.total（单位：分）
  successTime: string | null; // 微信 success_time（RFC3339），用于 paidAt
  raw: Record<string, unknown>; // 脱敏后的回调/查单内容
}

export type WechatPaidResultStatus =
  | "paid"            // 本次首次标记 paid
  | "already_paid"    // 幂等：订单已是 paid，未重复处理
  | "amount_mismatch" // 金额与平台订单不符，拒绝标记
  | "order_not_found";

export interface WechatPaidResult {
  status: WechatPaidResultStatus;
  changed: boolean;
  orderId?: number;
}

/** 解析微信 success_time（RFC3339，带时区），失败回退 now */
function parseSuccessTime(s: string | null): Date {
  if (!s) return new Date();
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

/**
 * 通过 out_trade_no 定位订单：
 * 1. payment_attempts.outTradeNo 精确命中（主路径）
 * 2. payment_orders.outTradeNo 兜底（历史数据）
 * 3. 解析 PO{id}-{ts} 格式（最后防线）
 */
export async function findOrderByOutTradeNo(outTradeNo: string): Promise<{
  po: typeof paymentOrdersTable.$inferSelect | null;
  attempt: typeof paymentAttemptsTable.$inferSelect | null;
}> {
  const [attempt] = await db.select().from(paymentAttemptsTable)
    .where(eq(paymentAttemptsTable.outTradeNo, outTradeNo));

  let po: typeof paymentOrdersTable.$inferSelect | null = null;
  if (attempt) {
    const [order] = await db.select().from(paymentOrdersTable)
      .where(eq(paymentOrdersTable.id, attempt.paymentOrderId));
    po = order ?? null;
  }
  if (!po) {
    const [direct] = await db.select().from(paymentOrdersTable)
      .where(eq(paymentOrdersTable.outTradeNo, outTradeNo));
    po = direct ?? null;
  }
  if (!po) {
    const m = outTradeNo.match(/^PO(\d+)-\d+$/);
    if (m) {
      const orderId = parseInt(m[1], 10);
      const [candidate] = await db.select().from(paymentOrdersTable)
        .where(eq(paymentOrdersTable.id, orderId));
      if (candidate && outTradeNo.startsWith(`PO${candidate.id}-`)) po = candidate;
    }
  }
  return { po, attempt: attempt ?? null };
}

/**
 * 微信付款成功 → 标记订单 paid（幂等 + 金额校验）。
 * - 已 paid：不重复写库、不重复结算，仅补齐 attempt 的 thirdPartyTradeNo。
 * - 金额不符：拒绝标记。
 * - 首次成功：写 attempt.paid + order.paid（escrowStatus=not_started）+ 双方通知 + 审计。
 */
export async function markWechatOrderPaid(
  po: typeof paymentOrdersTable.$inferSelect,
  attempt: typeof paymentAttemptsTable.$inferSelect | null,
  input: WechatPaidInput,
): Promise<WechatPaidResult> {
  // 幂等：已 paid
  if (po.paymentStatus === "paid") {
    if (attempt && attempt.status !== "paid") {
      await db.update(paymentAttemptsTable).set({
        status: "paid",
        thirdPartyTradeNo: input.transactionId || attempt.thirdPartyTradeNo,
      }).where(eq(paymentAttemptsTable.id, attempt.id));
    }
    return { status: "already_paid", changed: false, orderId: po.id };
  }

  // 金额校验（分单位精确比对）
  if (!Number.isFinite(input.amountTotalCents) || input.amountTotalCents !== po.amountCents) {
    return { status: "amount_mismatch", changed: false, orderId: po.id };
  }

  const paidAt = parseSuccessTime(input.successTime);
  const now = new Date();
  const config = await loadConfig();
  const deliveryDeadlineAt = po.deliveryDeadlineAt
    ?? new Date(paidAt.getTime() + config.deliveryDays * 24 * 60 * 60 * 1000);

  // 原子 compare-and-set：仅当订单仍非 paid 时才落库。
  // 并发场景（notify 与 sync 同时命中、或微信重复回调）下只有一个调用能拿到 returning 行，
  // 其余调用 updated.length===0 → 走幂等分支，不重复发通知/审计/结算。
  const updated = await db.update(paymentOrdersTable).set({
    paymentStatus: "paid",
    escrowStatus: "not_started",
    paymentChannel: "wechat",
    tradeNo: input.transactionId,
    outTradeNo: attempt ? attempt.outTradeNo : po.outTradeNo,
    paidAt,
    deliveryDeadlineAt,
    updatedAt: now,
    isMockPayment: false,
    payloadSnapshot: input.raw,
  }).where(and(
    eq(paymentOrdersTable.id, po.id),
    ne(paymentOrdersTable.paymentStatus, "paid"),
  )).returning({ id: paymentOrdersTable.id });

  // 补齐 attempt（无论是否本调用赢得竞争，attempt.paid 标记都幂等安全）
  if (attempt && attempt.status !== "paid") {
    await db.update(paymentAttemptsTable).set({
      status: "paid",
      thirdPartyTradeNo: input.transactionId,
      rawNotify: input.raw,
      paidAt,
      lastQueriedAt: now,
    }).where(eq(paymentAttemptsTable.id, attempt.id));
  }

  // 竞争失败：另一调用已把订单标记 paid，本次不重复发通知/审计
  if (updated.length === 0) {
    return { status: "already_paid", changed: false, orderId: po.id };
  }

  // 站内通知 + 邮件（与支付宝成功文案一致）
  await notifyWithEmail(
    { userId: po.buyerId, type: "order", title: "支付成功", content: `订单《${po.title}》支付成功（¥${(po.amountCents / 100).toFixed(2)}），等待服务方开始制作。`, relatedId: po.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】订单支付成功", title: "支付成功，等待服务方开始", body: `您的订单《${po.title}》已支付成功（¥${(po.amountCents / 100).toFixed(2)}），服务方将尽快开始制作，完成后会通知您验收。`, ctaPath: `/orders/${po.id}`, ctaText: "查看订单" },
  );
  await notifyWithEmail(
    { userId: po.providerId, type: "order", title: "买家已付款，请开始交付", content: `订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已付款，请按约定开始交付。`, relatedId: po.id, relatedType: "payment_order" },
    { subject: "【欧雷猫】买家已付款，请开始制作", title: "买家已付款，请按约定开始交付", body: `好消息！订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已完成支付，请尽快登录平台点击「开始制作」，并按约定时间完成交付。`, ctaPath: `/orders/${po.id}`, ctaText: "立即处理" },
  );

  await logActivity({
    actorUserId: po.buyerId, action: "payment.wechat.paid",
    targetType: "payment_order", targetId: po.id,
    note: `transactionId=${input.transactionId} outTradeNo=${attempt?.outTradeNo ?? po.outTradeNo} amountCents=${input.amountTotalCents}`,
  });

  return { status: "paid", changed: true, orderId: po.id };
}
