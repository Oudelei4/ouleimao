// V8.4-A: 微信平台收付通（电商收付通）独立适配层
// 所有函数在 WECHAT_ECOMMERCE_ENABLED=false 时安全失败，不调真实微信接口。
// 使用平台商户凭据（WECHAT_ECOMMERCE_SP_*），绝不复用直连商户变量。
// 敏感请求体不记入日志。

import { isWechatEcommerceEnabled, getWechatEcommerceConfigStatus } from "./config";
import type {
  SubMerchantSubjectType,
  WechatEcommerceResult,
} from "./types";

// ─── 错误类 ───────────────────────────────────────────────────────────────────

export class EcommerceDisabledError extends Error {
  readonly code = "ECOMMERCE_DISABLED" as const;
  constructor(fn: string) {
    super(`[wechat-ecommerce] ${fn}: WECHAT_ECOMMERCE_ENABLED is false`);
  }
}

export class EcommerceConfigError extends Error {
  readonly code = "ECOMMERCE_CONFIG_INCOMPLETE" as const;
  constructor(fn: string, missing: string[]) {
    super(`[wechat-ecommerce] ${fn}: missing config keys: ${missing.join(", ")}`);
  }
}

export class EcommerceApiError extends Error {
  readonly code = "WECHAT_ECOMMERCE_API_ERROR" as const;
  constructor(fn: string, detail?: string) {
    super(`[wechat-ecommerce] ${fn}: ${detail ?? "API error"}`);
  }
}

function assertEnabled(fn: string): void {
  if (!isWechatEcommerceEnabled()) throw new EcommerceDisabledError(fn);
  const { configured, missingKeys } = getWechatEcommerceConfigStatus();
  if (!configured) throw new EcommerceConfigError(fn, missingKeys);
}

// ─── 类型定义 ─────────────────────────────────────────────────────────────────

export interface ApplymentInput {
  outRequestNo: string;          // 平台幂等单号（不得变更）
  subjectType: SubMerchantSubjectType;
  businessName?: string;
  // 敏感字段须先由调用方加密，此处传输密文，绝不传明文
  legalNameEnc?: string;
  legalIdNoEnc?: string;
  contactNameEnc?: string;
  contactMobileEnc?: string;
  settlementAccountEnc?: string;
  settlementBankName?: string;
  settlementAccountName?: string;
  requestId?: string;            // 用于 Request-ID 日志追踪
}

export interface ApplymentOutput {
  applymentId: string;           // 微信申请单号
}

export interface ApplymentQueryOutput {
  applymentId: string;
  applymentState: string;
  applymentStateDescription?: string;
  signState: string;
  signUrl?: string;
  signUrlExpireAt?: string;
  accountValidationState?: string;
  accountValidationDeadline?: string;
  subMchid?: string;
  settlementAccountStatus?: string;
  rejectReason?: string;
}

export interface CombinePaymentInput {
  combineOutTradeNo: string;     // 合单商户订单号（平台维护唯一性）
  subOutTradeNo: string;         // 子单商户订单号
  subMchid: string;              // 二级商户号
  description: string;
  totalAmountCents: number;      // 整数分
  notifyUrl: string;
  requestId?: string;
}

export interface CombinePaymentOutput {
  codeUrl: string;               // Native 二维码 URL（不记录完整内容到普通日志）
}

export interface ProfitSharingInput {
  outOrderNo: string;            // 分账幂等单号
  combineTransactionId: string;  // 合单微信支付订单号
  subMchid: string;
  platformCommissionCents: number; // 平台佣金（整数分）
  finish: boolean;               // true=剩余未分账金额全部解冻给二级商户
  requestId?: string;
}

export interface ProfitSharingOutput {
  orderNo: string;               // 微信分账单号
  state: string;                 // PROCESSING | SUCCESS | CLOSED
  amount: number;
}

export interface RefundInput {
  outRefundNo: string;
  combineOutTradeNo: string;
  subOutTradeNo: string;
  subMchid: string;
  refundAmountCents: number;
  totalAmountCents: number;
  reason?: string;
  requestId?: string;
}

export interface RefundOutput {
  refundId: string;
  outRefundNo: string;
  status: string;
}

export interface ReturnSharingInput {
  outReturnNo: string;           // 分账回退幂等单号
  outOrderNo: string;            // 原分账单号
  returnAmountCents: number;
  subMchid: string;
  requestId?: string;
}

// ─── 平台收付通 API 函数（全部 safe-fail stub） ───────────────────────────────
// 所有函数调用前先过 assertEnabled()。
// 接口就绪后，在此处替换 throw 为真实 APIv3 调用（保留类型，不改调用方）。

export async function createSecondaryMerchantApplyment(
  input: ApplymentInput,
): Promise<ApplymentOutput> {
  assertEnabled("createSecondaryMerchantApplyment");
  void input;
  throw new EcommerceApiError("createSecondaryMerchantApplyment", "stub — 平台收付通权限未开通");
}

