// V7.5-B1: 支付回调骨架
// V7.7-B: 支付宝真实 notify 验签 + 订单状态更新；微信通道仍为骨架（缺 WECHAT_PAY_APP_ID）
// V7.7-B5: notify 通过 payment_attempts 精确定位订单，防止 outTradeNo 覆盖问题
import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { paymentOrdersTable, paymentAttemptsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyAlipayNotifySign } from "../lib/payments/alipay";
import {
  getWechatStatus, verifyWechatNotifySignature, decryptWechatResource,
  getWechatAppId, getWechatPublicKeyId, checkWechatpaySerial, checkWechatNotifyIdentity,
} from "../lib/payments/wechat";
import { isPaymentEnabled, getPaymentMode } from "../lib/payments/config";
import { findOrderByOutTradeNo, markWechatOrderPaid } from "../lib/payments/wechat-paid";
import { createNotification } from "../lib/notify";
import { logActivity } from "../lib/activity";

const router: IRouter = Router();

// ────────────────────────────────────────────────────────────────────────────
// V8.3-C: 微信支付回调（APIv3 真实验签 + AES-256-GCM 解密 + 幂等标记 paid）
// 微信约定：成功须返回 HTTP 200 + {code:"SUCCESS"}；失败返回非 200 + {code:"FAIL"} 触发重试。
// 资金流向：买家 → 微信支付 → 平台微信商户号；本轮不分账、不商家转账。
// ────────────────────────────────────────────────────────────────────────────
router.post("/payments/wechat/notify", async (req: Request, res: Response): Promise<void> => {
  const ack = () => res.status(200).json({ code: "SUCCESS", message: "成功" });
  const fail = (httpStatus: number, message: string) => res.status(httpStatus).json({ code: "FAIL", message });

  // 0. 通道未启用 / 配置不全：无法验签，记录后让微信稍后重试
  if (!isPaymentEnabled() || getPaymentMode() !== "production" || !getWechatStatus().configured) {
    req.log.warn({ msg: "[wechat.notify] channel not ready", enabled: isPaymentEnabled(), mode: getPaymentMode(), configured: getWechatStatus().configured });
    fail(503, "微信支付通道未就绪");
    return;
  }

  // 1. 取原始 body + 微信签名头
  const rawBody = (req as Request & { rawBody?: string }).rawBody ?? "";
  const timestamp = String(req.header("Wechatpay-Timestamp") ?? "");
  const nonce     = String(req.header("Wechatpay-Nonce") ?? "");
  const signature = String(req.header("Wechatpay-Signature") ?? "");
  const serial    = String(req.header("Wechatpay-Serial") ?? "");
  if (!rawBody || !timestamp || !nonce || !signature) {
    req.log.warn({ msg: "[wechat.notify] missing signature headers or body" });
    fail(401, "缺少验签所需头或请求体");
    return;
  }

  // 1b. V8.3-I.1: 严格校验 Wechatpay-Serial === 本地微信支付公钥 ID（公钥模式身份）。
  //     缺失 / 本地未配置公钥 ID / 不一致 → 拒绝，绝不进入验签、解密、入账。
  //     脱敏：仅记录失败原因与 Serial 末 4 位，不输出完整 Serial / 公钥 / 签名。
  const serialCheck = checkWechatpaySerial(serial, getWechatPublicKeyId());
  if (!serialCheck.ok) {
    req.log.warn({ msg: "[wechat.notify] serial REJECTED", reason: serialCheck.reason, serialTail: serial.slice(-4) });
    fail(401, "回调证书序列号校验失败");
    return;
  }

  // 2. 验签（仅在 Serial 匹配后，用微信支付公钥 RSA-SHA256）
  if (!verifyWechatNotifySignature({ timestamp, nonce, body: rawBody, signature })) {
    req.log.warn({ msg: "[wechat.notify] sign FAILED" });
    fail(401, "验签失败");
    return;
  }

  // 3. 解析外层 + 仅处理支付成功事件
  let envelope: { event_type?: string; resource?: { algorithm?: string; ciphertext: string; associated_data?: string; nonce: string } };
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    fail(400, "回调报文解析失败");
    return;
  }
  if (envelope.event_type !== "TRANSACTION.SUCCESS" || !envelope.resource) {
    req.log.info({ msg: "[wechat.notify] non-success event ignored", eventType: envelope.event_type });
    ack(); // 非支付成功事件：ACK 防止重试，但不改状态
    return;
  }

  // 4. 解密 resource（AES-256-GCM，APIv3 密钥）
  const decrypted = decryptWechatResource(envelope.resource);
  if (!decrypted) {
    req.log.error({ msg: "[wechat.notify] decrypt FAILED" });
    fail(500, "回调解密失败");
    return;
  }

  // 5. V8.3-I.1: 严格商户身份校验（appid / mchid / out_trade_no / amount.total）。
  //    任一缺失或不一致 → 拒绝，绝不调用 markWechatOrderPaid。
  const identity = checkWechatNotifyIdentity(decrypted, {
    appId: getWechatAppId(),
    mchId: (process.env.WECHAT_PAY_MCH_ID ?? "").trim(),
  });
  if (!identity.ok) {
    req.log.warn({ msg: "[wechat.notify] identity REJECTED", reason: identity.reason });
    fail(400, "回调商户身份校验失败");
    return;
  }
  const { outTradeNo, amountTotalCents } = identity;
  const tradeState    = String(decrypted["trade_state"] ?? "");
  const transactionId = String(decrypted["transaction_id"] ?? "").trim();
  const successTime   = decrypted["success_time"] ? String(decrypted["success_time"]) : null;

  if (tradeState !== "SUCCESS") {
    req.log.info({ msg: "[wechat.notify] non-final trade_state", tradeState });
    ack(); // 非终态成功：ACK 不改状态
    return;
  }

  // 6. 定位订单
  const { po, attempt } = await findOrderByOutTradeNo(outTradeNo);
  if (!po) {
    req.log.error({ msg: "[wechat.notify] order NOT FOUND", outTradeNo });
    await logActivity({
      actorUserId: 0, action: "payment.wechat.notify.unknown",
      targetType: "payment_order", targetId: 0,
      note: `outTradeNo=${outTradeNo} tradeState=${tradeState}`,
    });
    fail(500, "订单不存在");
    return;
  }

  // 7. 幂等标记 paid（脱敏快照：仅保留解密后的业务字段）
  const result = await markWechatOrderPaid(po, attempt, {
    transactionId,
    amountTotalCents,
    successTime,
    raw: decrypted,
  });

  if (result.status === "amount_mismatch") {
    req.log.error({ msg: "[wechat.notify] amount MISMATCH", outTradeNo, amountTotalCents, expected: po.amountCents, orderId: po.id });
    fail(500, "金额不匹配");
    return;
  }

  req.log.info({ msg: "[wechat.notify] processed", orderId: po.id, status: result.status, transactionId });
  ack();
});

