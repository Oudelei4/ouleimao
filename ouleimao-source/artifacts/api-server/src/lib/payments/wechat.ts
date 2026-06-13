// V7.5-B1: 微信支付占位驱动 — 不做真实签名 / 二维码 / 回调状态变更
// V7.7-A: 新增 HTTPS 检查、Replit 域名警告、字段中文标注
// V8.3-C: 微信 Native 真实下单 + APIv3 验签/解密 + 主动查单（纯 Node.js crypto，零外部 SDK）
//         资金流向：买家 → 微信支付 → 平台微信商户号；本轮不分账、不商家转账。
import crypto from "crypto";
import type {
  CreatePaymentRequest, CreatePaymentResult,
  PaymentConfigStatus, PaymentNotifyResult,
} from "./types";
import { envHas, getPaymentMode, isWechatPayEnabled } from "./config";

const WECHAT_API_BASE = "https://api.mch.weixin.qq.com";

// ──────────────────────────────────────────────────────────────────────────────
// 配置体检
// ──────────────────────────────────────────────────────────────────────────────

/** APPID 支持两个来源：WECHAT_PAY_APP_ID 优先，回退 WECHAT_APP_ID */
export function getWechatAppId(): string {
  return (process.env.WECHAT_PAY_APP_ID ?? process.env.WECHAT_APP_ID ?? "").trim();
}

function appIdConfigured(): boolean {
  return getWechatAppId().length > 0;
}

/**
 * V8.3-I.1: 微信支付公钥 ID（公钥模式下用于识别微信返回签名所使用的公钥）。
 * 仅用于与回调头 Wechatpay-Serial 比对；绝不等同于商户证书序列号 WECHAT_PAY_CERT_SERIAL_NO。
 */
export function getWechatPublicKeyId(): string {
  return (process.env.WECHAT_PAY_PUBLIC_KEY_ID ?? "").trim();
}

const WECHAT_FIELDS = [
  { key: "WECHAT_PAY_MCH_ID",         label: "商户号（mchid）" },
  { key: "WECHAT_PAY_APP_ID",         label: "应用 APPID（或 WECHAT_APP_ID）" },
  { key: "WECHAT_PAY_API_V3_KEY",     label: "APIv3 密钥" },
  { key: "WECHAT_PAY_CERT_SERIAL_NO", label: "商户证书序列号（请求签名 serial_no）" },
  { key: "WECHAT_PAY_PRIVATE_KEY",    label: "商户私钥（apiclient_key.pem）" },
  { key: "WECHAT_PAY_PUBLIC_KEY",     label: "微信支付公钥（回调验签用）" },
  { key: "WECHAT_PAY_PUBLIC_KEY_ID",  label: "微信支付公钥 ID（回调 Wechatpay-Serial 身份）" },
  { key: "WECHAT_PAY_NOTIFY_URL",     label: "异步回调地址（必须 HTTPS）" },
] as const;

function checkNotifyUrl(envKey: string): { httpsOk: boolean; isReplit: boolean; full: string } {
  const v = (process.env[envKey] ?? "").trim();
  return {
    httpsOk: v.length > 0 && v.startsWith("https://"),
    isReplit: v.includes(".replit.dev") || v.includes(".pike.replit.dev"),
    full: v || "(未设置)",
  };
}

