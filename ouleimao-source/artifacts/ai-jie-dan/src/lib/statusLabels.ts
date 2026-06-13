/**
 * 统一状态中文映射库
 * 覆盖：paymentStatus / escrowStatus / settlementStatus / refundStatus
 * 规则：用户前台不得直接显示英文状态原始值
 */

export type StatusBadge = { label: string; cls: string };

// ─── 支付状态（paymentStatus） ───────────────────────────────────────
export const PAY_LABELS: Record<string, StatusBadge> = {
  unpaid:    { label: "待付款",     cls: "badge-warning" },
  pending:   { label: "支付处理中", cls: "badge-info"    },
  paid:      { label: "已付款",     cls: "badge-success" },
  failed:    { label: "支付失败",   cls: "badge-danger"  },
  cancelled: { label: "已取消",     cls: "badge-default" },
  refunded:  { label: "已退款",     cls: "badge-default" },
};

// ─── 履约/服务状态（escrowStatus） ──────────────────────────────────
export const ESCROW_LABELS: Record<string, StatusBadge> = {
  not_started: { label: "待开始",       cls: "badge-default"  },
  holding:     { label: "等待制作",     cls: "badge-info"     },
  working:     { label: "制作中",       cls: "badge-info"     },
  delivered:   { label: "已交付，待确认", cls: "badge-warning" },
  disputed:    { label: "争议处理中",   cls: "badge-danger"   },
  released:    { label: "已完成",       cls: "badge-success"  },
  refunded:    { label: "已退款",       cls: "badge-default"  },
  cancelled:   { label: "已取消",       cls: "badge-default"  },
};

// ─── 结算状态（settlementStatus on payment_orders / status on settlements） ─
export const SETTLE_LABELS: Record<string, StatusBadge> = {
  not_started: { label: "暂未生成结算",   cls: "badge-default"  },
  none:        { label: "暂未生成结算",   cls: "badge-default"  },
  not_ready:   { label: "暂不可结算",     cls: "badge-default"  },
  pending:     { label: "待结算",         cls: "badge-info"     },
  ready:       { label: "可结算",         cls: "badge-info"     },
  processing:  { label: "结算处理中",     cls: "badge-warning"  },
  paid:        { label: "已结算",         cls: "badge-success"  },
  settled:     { label: "已结算",         cls: "badge-success"  },
  held:        { label: "暂缓结算",       cls: "badge-warning"  },
  failed:      { label: "结算失败",       cls: "badge-danger"   },
  cancelled:   { label: "已取消",         cls: "badge-default"  },
};

// ─── 退款状态（refundStatus） ────────────────────────────────────────
export const REFUND_LABELS: Record<string, StatusBadge> = {
  none:      { label: "",         cls: ""              },
  requested: { label: "退款申请中", cls: "badge-warning" },
  approved:  { label: "退款已批准", cls: "badge-success" },
  rejected:  { label: "退款被驳回", cls: "badge-danger"  },
  refunded:  { label: "已退款",    cls: "badge-default" },
};

// ─── 工具函数 ─────────────────────────────────────────────────────────

/** 获取支付状态 badge，fallback 到 "—" */
export function payBadge(status: string | undefined | null): StatusBadge {
  if (!status) return { label: "—", cls: "badge-default" };
  return PAY_LABELS[status] ?? { label: "—", cls: "badge-default" };
}

/** 获取服务状态 badge，fallback 到 "—" */
export function escrowBadge(status: string | undefined | null): StatusBadge {
  if (!status) return { label: "—", cls: "badge-default" };
  return ESCROW_LABELS[status] ?? { label: "—", cls: "badge-default" };
}

/** 获取结算状态 badge，fallback 到 "暂未生成结算" */
export function settleBadge(status: string | undefined | null): StatusBadge {
  if (!status) return SETTLE_LABELS["not_started"];
  return SETTLE_LABELS[status] ?? { label: "暂未生成结算", cls: "badge-default" };
}

/** 获取退款状态 badge，fallback 到空 */
export function refundBadge(status: string | undefined | null): StatusBadge {
  if (!status || status === "none") return { label: "", cls: "" };
  return REFUND_LABELS[status] ?? { label: "", cls: "" };
}