export async function querySecondaryMerchantApplyment(
  applymentId: string,
  requestId?: string,
): Promise<ApplymentQueryOutput> {
  assertEnabled("querySecondaryMerchantApplyment");
  void applymentId; void requestId;
  throw new EcommerceApiError("querySecondaryMerchantApplyment", "stub — 平台收付通权限未开通");
}

export async function querySignUrl(
  subMchid: string,
  requestId?: string,
): Promise<{ signUrl: string; expireAt: string }> {
  assertEnabled("querySignUrl");
  void subMchid; void requestId;
  throw new EcommerceApiError("querySignUrl", "stub — 平台收付通权限未开通");
}

export async function querySettlementAccount(
  subMchid: string,
  requestId?: string,
): Promise<{ accountStatus: string; accountType: string }> {
  assertEnabled("querySettlementAccount");
  void subMchid; void requestId;
  throw new EcommerceApiError("querySettlementAccount", "stub — 平台收付通权限未开通");
}

export async function createCombineNativePayment(
  input: CombinePaymentInput,
): Promise<CombinePaymentOutput> {
  assertEnabled("createCombineNativePayment");
  void input;
  throw new EcommerceApiError("createCombineNativePayment", "stub — 平台收付通权限未开通");
}

export async function queryCombinePayment(
  combineOutTradeNo: string,
  requestId?: string,
): Promise<{ tradeState: string; subMchid: string; subTransactionId?: string; amount: number }> {
  assertEnabled("queryCombinePayment");
  void combineOutTradeNo; void requestId;
  throw new EcommerceApiError("queryCombinePayment", "stub — 平台收付通权限未开通");
}

export async function closeCombinePayment(
  combineOutTradeNo: string,
  subMchid: string,
  requestId?: string,
): Promise<void> {
  assertEnabled("closeCombinePayment");
  void combineOutTradeNo; void subMchid; void requestId;
  throw new EcommerceApiError("closeCombinePayment", "stub — 平台收付通权限未开通");
}

export async function refundEcommerceOrder(
  input: RefundInput,
): Promise<RefundOutput> {
  assertEnabled("refundEcommerceOrder");
  void input;
  throw new EcommerceApiError("refundEcommerceOrder", "stub — 平台收付通权限未开通");
}

export async function queryEcommerceRefund(
  outRefundNo: string,
  requestId?: string,
): Promise<{ status: string; refundId: string; amount: number }> {
  assertEnabled("queryEcommerceRefund");
  void outRefundNo; void requestId;
  throw new EcommerceApiError("queryEcommerceRefund", "stub — 平台收付通权限未开通");
}

export async function createProfitSharing(
  input: ProfitSharingInput,
): Promise<ProfitSharingOutput> {
  assertEnabled("createProfitSharing");
  void input;
  throw new EcommerceApiError("createProfitSharing", "stub — 平台收付通权限未开通");
}

export async function queryProfitSharing(
  outOrderNo: string,
  requestId?: string,
): Promise<ProfitSharingOutput> {
  assertEnabled("queryProfitSharing");
  void outOrderNo; void requestId;
  throw new EcommerceApiError("queryProfitSharing", "stub — 平台收付通权限未开通");
}

export async function returnProfitSharing(
  input: ReturnSharingInput,
): Promise<{ state: string; returnAmount: number }> {
  assertEnabled("returnProfitSharing");
  void input;
  throw new EcommerceApiError("returnProfitSharing", "stub — 平台收付通权限未开通");
}

export async function finishProfitSharing(
  outOrderNo: string,
  combineTransactionId: string,
  requestId?: string,
): Promise<void> {
  assertEnabled("finishProfitSharing");
  void outOrderNo; void combineTransactionId; void requestId;
  throw new EcommerceApiError("finishProfitSharing", "stub — 平台收付通权限未开通");
}

export async function downloadSecondaryMerchantFundBill(
  subMchid: string,
  billDate: string, // YYYY-MM-DD
  requestId?: string,
): Promise<{ downloadUrl: string; hashType: string; hashValue: string }> {
  assertEnabled("downloadSecondaryMerchantFundBill");
  void subMchid; void billDate; void requestId;
  throw new EcommerceApiError("downloadSecondaryMerchantFundBill", "stub — 平台收付通权限未开通");
}

// ─── 结果包装辅助（路由层捕获 EcommerceDisabledError 用） ─────────────────────

export function wrapEcommerceResult<T>(
  fn: () => Promise<T>,
): Promise<WechatEcommerceResult & { payload?: T }> {
  return fn()
    .then((data) => ({
      ok: true,
      code: "OK" as const,
      message: "成功",
      data: data as Record<string, unknown>,
    }))
    .catch((err: Error) => {
      if (err instanceof EcommerceDisabledError) {
        return { ok: false, code: "ECOMMERCE_DISABLED" as const, message: "平台收付通暂未开通" };
      }
      if (err instanceof EcommerceConfigError) {
        return { ok: false, code: "ECOMMERCE_CONFIG_INCOMPLETE" as const, message: "平台收付通配置未完整" };
      }
      return { ok: false, code: "WECHAT_ECOMMERCE_API_ERROR" as const, message: err.message };
    });
}
