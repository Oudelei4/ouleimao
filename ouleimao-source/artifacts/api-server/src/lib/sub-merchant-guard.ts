// V8.4-A: 服务方二级商户准入强制检查
// 使用方式：在需要检查的路由处理函数中调用 checkSubMerchantForProvider(providerId)
// REQUIRE_WECHAT_SUB_MERCHANT=false 时直接放行（过渡期不影响现有服务方）

import { db, wechatSubMerchantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isRequireSubMerchant } from "./payments/config";
import { canProviderAcceptOrder } from "./payments/sub-merchant-state";

export type SubMerchantGuardReason =
  | "guard_disabled"    // REQUIRE_WECHAT_SUB_MERCHANT=false，过渡期放行
  | "no_record"         // 服务方无进件记录
  | "not_approved"      // 记录存在但未完全通过
  | "approved";         // 完全通过，可接单

export interface SubMerchantGuardResult {
  allowed: boolean;
  reason: SubMerchantGuardReason;
  merchant?: typeof wechatSubMerchantsTable.$inferSelect;
  /** 前端跳转提示（allowed=false 时填充） */
  redirectHint?: string;
}

/**
 * 检查服务方是否完成二级商户进件，可作为收款方。
 *
 * 强制拦截入口（调用此函数）:
 *  - 提交方案 / 提交报价
 *  - 接单
 *  - 发布服务包
 *  - 开始制作
 *  - 成为订单收款方（create-payment provider side）
 *
 * 注意：买家发布需求、浏览、私聊不需要调用此函数。
 */
export async function checkSubMerchantForProvider(
  providerId: number,
): Promise<SubMerchantGuardResult> {
  // 过渡期：强制开关关闭时直接放行，不影响现有服务方
  if (!isRequireSubMerchant()) {
    return { allowed: true, reason: "guard_disabled" };
  }

  const [merchant] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, providerId))
    .limit(1);

  if (!merchant) {
    return {
      allowed: false,
      reason: "no_record",
      redirectHint: "/my/sub-merchant",
    };
  }

  if (!canProviderAcceptOrder(merchant)) {
    return {
      allowed: false,
      reason: "not_approved",
      merchant,
      redirectHint: "/my/sub-merchant",
    };
  }

  return { allowed: true, reason: "approved", merchant };
}

/** 将 guard 结果转换为统一的 HTTP 403 响应体（供路由层使用） */
export function buildGuardDeniedResponse(result: SubMerchantGuardResult): {
  ok: false;
  code: "SUB_MERCHANT_NOT_APPROVED" | "SUB_MERCHANT_NOT_FOUND";
  message: string;
  redirectTo: string;
} {
  return {
    ok: false,
    code: result.reason === "no_record" ? "SUB_MERCHANT_NOT_FOUND" : "SUB_MERCHANT_NOT_APPROVED",
    message:
      result.reason === "no_record"
        ? "请先完成微信二级商户进件，才可接单收款"
        : "微信二级商户进件尚未完成，请查看进度后重试",
    redirectTo: result.redirectHint ?? "/my/sub-merchant",
  };
}
