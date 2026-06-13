/**
 * 订单下一步行动提示工具
 * 根据买家/服务方角色 + 订单状态，返回统一的提示信息
 * 不改变任何状态机，仅用于 UI 展示
 */

export type OrderRole = "buyer" | "provider" | "unknown";

export type NextActionTone = "info" | "warning" | "danger" | "success";

export type NextAction = {
  title: string;
  description: string;
  tone: NextActionTone;
  primaryActionLabel?: string;
  primaryActionHref?: string;
  secondaryActionLabel?: string;
  secondaryActionHref?: string;
};

export type NextActionInput = {
  role: OrderRole;
  paymentStatus: string;
  escrowStatus: string;
  settlementStatus?: string;
  refundStatus?: string;
  orderId: number | string;
  conversationId?: number | string | null;
  deliveryDeadlineAt?: string | null;
  confirmDeadlineAt?: string | null;
};

export function getOrderNextAction(input: NextActionInput): NextAction | null {
  const {
    role,
    paymentStatus,
    escrowStatus,
    refundStatus,
    orderId,
    conversationId,
    deliveryDeadlineAt,
    confirmDeadlineAt,
  } = input;

  const orderHref = `/orders/${orderId}`;
  const payHref = `/orders/${orderId}/pay`;
  const msgHref = conversationId ? `/messages/${conversationId}` : undefined;

  // ─── 已取消 / 已退款 ─────────────────────────────────────────────
  if (paymentStatus === "cancelled") {
    return {
      title: "订单已取消",
      description: "如需继续合作，可在私聊中重新协商。",
      tone: "info",
      secondaryActionLabel: msgHref ? "联系对方" : undefined,
      secondaryActionHref: msgHref,
    };
  }
  if (paymentStatus === "refunded" || escrowStatus === "refunded") {
    return {
      title: "订单已退款",
      description: "退款已处理完成，资金将原路返还。",
      tone: "info",
    };
  }

  // ─── 退款/争议处理中 ─────────────────────────────────────────────
  if (escrowStatus === "disputed" || refundStatus === "requested" || refundStatus === "approved") {
    if (role === "buyer") {
      return {
        title: "退款 / 订单问题处理中",
        description: "平台将根据双方说明和证据处理，请保持沟通并等待结果。处理期间订单暂停推进。",
        tone: "danger",
        primaryActionLabel: "查看订单",
        primaryActionHref: orderHref,
        secondaryActionLabel: msgHref ? "联系服务方" : undefined,
        secondaryActionHref: msgHref,
      };
    }
    return {
      title: "退款 / 订单问题处理中",
      description: "请及时补充说明或证据，等待平台处理。处理期间订单暂停推进。",
      tone: "danger",
      primaryActionLabel: "查看订单",
      primaryActionHref: orderHref,
    };
  }

  // ─── 待付款 ──────────────────────────────────────────────────────
  if (paymentStatus === "unpaid") {
    if (role === "buyer") {
      return {
        title: "请在 24 小时内完成付款",
        description: "超时未付款，订单将自动取消。请点击「立即支付」跳转支付宝完成付款，请勿在站外打款。",
        tone: "warning",
        primaryActionLabel: "立即支付",
        primaryActionHref: payHref,
      };
    }
    return {
      title: "买家已选择你，请等待付款",
      description: "买家需在 24 小时内付款，超时订单将自动取消。",
      tone: "info",
    };
  }

  // ─── 支付处理中 ──────────────────────────────────────────────────
  if (paymentStatus === "pending") {
    if (role === "buyer") {
      return {
        title: "支付正在处理中，请稍候",
        description: "若已在支付宝完成付款，系统将自动确认（通常几秒内）。若尚未支付，可点击「继续支付」。",
        tone: "info",
        primaryActionLabel: "查看支付结果",
        primaryActionHref: `/orders/pay-result?order_id=${orderId}`,
      };
    }
    return {
      title: "买家支付正在处理中",
      description: "系统将自动确认付款状态，无需操作。",
      tone: "info",
    };
  }

  // ─── 支付失败 ────────────────────────────────────────────────────
  if (paymentStatus === "failed") {
    if (role === "buyer") {
      return {
        title: "支付失败，请重新尝试",
        description: "可重新发起支付，或联系服务方协商。",
        tone: "danger",
        primaryActionLabel: "重新支付",
        primaryActionHref: payHref,
      };
    }
    return {
      title: "买家支付失败",
      description: "请等待买家重新支付，或在私聊中联系买家。",
      tone: "warning",
      secondaryActionLabel: msgHref ? "联系买家" : undefined,
      secondaryActionHref: msgHref,
    };
  }

  // ─── 已付款阶段 ──────────────────────────────────────────────────
  if (paymentStatus === "paid") {

    // 已完成
    if (escrowStatus === "released") {
      if (role === "buyer") {
        return {
          title: "订单已完成",
          description: "服务方收益已进入结算流程。感谢你的合作！",
          tone: "success",
        };
      }
      return {
        title: "订单已完成，等待结算",
        description: "可在「我的结算」查看结算进度。",
        tone: "success",
        primaryActionLabel: "查看我的结算",
        primaryActionHref: "/my/settlements",
      };
    }

    // 待开始制作
    if (escrowStatus === "not_started") {
      if (role === "buyer") {
        const elapsedH = deliveryDeadlineAt ? 0 : 0; // 用于判断是否超 24h 未开始
        return {
          title: "已付款，等待服务方开始制作",
          description: "服务方开始制作后，你可在订单页查看交付截止时间。如超 24 小时未开始，可联系服务方或申请退款。",
          tone: "info",
          secondaryActionLabel: msgHref ? "联系服务方" : undefined,
          secondaryActionHref: msgHref,
        };
      }
      return {
        title: "买家已付款，请点击「开始制作」",
        description: "点击「开始制作」通知买家你已开始工作，系统将显示交付截止时间。",
        tone: "warning",
      };
    }

    // 制作中
    if (escrowStatus === "working" || escrowStatus === "holding") {
      if (role === "buyer") {
        return {
          title: "服务方正在制作中",
          description: "请等待服务方按约定交付。如沟通异常或需要了解进度，可联系服务方或报告订单问题。",
          tone: "info",
          secondaryActionLabel: msgHref ? "联系服务方" : undefined,
          secondaryActionHref: msgHref,
        };
      }
      // 检查是否有截止日期
      let ddDesc = "请在约定时间内完成交付，逾期可能影响买家体验和平台处理结果。";
      if (deliveryDeadlineAt) {
        const diffMs = new Date(deliveryDeadlineAt).getTime() - Date.now();
        if (diffMs <= 0) {
          ddDesc = "交付时间已超期，请尽快联系买家说明情况并提交交付。";
        } else {
          const d = Math.floor(diffMs / (1000 * 3600 * 24));
          const h = Math.floor((diffMs % (1000 * 3600 * 24)) / (1000 * 3600));
          ddDesc = `距交付截止还有 ${d > 0 ? d + " 天 " + h + " 小时" : h + " 小时"}，请按时提交交付。`;
        }
      }
      return {
        title: "请在截止时间前完成并提交交付",
        description: ddDesc,
        tone: deliveryDeadlineAt && new Date(deliveryDeadlineAt).getTime() - Date.now() < 24 * 3600 * 1000 ? "warning" : "info",
      };
    }

    // 待买家确认
    if (escrowStatus === "delivered") {
      if (role === "buyer") {
        let confDesc = "请验收交付内容是否完整、符合约定。确认前请仔细核对，确认后平台将进入结算流程。";
        if (confirmDeadlineAt) {
          const diffMs = new Date(confirmDeadlineAt).getTime() - Date.now();
          if (diffMs <= 0) {
            confDesc = "确认期已过，系统即将自动确认完成。如交付内容有问题，请立即报告订单问题。";
          } else {
            const d = Math.floor(diffMs / (1000 * 3600 * 24));
            const h = Math.floor((diffMs % (1000 * 3600 * 24)) / (1000 * 3600));
            confDesc = `请验收并确认，或报告问题。${d > 0 ? d + " 天 " + h + " 小时" : h + " 小时"}后系统将自动确认完成。`;
          }
        }
        return {
          title: "服务方已交付，请确认完成",
          description: confDesc,
          tone: "warning",
          primaryActionLabel: "确认收货",
          primaryActionHref: orderHref,
          secondaryActionLabel: "报告问题",
          secondaryActionHref: orderHref,
        };
      }
      return {
        title: "已提交交付，等待买家确认",
        description: "买家确认或超时自动确认后，订单将进入结算流程。",
        tone: "info",
      };
    }
  }

  return null;
}

/** 根据 tone 返回对应的 CSS 类名组合 */
export function getToneStyle(tone: NextActionTone): {
  container: string;
  title: string;
  desc: string;
  icon: string;
} {
  switch (tone) {
    case "warning":
      return {
        container: "border-orange-200 bg-orange-50",
        title: "text-[#FF7A00]",
        desc: "text-orange-700",
        icon: "text-[#FF7A00]",
      };
    case "danger":
      return {
        container: "border-red-200 bg-red-50",
        title: "text-[#FF4D4F]",
        desc: "text-red-700",
        icon: "text-[#FF4D4F]",
      };
    case "success":
      return {
        container: "border-green-200 bg-green-50",
        title: "text-[#52C41A]",
        desc: "text-green-700",
        icon: "text-[#52C41A]",
      };
    case "info":
    default:
      return {
        container: "border-blue-200 bg-blue-50",
        title: "text-[#1677FF]",
        desc: "text-blue-700",
        icon: "text-[#1677FF]",
      };
  }
}