// ────────────────────────────────────────────────────────────────────────────
// 支付宝 notify 回调（V7.7-B5: 通过 payment_attempts 精确查单）
// 支付宝要求响应纯文本 "success" 或 "fail"，不接受 JSON
// ────────────────────────────────────────────────────────────────────────────
router.post("/payments/alipay/notify", async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, string>;

  // 1. RSA2 验签（用支付宝公钥 ALIPAY_PUBLIC_KEY）
  const isValid = verifyAlipayNotifySign(body);
  if (!isValid) {
    req.log.warn({ msg: "[alipay.notify] sign FAILED", outTradeNo: body.out_trade_no });
    res.status(200).send("fail");
    return;
  }

  // 2. app_id 校验（防止其他应用的 notify 误命中）
  const notifyAppId = String(body.app_id ?? "").trim();
  const localAppId  = (process.env.ALIPAY_APP_ID ?? "").trim();
  if (localAppId && notifyAppId && notifyAppId !== localAppId) {
    req.log.warn({ msg: "[alipay.notify] app_id MISMATCH", notifyAppId });
    res.status(200).send("fail");
    return;
  }

  // 3. 仅处理终态（TRADE_SUCCESS / TRADE_FINISHED）
  const tradeStatus = body.trade_status;
  if (tradeStatus !== "TRADE_SUCCESS" && tradeStatus !== "TRADE_FINISHED") {
    req.log.info({ msg: "[alipay.notify] non-final trade_status", tradeStatus });
    res.status(200).send("success"); // ACK 告知支付宝已收到，但不改状态
    return;
  }

  // 4. outTradeNo 格式校验
  const outTradeNo = String(body.out_trade_no ?? "").trim();
  if (!outTradeNo) {
    req.log.warn({ msg: "[alipay.notify] missing out_trade_no" });
    res.status(200).send("fail");
    return;
  }

  // 5. V7.7-B5: 优先通过 payment_attempts.outTradeNo 精确查找（不怕 order.outTradeNo 被覆盖）
  const [attempt] = await db.select().from(paymentAttemptsTable)
    .where(eq(paymentAttemptsTable.outTradeNo, outTradeNo));

  let po = null;
  if (attempt) {
    const [order] = await db.select().from(paymentOrdersTable)
      .where(eq(paymentOrdersTable.id, attempt.paymentOrderId));
    po = order ?? null;
  }

  // 5b. 兜底：attempt 找不到时，尝试直接匹配 payment_orders.outTradeNo（兼容历史数据）
  if (!po) {
    const [direct] = await db.select().from(paymentOrdersTable)
      .where(eq(paymentOrdersTable.outTradeNo, outTradeNo));
    po = direct ?? null;
  }

  // 5c. 兜底2：解析 PO{id}-{ts} 格式匹配 orderId（最后防线）
  if (!po) {
    const m = outTradeNo.match(/^PO(\d+)-\d+$/);
    if (m) {
      const orderId = parseInt(m[1], 10);
      const [candidate] = await db.select().from(paymentOrdersTable)
        .where(eq(paymentOrdersTable.id, orderId));
      if (candidate && outTradeNo.startsWith(`PO${candidate.id}-`)) {
        po = candidate;
      }
    }
  }

  if (!po) {
    req.log.error({ msg: "[alipay.notify] order NOT FOUND", outTradeNo, attemptFound: !!attempt });
    await logActivity({
      actorUserId: 0, action: "payment.alipay.notify.unknown",
      targetType: "payment_order", targetId: 0,
      note: `outTradeNo=${outTradeNo} tradeStatus=${tradeStatus}`,
    });
    res.status(200).send("fail");
    return;
  }

  // 6. 幂等：已付款则直接 ACK，不重复写库
  if (po.paymentStatus === "paid") {
    req.log.info({ msg: "[alipay.notify] already paid (idempotent)", orderId: po.id });
    // 幂等更新 attempt 状态
    if (attempt && attempt.status !== "paid") {
      await db.update(paymentAttemptsTable).set({
        status: "paid",
        thirdPartyTradeNo: String(body.trade_no ?? "").trim() || attempt.thirdPartyTradeNo,
      }).where(eq(paymentAttemptsTable.id, attempt.id));
    }
    res.status(200).send("success");
    return;
  }

  // 7. 金额校验（防小额攻击：允许 ±0.005 分误差）
  const notifyAmount = parseFloat(body.total_amount ?? "0");
  const expectedAmount = po.amountCents / 100;
  if (Math.abs(notifyAmount - expectedAmount) > 0.005) {
    req.log.error({ msg: "[alipay.notify] amount MISMATCH", notifyAmount, expectedAmount, orderId: po.id });
    res.status(200).send("fail");
    return;
  }

  const now = new Date();
  const alipayTradeNo = String(body.trade_no ?? "").trim();
  const rawSnapshot = Object.fromEntries(Object.entries(body).filter(([k]) => k !== "sign"));

  // 8. 更新 attempt（如果存在）
  if (attempt && attempt.status !== "paid") {
    await db.update(paymentAttemptsTable).set({
      status: "paid",
      thirdPartyTradeNo: alipayTradeNo,
      rawNotify: rawSnapshot,
      paidAt: now,
      lastQueriedAt: now,
    }).where(eq(paymentAttemptsTable.id, attempt.id));
  }

  // 9. 更新订单：paid + not_started（用户侧显示"已付款，等待服务方开始"）
  await db.update(paymentOrdersTable).set({
    paymentStatus: "paid",
    escrowStatus: "not_started",
    paymentChannel: "alipay",
    tradeNo: alipayTradeNo,
    outTradeNo,
    paidAt: now,
    updatedAt: now,
    isMockPayment: false,
    payloadSnapshot: rawSnapshot,
  }).where(eq(paymentOrdersTable.id, po.id));

  req.log.info({ msg: "[alipay.notify] order PAID", orderId: po.id, tradeNo: alipayTradeNo, attemptId: attempt?.id });

  // 10. 站内通知（闲鱼心智文案）
  await createNotification({
    userId: po.buyerId, type: "order",
    title: "支付成功",
    content: `订单《${po.title}》支付成功（¥${(po.amountCents / 100).toFixed(2)}），等待服务方开始制作。`,
    relatedId: po.id, relatedType: "payment_order",
  });
  await createNotification({
    userId: po.providerId, type: "order",
    title: "买家已付款，请开始交付",
    content: `订单《${po.title}》（¥${(po.amountCents / 100).toFixed(2)}）买家已付款，请按约定开始交付。`,
    relatedId: po.id, relatedType: "payment_order",
  });

  // 11. 审计日志
  await logActivity({
    actorUserId: po.buyerId,
    action: "payment.alipay.paid",
    targetType: "payment_order",
    targetId: po.id,
    note: `notify tradeNo=${alipayTradeNo} outTradeNo=${outTradeNo} amount=${notifyAmount} attemptId=${attempt?.id ?? "legacy"}`,
  });

  res.status(200).send("success");
});

export default router;
