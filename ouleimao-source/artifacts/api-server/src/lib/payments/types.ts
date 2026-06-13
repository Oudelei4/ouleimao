// V7.5-B1: 支付通道抽象层 — 类型定义
// V7.7-B: 新增 ALIPAY_SDK_ERROR；payUrl / thirdPartyOrderNo 支持真实值

export type PaymentChannel = "wechat" | "alipay" | "mock" | "none";

export type PaymentMode = "disabled" | "sandbox" | "production";

export interface PaymentConfigStatus {
  channel: PaymentChannel;
  label: string;
  configured: boolean;
  enabled?: boolean; // V8.3-I: 该渠道是否被独立开关开启（与 configured 区分：密钥齐 ≠ 已开启）
  fields: { key: string; label?: string; configured: boolean }[];
  notifyUrl: string;
  notifyUrlFull?: string;
  notifyUrlHttpsOk?: boolean;
  notifyUrlIsReplit?: boolean;
  note?: string;
  missingCount?: number;
}

export interface ChannelGlobalStatus {
  paymentEnabled: boolean;
  paymentMode: PaymentMode;
  channels: PaymentConfigStatus[];
  anyReady: boolean;
  notice: string;
}

export interface CreatePaymentRequest {
  orderId: number;
  channel: PaymentChannel;
  amountCents: number;
  buyerId: number;
  providerId: number;
  title: string;
}

export type CreatePaymentResultCode =
  | "OK"                          // 成功创建第三方订单
  | "PAYMENT_DISABLED"            // PAYMENT_ENABLED=false
  | "ALIPAY_DISABLED"             // V8.3-I: 支付宝通道暂时维护（独立开关关闭）
  | "WECHAT_PAY_DISABLED"         // V8.3-I: 微信支付通道尚未启用（独立开关关闭）
  | "PAYMENT_CONFIG_INCOMPLETE"   // 通道密钥未配齐
  | "WECHAT_PAY_CONFIG_INCOMPLETE" // 微信支付密钥未配齐（V8.3-C）
  | "PAYMENT_MODE_SANDBOX"        // 沙箱阶段不出链接
  | "PAYMENT_NOT_IMPLEMENTED"     // production 模式但本轮未实现
  | "ALIPAY_SDK_ERROR"            // RSA 签名 / URL 构造失败
  | "WECHAT_API_ERROR"            // 微信 APIv3 下单调用失败（V8.3-C）
  | "INVALID_CHANNEL"
  | "INVALID_AMOUNT";

export interface CreatePaymentResult {
  ok: boolean;
  code: CreatePaymentResultCode;
  message: string;
  qrCodeUrl: string | null;
  payUrl: string | null;
  thirdPartyOrderNo: string | null;
}

export type PaymentNotifyResultCode =
  | "OK"
  | "CHANNEL_DISABLED"
  | "CHANNEL_CONFIG_INCOMPLETE"
  | "SANDBOX_LOGGED_NOT_APPLIED"
  | "PRODUCTION_NOT_IMPLEMENTED"
  | "VERIFY_FAILED"
  | "ORDER_NOT_FOUND"
  | "ALREADY_PAID"
  | "AMOUNT_MISMATCH";

export interface PaymentNotifyResult {
  ok: boolean;
  code: PaymentNotifyResultCode;
  message: string;
}

// ── V8.4-A: 平台收付通扩展类型 ──────────────────────────────────────────────

export type PaymentPlatformMode = "direct" | "ecommerce";

export type SubMerchantApplymentState =
  | "draft" | "pending_submission" | "checking" | "auditing"
  | "pending_sign" | "signed" | "pending_account_validation"
  | "approved" | "rejected" | "frozen" | "cancelled";

export type SubMerchantSignState = "unsigned" | "signed";

export type SubMerchantSubjectType =
  | "small_micro" | "personal" | "individual_biz" | "enterprise" | "other";

export type ProfitSharingState =
  | "not_started" | "pending" | "processing" | "success" | "failed";

export type WechatEcommerceResultCode =
  | "OK"
  | "ECOMMERCE_DISABLED"           // WECHAT_ECOMMERCE_ENABLED=false
  | "ECOMMERCE_CONFIG_INCOMPLETE"  // 平台收付通密钥未配齐
  | "SUB_MERCHANT_NOT_APPROVED"    // 服务方二级商户未完成进件
  | "SUB_MERCHANT_NOT_FOUND"       // 无进件记录
  | "WECHAT_ECOMMERCE_API_ERROR"   // 微信电商接口调用失败
  | "PROFIT_SHARING_CONFLICT"      // 纠纷/退款中，禁止分账
  | "PROFIT_SHARING_ALREADY_DONE"  // 已成功分账，不可重复发起
  | "INVALID_AMOUNT";

export interface WechatEcommerceResult {
  ok: boolean;
  code: WechatEcommerceResultCode;
  message: string;
  data?: Record<string, unknown>;
}
