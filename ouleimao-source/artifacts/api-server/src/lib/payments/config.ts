// V7.5-B1: 全局支付模式与通用工具
// 永远不返回密钥本身，只返回 boolean。
import type { PaymentMode } from "./types";

export function envHas(k: string): boolean {
  const v = process.env[k];
  return typeof v === "string" && v.trim().length > 0;
}

export function getPaymentMode(): PaymentMode {
  const raw = (process.env.PAYMENT_MODE ?? "disabled").trim().toLowerCase();
  if (raw === "sandbox" || raw === "production") return raw;
  return "disabled";
}

export function isPaymentEnabled(): boolean {
  // 双闸门：必须显式 PAYMENT_ENABLED=true 且 PAYMENT_MODE !== disabled
  if (getPaymentMode() === "disabled") return false;
  const v = (process.env.PAYMENT_ENABLED ?? "").trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

// V8.3-I: 单个环境布尔开关判定（未设置 / 非真值 → false，安全失败）
function envFlagTrue(key: string): boolean {
  const v = (process.env[key] ?? "").trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

// V8.3-I: 渠道独立开关。
// 设计：渠道是否可发起真实支付 = 全局闸门 isPaymentEnabled() 且该渠道自身的 *_ENABLED=true。
// - 不使用单一 PAYMENT_ENABLED 同时控制两个渠道：每个渠道都必须各自显式开启。
// - 环境变量未设置时一律返回 false（安全失败，不会默认进入真实支付）。
// - 这两个函数只控制「新建支付单」，绝不影响 notify 异步回调（已有订单回调始终可用）。
export function isAlipayEnabled(): boolean {
  return isPaymentEnabled() && envFlagTrue("ALIPAY_ENABLED");
}

export function isWechatPayEnabled(): boolean {
  return isPaymentEnabled() && envFlagTrue("WECHAT_PAY_ENABLED");
}

// ── V8.4-A: 平台收付通独立配置 ───────────────────────────────────────────────

// 支付架构模式（默认 direct，显式配置 ecommerce 才启用收付通流程）
export function getWechatPaymentArchitecture(): "direct" | "ecommerce" {
  const v = (process.env.WECHAT_PAYMENT_ARCHITECTURE ?? "direct").trim().toLowerCase();
  return v === "ecommerce" ? "ecommerce" : "direct";
}

// 平台收付通主开关（双闸门：PAYMENT_ENABLED && WECHAT_ECOMMERCE_ENABLED）
// 未设置安全失败 false，不会默认进入真实分账/进件流程
export function isWechatEcommerceEnabled(): boolean {
  return isPaymentEnabled() && envFlagTrue("WECHAT_ECOMMERCE_ENABLED");
}

// 服务方准入强制开关：true=全站强制二级商户准入；false=过渡期不影响现有服务方
// 必须由运营明确开启，默认 false
export function isRequireSubMerchant(): boolean {
  return envFlagTrue("REQUIRE_WECHAT_SUB_MERCHANT");
}

// 平台收付通配置完整性（只检查是否存在，不返回值）
export function getWechatEcommerceConfigStatus(): {
  configured: boolean;
  missingKeys: string[];
} {
  const ECOM_FIELDS = [
    "WECHAT_ECOMMERCE_SP_MCH_ID",
    "WECHAT_ECOMMERCE_SP_APP_ID",
    "WECHAT_ECOMMERCE_CERT_SERIAL_NO",
    "WECHAT_ECOMMERCE_PRIVATE_KEY",
    "WECHAT_ECOMMERCE_API_V3_KEY",
    "WECHAT_ECOMMERCE_PUBLIC_KEY",
    "WECHAT_ECOMMERCE_PUBLIC_KEY_ID",
    "WECHAT_ECOMMERCE_NOTIFY_URL",
  ];
  const missingKeys = ECOM_FIELDS.filter((k) => !envHas(k));
  return { configured: missingKeys.length === 0, missingKeys };
}
