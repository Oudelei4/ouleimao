// V7.5-B1: 支付宝占位驱动
// V7.7-A: 新增 ALIPAY_GATEWAY、HTTPS 检查、Replit 域名警告、字段中文标注
// V7.7-B: 接入真实手机网站支付（alipay.trade.wap.pay）；RSA2 由 Node.js crypto 实现，零外部 SDK 依赖
import crypto from "crypto";
import type {
  CreatePaymentRequest, CreatePaymentResult,
  PaymentConfigStatus, PaymentNotifyResult,
} from "./types";
import { envHas, getPaymentMode, isAlipayEnabled } from "./config";

const ALIPAY_FIELDS = [
  { key: "ALIPAY_APP_ID",      label: "应用 APPID" },
  { key: "ALIPAY_PRIVATE_KEY", label: "应用私钥（RSA2）" },
  { key: "ALIPAY_PUBLIC_KEY",  label: "支付宝公钥（验签）" },
  { key: "ALIPAY_GATEWAY",     label: "网关地址（openapi.alipay.com）" },
  { key: "ALIPAY_NOTIFY_URL",  label: "异步回调地址（必须 HTTPS）" },
  { key: "ALIPAY_RETURN_URL",  label: "同步跳转地址" },
] as const;

function checkNotifyUrl(envKey: string): { httpsOk: boolean; isReplit: boolean; full: string } {
  const v = (process.env[envKey] ?? "").trim();
  return {
    httpsOk: v.length > 0 && v.startsWith("https://"),
    isReplit: v.includes(".replit.dev") || v.includes(".pike.replit.dev"),
    full: v || "(未设置)",
  };
}