export function getWechatStatus(): PaymentConfigStatus {
  const fields = WECHAT_FIELDS.map(({ key, label }) => ({
    key,
    label,
    // APPID 字段特殊处理：两个来源任一存在即视为已配置
    configured: key === "WECHAT_PAY_APP_ID" ? appIdConfigured() : envHas(key),
  }));
  const configured = fields.every(f => f.configured);
  const missing = fields.filter(f => !f.configured);
  const nc = checkNotifyUrl("WECHAT_PAY_NOTIFY_URL");

  return {
    channel: "wechat",
    label: "微信支付",
    configured,
    enabled: isWechatPayEnabled(), // V8.3-I: 暴露渠道开关给前端（密钥齐 ≠ 已开启）
    fields,
    notifyUrl: "/api/payments/wechat/notify",
    notifyUrlFull: nc.full,
    notifyUrlHttpsOk: nc.httpsOk,
    notifyUrlIsReplit: nc.isReplit,
    note: configured
      ? "可接入 Native 扫码支付（电脑端二维码付款）"
      : `尚缺 ${missing.length} 项：${missing.map(f => f.label).join("、")}`,
    missingCount: missing.length,
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// APIv3 签名工具（商户私钥 RSA-SHA256；零外部 SDK 依赖）
// ──────────────────────────────────────────────────────────────────────────────

/** 将无 PEM 头的原始 base64 包裹成 PEM 格式，已有 PEM 头则直接返回 */
function wrapPem(raw: string, type: "PRIVATE KEY" | "PUBLIC KEY"): string {
  const clean = raw.replace(/\s+/g, "");
  if (raw.includes("-----BEGIN")) return raw;
  const body = clean.match(/.{1,64}/g)?.join("\n") ?? clean;
  return `-----BEGIN ${type}-----\n${body}\n-----END ${type}-----`;
}

/** 用商户私钥做 RSA-SHA256 签名，返回 base64 */
function signWithMerchantKey(message: string): string {
  const privateKeyRaw = (process.env.WECHAT_PAY_PRIVATE_KEY ?? "").trim();
  const pem = wrapPem(privateKeyRaw, "PRIVATE KEY");
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(message, "utf8");
  return signer.sign(pem, "base64");
}

/**
 * 构造 APIv3 Authorization 头。
 * 签名串：method\n urlPath\n timestamp\n nonceStr\n body\n
 */
function buildAuthorizationHeader(method: string, urlPath: string, body: string): string {
  const mchid  = (process.env.WECHAT_PAY_MCH_ID ?? "").trim();
  const serial = (process.env.WECHAT_PAY_CERT_SERIAL_NO ?? "").trim();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonceStr  = crypto.randomBytes(16).toString("hex").toUpperCase();
  const message = `${method}\n${urlPath}\n${timestamp}\n${nonceStr}\n${body}\n`;
  const signature = signWithMerchantKey(message);
  return `WECHATPAY2-SHA256-RSA2048 mchid="${mchid}",nonce_str="${nonceStr}",signature="${signature}",timestamp="${timestamp}",serial_no="${serial}"`;
}

// ──────────────────────────────────────────────────────────────────────────────
// 回调验签 + 解密
// ──────────────────────────────────────────────────────────────────────────────

/**
 * 验证微信回调签名。
 * 签名串：timestamp\n nonce\n body\n，用微信支付公钥 RSA-SHA256 验证。
 * 注意：body 必须是原始请求体字符串（验签依赖原始字节）。
 */
export function verifyWechatNotifySignature(opts: {
  timestamp: string;
  nonce: string;
  body: string;
  signature: string;
}): boolean {
  const publicKeyRaw = (process.env.WECHAT_PAY_PUBLIC_KEY ?? "").trim();
  if (!publicKeyRaw || !opts.signature) return false;
  try {
    const pem = wrapPem(publicKeyRaw, "PUBLIC KEY");
    const message = `${opts.timestamp}\n${opts.nonce}\n${opts.body}\n`;
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(message, "utf8");
    return verifier.verify(pem, opts.signature, "base64");
  } catch {
    return false;
  }
}

/**
 * AES-256-GCM 解密回调 resource。
 * key = APIv3 密钥（32 字节），ciphertext 末 16 字节为 authTag。
 */
export function decryptWechatResource(resource: {
  algorithm?: string;
  ciphertext: string;
  associated_data?: string;
  nonce: string;
}): Record<string, unknown> | null {
  const apiV3Key = (process.env.WECHAT_PAY_API_V3_KEY ?? "").trim();
  if (!apiV3Key || apiV3Key.length !== 32) return null;
  try {
    const cipherBuf = Buffer.from(resource.ciphertext, "base64");
    const authTag = cipherBuf.subarray(cipherBuf.length - 16);
    const data    = cipherBuf.subarray(0, cipherBuf.length - 16);
    const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(apiV3Key, "utf8"), Buffer.from(resource.nonce, "utf8"));
    decipher.setAuthTag(authTag);
    if (resource.associated_data) decipher.setAAD(Buffer.from(resource.associated_data, "utf8"));
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// V8.3-I.1: 回调身份最小加固（纯函数，便于定向验证；不触碰订单/DB/金额入账）
// ──────────────────────────────────────────────────────────────────────────────

export type WechatSerialCheckReason =
  | "missing_serial"          // 回调缺少 Wechatpay-Serial 头
  | "missing_public_key_id"   // 本地未配置 WECHAT_PAY_PUBLIC_KEY_ID
  | "serial_mismatch";        // Serial 与本地公钥 ID 不一致

/**
 * 公钥模式：校验回调头 Wechatpay-Serial === 本地微信支付公钥 ID。
 * 仅在通过后才允许使用 WECHAT_PAY_PUBLIC_KEY 验签。reason 供脱敏日志使用。
 */
export function checkWechatpaySerial(
  serialHeader: string,
  publicKeyId: string,
): { ok: true } | { ok: false; reason: WechatSerialCheckReason } {
  const serial = (serialHeader ?? "").trim();
  if (!serial) return { ok: false, reason: "missing_serial" };
  if (!publicKeyId) return { ok: false, reason: "missing_public_key_id" };
  if (serial !== publicKeyId) return { ok: false, reason: "serial_mismatch" };
  return { ok: true };
}

export type WechatIdentityReason =
  | "missing_appid" | "appid_mismatch"
  | "missing_mchid" | "mchid_mismatch"
  | "missing_out_trade_no"
  | "missing_amount" | "invalid_amount";

/**
 * 严格校验解密后回调的商户身份（appid / mchid / out_trade_no / amount.total）。
 * 任一缺失或不一致即 ok:false，调用方据此拒绝且【绝不调用 markWechatOrderPaid】。
 * 注意：此处只校验「金额为合法正整数（分）」；与数据库订单金额的相等校验仍由
 * markWechatOrderPaid 负责，职责不重叠。
 */
export function checkWechatNotifyIdentity(
  decrypted: Record<string, unknown>,
  expect: { appId: string; mchId: string },
):
  | { ok: true; outTradeNo: string; amountTotalCents: number }
  | { ok: false; reason: WechatIdentityReason } {
  const appid = String(decrypted["appid"] ?? "").trim();
  if (!appid) return { ok: false, reason: "missing_appid" };
  if (!expect.appId || appid !== expect.appId) return { ok: false, reason: "appid_mismatch" };

  const mchid = String(decrypted["mchid"] ?? "").trim();
  if (!mchid) return { ok: false, reason: "missing_mchid" };
  if (!expect.mchId || mchid !== expect.mchId) return { ok: false, reason: "mchid_mismatch" };

  const outTradeNo = String(decrypted["out_trade_no"] ?? "").trim();
  if (!outTradeNo) return { ok: false, reason: "missing_out_trade_no" };

  const amount = (decrypted["amount"] ?? {}) as Record<string, unknown>;
  const total = amount["total"];
  if (total === undefined || total === null) return { ok: false, reason: "missing_amount" };
  if (typeof total !== "number" || !Number.isInteger(total) || total <= 0) {
    return { ok: false, reason: "invalid_amount" };
  }

  return { ok: true, outTradeNo, amountTotalCents: total };
}

// ──────────────────────────────────────────────────────────────────────────────
// 微信 Native 下单
// ──────────────────────────────────────────────────────────────────────────────

export async function createWechatPayment(req: CreatePaymentRequest): Promise<CreatePaymentResult> {
  const fail = (code: CreatePaymentResult["code"], message: string): CreatePaymentResult => ({
    ok: false, code, message, qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null,
  });

  // V8.3-I: 微信支付通道独立开关（= isPaymentEnabled() && WECHAT_PAY_ENABLED=true）。
  // 关闭或环境变量未设置时安全失败，绝不进入真实下单。
  if (!isWechatPayEnabled()) return fail("WECHAT_PAY_DISABLED", "微信支付通道尚未启用");
  if (!getWechatStatus().configured) return fail("WECHAT_PAY_CONFIG_INCOMPLETE", "微信支付配置不完整，请联系平台管理员");
  if (getPaymentMode() === "sandbox") return fail("PAYMENT_MODE_SANDBOX", "微信支付沙箱模式：本阶段仅记录尝试，不生成真实二维码");

  const appid     = getWechatAppId();
  const mchid     = (process.env.WECHAT_PAY_MCH_ID ?? "").trim();
  const notifyUrl = (process.env.WECHAT_PAY_NOTIFY_URL ?? "").trim();
  const outTradeNo = `PO${req.orderId}-${Date.now()}`;

  const payload = {
    appid,
    mchid,
    description: req.title.slice(0, 127),
    out_trade_no: outTradeNo,
    notify_url: notifyUrl,
    amount: { total: req.amountCents, currency: "CNY" },
    // V8.3-C: 本轮明确不开启分账，避免资金冻结在不可用余额
    settle_info: { profit_sharing: false },
  };

  const urlPath = "/v3/pay/transactions/native";
  const body = JSON.stringify(payload);

  try {
    const authorization = buildAuthorizationHeader("POST", urlPath, body);
    const resp = await fetch(`${WECHAT_API_BASE}${urlPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": authorization,
        "User-Agent": "ouleimao-server/1.0",
      },
      body,
    });
    const text = await resp.text();
    if (!resp.ok) {
      return fail("WECHAT_API_ERROR", `微信下单失败（HTTP ${resp.status}）`);
    }
    const data = JSON.parse(text) as { code_url?: string };
    if (!data.code_url) {
      return fail("WECHAT_API_ERROR", "微信下单返回无 code_url");
    }
    return {
      ok: true, code: "OK",
      message: "二维码已生成，请使用微信扫码付款",
      qrCodeUrl: data.code_url,
      payUrl: null,
      thirdPartyOrderNo: outTradeNo,
    };
  } catch (e: unknown) {
    return fail("WECHAT_API_ERROR", String((e as Error)?.message ?? e));
  }
}

export async function handleWechatNotify(): Promise<PaymentNotifyResult> {
  // V8.3-C: 真实 notify 处理在路由层（payment-misc.ts），此函数为兜底占位
  return { ok: false, code: "PRODUCTION_NOT_IMPLEMENTED", message: "notify 应通过路由层处理" };
}

// ──────────────────────────────────────────────────────────────────────────────
// 微信主动查单（按商户订单号）GET /v3/pay/transactions/out-trade-no/{otn}?mchid=
// ──────────────────────────────────────────────────────────────────────────────

export interface WechatQueryResult {
  ok: boolean;
  tradeState?: string;        // SUCCESS | NOTPAY | CLOSED | REVOKED | USERPAYING | PAYERROR
  transactionId?: string;
  outTradeNo?: string;
  amountTotalCents?: number;
  successTime?: string | null;
  raw?: Record<string, unknown>;
  error?: string;
}

export async function wechatTradeQuery(outTradeNo: string): Promise<WechatQueryResult> {
  if (!getWechatStatus().configured) return { ok: false, error: "微信支付配置不完整" };
  const mchid = (process.env.WECHAT_PAY_MCH_ID ?? "").trim();
  const urlPath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}?mchid=${encodeURIComponent(mchid)}`;
  try {
    const authorization = buildAuthorizationHeader("GET", urlPath, "");
    const resp = await fetch(`${WECHAT_API_BASE}${urlPath}`, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Authorization": authorization,
        "User-Agent": "ouleimao-server/1.0",
      },
    });
    const text = await resp.text();
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` };
    const data = JSON.parse(text) as Record<string, unknown>;
    const amount = (data["amount"] ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      tradeState: String(data["trade_state"] ?? ""),
      transactionId: String(data["transaction_id"] ?? ""),
      outTradeNo: String(data["out_trade_no"] ?? ""),
      amountTotalCents: typeof amount["total"] === "number" ? (amount["total"] as number) : undefined,
      successTime: data["success_time"] ? String(data["success_time"]) : null,
      raw: data,
    };
  } catch (e: unknown) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}
