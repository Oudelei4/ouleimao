// V8.4-A: 微信二级商户状态机 — 纯函数，无副作用，无 DB 依赖
// 所有"是否可接单/收款"的判定必须经过此模块，不得在业务层各自判断。

import type { WechatSubMerchant, WechatSubMerchantApplymentState } from "@workspace/db";

// ─── 状态转换规则 ─────────────────────────────────────────────────────────────

const VALID_TRANSITIONS: Record<WechatSubMerchantApplymentState, WechatSubMerchantApplymentState[]> = {
  draft:                      ["pending_submission"],
  pending_submission:         ["checking", "draft"],        // 草稿回退 or 提交成功→核实
  checking:                   ["auditing", "rejected"],
  auditing:                   ["pending_sign", "rejected"],
  pending_sign:               ["signed"],
  signed:                     ["pending_account_validation", "approved"],
  pending_account_validation: ["approved", "rejected"],
  approved:                   ["frozen", "cancelled"],
  rejected:                   ["draft"],                    // 驳回后允许修改重提
  frozen:                     ["approved", "cancelled"],
  cancelled:                  [],
};

export function canTransitionTo(
  from: WechatSubMerchantApplymentState,
  to: WechatSubMerchantApplymentState,
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// ─── 完全可接单/收款判定（四个条件必须同时满足） ─────────────────────────────

export function isSubMerchantFullyApproved(m: WechatSubMerchant): boolean {
  return (
    m.applymentState === "approved" &&
    m.signState === "signed" &&
    typeof m.subMchid === "string" && m.subMchid.length > 0 &&
    m.settlementAccountStatus === "normal"
  );
}

export function canProviderAcceptOrder(m: WechatSubMerchant | null | undefined): boolean {
  if (!m) return false;
  return isSubMerchantFullyApproved(m);
}

// ─── 状态标签（用于前端展示和错误提示） ─────────────────────────────────────

export function getApplymentStateLabel(state: WechatSubMerchantApplymentState): string {
  const LABELS: Record<WechatSubMerchantApplymentState, string> = {
    draft:                      "草稿（待填写）",
    pending_submission:         "待提交审核",
    checking:                   "微信资料核实中",
    auditing:                   "微信人工审核中",
    pending_sign:               "审核通过，待法人签约",
    signed:                     "已签约，待账户验证",
    pending_account_validation: "待账户验证",
    approved:                   "审核通过 ✓",
    rejected:                   "已驳回，请修改后重新提交",
    frozen:                     "账户已冻结，请联系平台",
    cancelled:                  "已注销",
  };
  return LABELS[state] ?? state;
}

// ─── 待完成的下一步提示 ────────────────────────────────────────────────────────

export function getNextStep(m: WechatSubMerchant): string {
  switch (m.applymentState) {
    case "draft":
    case "pending_submission":
      return "请完善资料并提交进件申请";
    case "checking":
      return "微信正在核实资料，请耐心等待（通常 1-3 个工作日）";
    case "auditing":
      return "微信人工审核中，通常 1-5 个工作日";
    case "pending_sign":
      return "请法人扫码完成签约";
    case "signed":
    case "pending_account_validation":
      return "请完成结算账户验证（微信会向银行卡打入少量金额用于验证）";
    case "approved":
      if (!isSubMerchantFullyApproved(m)) return "结算账户状态异常，请联系平台";
      return "已完成二级商户认证，可正常接单收款";
    case "rejected":
      return `申请被驳回：${m.wechatReviewReason ?? "请查看详情后修改重新提交"}`;
    case "frozen":
      return "账户已冻结，请联系平台客服处理";
    case "cancelled":
      return "账户已注销，如需恢复请联系平台";
    default:
      return "请联系平台客服";
  }
}

// ─── 分账安全校验（在发起分账前必须调用） ────────────────────────────────────

export interface ProfitSharingGuardInput {
  escrowStatus: string;
  disputeStatus?: string;
  refundStatus: string;
  profitSharingState: string;
}

export type ProfitSharingGuardResult =
  | { allowed: true }
  | { allowed: false; reason: string };

export function canInitiateProfitSharing(
  order: ProfitSharingGuardInput,
): ProfitSharingGuardResult {
  if (order.escrowStatus !== "released") {
    return { allowed: false, reason: "订单尚未确认完成，不可发起分账" };
  }
  if (order.disputeStatus && order.disputeStatus !== "none" && order.disputeStatus !== "closed") {
    return { allowed: false, reason: "订单存在纠纷，禁止分账" };
  }
  if (order.refundStatus !== "none") {
    return { allowed: false, reason: "订单存在退款记录，禁止分账" };
  }
  if (order.profitSharingState === "success") {
    return { allowed: false, reason: "已成功分账，不可重复发起" };
  }
  if (order.profitSharingState === "processing") {
    return { allowed: false, reason: "分账处理中，请勿重复操作" };
  }
  return { allowed: true };
}