export function getAlipayStatus(): PaymentConfigStatus {
  const fields = ALIPAY_FIELDS.map(({ key, label }) => ({ key, label, configured: envHas(key) }));
  const configured = fields.every(f => f.configured);
  const missing = fields.filter(f => !f.configured);
  const nc = checkNotifyUrl("ALIPAY_NOTIFY_URL");

  return {
    channel: "alipay",
    label: "支付宝",
    configured,
    enabled: isAlipayEnabled(), // V8.3-I: 暴露渠道开关给前端（密钥齐 ≠ 已开启）
    fields,
    notifyUrl: "/api/payments/alipay/notify",
    notifyUrlFull: nc.full,
    notifyUrlHttpsOk: nc.httpsOk,
    notifyUrlIsReplit: nc.isReplit,
    note: configured
      ? "可接入手机网站支付（H5 支付）"
      : `尚缺 ${missing.length} 项：${missing.map(f => f.label).join("、")}`,
    missingCount: missing.length,
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// RSA2 签名工具（Node.js crypto 内置，零外部 SDK 依赖）
// ──────────────────────────────────────────────────────────────────────────────

/** 将无 PEM 头的原始 base64 包裹成 PEM 格式，已有 PEM 头则直接返回 */
function wrapPem(raw: string, type: "RSA PRIVATE KEY" | "PUBLIC KEY"): string {
  const clean = raw.replace(/\s+/g, "");
  if (clean.startsWith("-----BEGIN")) return raw;
  const body = clean.match(/.{1,64}/g)?.join("\n") ?? clean;
  return `-----BEGIN ${type}-----\n${body}\n-----END ${type}-----`;
}

/** 签名原文：排除 sign 及空值，按 key ASCII 升序，k=v 拼接（不做 URL 编码）
 *  注意：sign_type=RSA2 必须参与签名，不能排除（支付宝规范要求） */
function buildSignContent(params: Record<string, string>): string {
  return Object.keys(params)
    .filter(k => k !== "sign" && params[k] !== "" && params[k] != null)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join("&");
}

/** RSA-SHA256（RSA2）签名，返回 base64
 *  支持两种格式：
 *  1. 无 PEM 头的 PKCS#8 DER base64（支付宝密钥工具导出的私钥）
 *  2. 带 PEM 头的标准 PEM 字符串（手动添加头的用户）
 */
function rsaSign(content: string, privateKeyRaw: string): string {
  const clean = privateKeyRaw.replace(/\s+/g, "");
  let keyObj: crypto.KeyObject;
  if (clean.startsWith("-----BEGIN")) {
    keyObj = crypto.createPrivateKey(privateKeyRaw);
  } else {
    // 支付宝密钥工具生成的私钥是 PKCS#8 DER 格式的 base64
    const derBuf = Buffer.from(clean, "base64");
    try {
      keyObj = crypto.createPrivateKey({ key: derBuf, format: "der", type: "pkcs8" });
    } catch {
      keyObj = crypto.createPrivateKey({ key: derBuf, format: "der", type: "pkcs1" });
    }
  }
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(content, "utf8");
  return signer.sign(keyObj, "base64");
}

/** RSA-SHA256 验签（用支付宝公钥验证支付宝发过来的 notify） */
export function verifyAlipayNotifySign(params: Record<string, string>): boolean {
  const publicKeyRaw = (process.env.ALIPAY_PUBLIC_KEY ?? "").trim();
  if (!publicKeyRaw) return false;
  const sign = params.sign;
  if (!sign) return false;
  try {
    const pem = wrapPem(publicKeyRaw, "PUBLIC KEY");
    const content = buildSignContent(params);
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(content, "utf8");
    return verifier.verify(pem, sign, "base64");
  } catch {
    return false;
  }
}

/** CST 时间戳，支付宝要求格式：YYYY-MM-DD HH:MM:SS（北京时间） */
function cstTimestamp(): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// ──────────────────────────────────────────────────────────────────────────────
// 支付宝手机网站支付（alipay.trade.wap.pay）URL 构建
// ──────────────────────────────────────────────────────────────────────────────

/**
 * 构造 alipay.trade.wap.pay GET 跳转 URL。
 * 签名和 URL 均只包含非空字段，保证一致性。
 */
export function buildAlipayWapPayUrl(opts: {
  orderId: number;
  outTradeNo: string;
  amountCents: number;
  title: string;
}): { ok: true; payUrl: string } | { ok: false; error: string } {
  const appId      = (process.env.ALIPAY_APP_ID ?? "").trim();
  const privateKey = (process.env.ALIPAY_PRIVATE_KEY ?? "").trim();
  const gateway    = (process.env.ALIPAY_GATEWAY ?? "https://openapi.alipay.com/gateway.do").trim();
  const notifyUrl  = (process.env.ALIPAY_NOTIFY_URL ?? "").trim();
  const returnBase = (process.env.ALIPAY_RETURN_URL ?? "").trim();

  if (!appId || !privateKey) return { ok: false, error: "支付宝 APPID 或私钥未配置" };

  const bizContent = JSON.stringify({
    out_trade_no: opts.outTradeNo,
    total_amount: (opts.amountCents / 100).toFixed(2),
    subject: opts.title.slice(0, 256),
    product_code: "QUICK_WAP_WAY",
  });

  // 只加入非空字段，保证 sign 与 URL 一致
  const signParams: Record<string, string> = {
    app_id:      appId,
    method:      "alipay.trade.wap.pay",
    format:      "JSON",
    charset:     "utf-8",
    sign_type:   "RSA2",
    timestamp:   cstTimestamp(),
    version:     "1.0",
    biz_content: bizContent,
  };
  if (notifyUrl) signParams.notify_url = notifyUrl;
  if (returnBase) signParams.return_url = `${returnBase}?order_id=${opts.orderId}`;

  try {
    const content = buildSignContent(signParams);
    const sign = rsaSign(content, privateKey);
    const allParams = { ...signParams, sign };
    const query = Object.entries(allParams)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    return { ok: true, payUrl: `${gateway}?${query}` };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// 对外接口
// ──────────────────────────────────────────────────────────────────────────────

export async function createAlipayPayment(req: CreatePaymentRequest): Promise<CreatePaymentResult> {
  // V8.3-I: 支付宝通道独立开关。关闭时拒绝「新建支付单」并给出友好维护文案；
  // 不影响支付宝 notify 异步回调（已有订单回调仍正常处理）。
  if (!isAlipayEnabled()) {
    return { ok: false, code: "ALIPAY_DISABLED", message: "支付宝通道暂时维护中，请改用微信支付。",
      qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
  }
  if (!getAlipayStatus().configured) {
    return { ok: false, code: "PAYMENT_CONFIG_INCOMPLETE", message: "支付宝配置不完整，请联系平台管理员",
      qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
  }
  if (getPaymentMode() === "sandbox") {
    return { ok: false, code: "PAYMENT_MODE_SANDBOX", message: "支付宝沙箱模式：本阶段仅记录尝试，不生成真实支付链接",
      qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
  }

  // Production：真实生成 H5 支付跳转链接
  const outTradeNo = `PO${req.orderId}-${Date.now()}`;
  const result = buildAlipayWapPayUrl({
    orderId: req.orderId,
    outTradeNo,
    amountCents: req.amountCents,
    title: req.title,
  });
  if (!result.ok) {
    return { ok: false, code: "ALIPAY_SDK_ERROR", message: result.error,
      qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
  }
  return {
    ok: true, code: "OK",
    message: "支付链接已生成，正在跳转支付宝",
    qrCodeUrl: null,
    payUrl: result.payUrl,
    thirdPartyOrderNo: outTradeNo,
  };
}

export async function handleAlipayNotify(): Promise<PaymentNotifyResult> {
  // V7.7-B: 真实 notify 处理已移至路由层（payment-misc.ts），此函数为兜底占位
  return { ok: false, code: "PRODUCTION_NOT_IMPLEMENTED", message: "notify 应通过路由层处理" };
}

// ──────────────────────────────────────────────────────────────────────────────
// V7.7-B4: 支付宝主动查单 alipay.trade.query
// ──────────────────────────────────────────────────────────────────────────────
export interface AlipayQueryResult {
  ok: boolean;
  tradeStatus?: string;   // TRADE_SUCCESS | TRADE_FINISHED | WAIT_BUYER_PAY | TRADE_CLOSED
  tradeNo?: string;
  totalAmount?: string;
  buyerPayAmount?: string;
  rawResponse?: Record<string, unknown>;
  error?: string;
}

export async function alipayTradeQuery(outTradeNo: string): Promise<AlipayQueryResult> {
  const appId      = (process.env.ALIPAY_APP_ID      ?? "").trim();
  const privateKey = (process.env.ALIPAY_PRIVATE_KEY ?? "").trim();
  const gateway    = (process.env.ALIPAY_GATEWAY     ?? "https://openapi.alipay.com/gateway.do").trim();

  if (!appId || !privateKey) return { ok: false, error: "支付宝配置不完整" };

  const bizContent = JSON.stringify({ out_trade_no: outTradeNo });
  const signParams: Record<string, string> = {
    app_id:      appId,
    method:      "alipay.trade.query",
    format:      "JSON",
    charset:     "utf-8",
    sign_type:   "RSA2",
    timestamp:   cstTimestamp(),
    version:     "1.0",
    biz_content: bizContent,
  };
  const content = buildSignContent(signParams);
  const sign = rsaSign(content, privateKey);
  const allParams = { ...signParams, sign };
  const body = Object.entries(allParams)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  try {
    const resp = await fetch(gateway, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` };
    const data = await resp.json() as Record<string, unknown>;
    const qr = data["alipay_trade_query_response"] as Record<string, unknown> | undefined;
    if (!qr) return { ok: false, error: "invalid response structure", rawResponse: data };
    if (String(qr["code"]) !== "10000") {
      return { ok: false, error: `${qr["code"]}: ${qr["msg"]}`, rawResponse: qr };
    }
    return {
      ok: true,
      tradeStatus:     String(qr["trade_status"]     ?? ""),
      tradeNo:         String(qr["trade_no"]         ?? ""),
      totalAmount:     String(qr["total_amount"]     ?? ""),
      buyerPayAmount:  String(qr["buyer_pay_amount"] ?? ""),
      rawResponse: qr,
    };
  } catch (e: unknown) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}
