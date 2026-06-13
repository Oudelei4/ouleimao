// V7.5-B1: 支付通道统一出口
import type {
  ChannelGlobalStatus, CreatePaymentRequest, CreatePaymentResult,
  PaymentChannel, PaymentNotifyResult,
} from "./types";
import { getPaymentMode, isPaymentEnabled } from "./config";
import { createWechatPayment, getWechatStatus, handleWechatNotify } from "./wechat";
import { createAlipayPayment, getAlipayStatus, handleAlipayNotify } from "./alipay";

export * from "./types";
export { isPaymentEnabled, isAlipayEnabled, isWechatPayEnabled, getPaymentMode, envHas } from "./config";
export { getWechatStatus } from "./wechat";
export { getAlipayStatus } from "./alipay";
export { getMockStatus } from "./mock";

export function getChannelGlobalStatus(): ChannelGlobalStatus {
  const channels = [getWechatStatus(), getAlipayStatus()];
  const anyReady = channels.some(c => c.configured);
  const enabled = isPaymentEnabled();
  const mode = getPaymentMode();
  let notice: string;
  if (!enabled) {
    notice = "真实支付通道尚未启用（PAYMENT_ENABLED=false 或 PAYMENT_MODE=disabled）。所有付款按钮禁用，平台不会以任何形式产生真实扣款。";
  } else if (!anyReady) {
    notice = "支付配置不完整，请平台管理员先在环境变量中配置至少一个通道。";
  } else if (mode === "sandbox") {
    notice = "沙箱 / 测试模式：本阶段仅记录尝试，不生成真实二维码或链接。";
  } else {
    notice = "支付宝通道已接入，支持手机网站支付（H5）。";
  }
  return { paymentEnabled: enabled, paymentMode: mode, channels, anyReady, notice };
}

export async function createPaymentForOrder(
  channel: PaymentChannel, req: CreatePaymentRequest,
): Promise<CreatePaymentResult> {
  if (req.amountCents <= 0) {
    return { ok: false, code: "INVALID_AMOUNT", message: "订单金额异常",
      qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
  }
  if (channel === "wechat") return createWechatPayment(req);
  if (channel === "alipay") return createAlipayPayment(req);
  return { ok: false, code: "INVALID_CHANNEL", message: "不支持的支付通道",
    qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null };
}

export async function dispatchNotify(channel: PaymentChannel): Promise<PaymentNotifyResult> {
  if (channel === "wechat") return handleWechatNotify();
  if (channel === "alipay") return handleAlipayNotify();
  return { ok: false, code: "CHANNEL_DISABLED", message: "未知通道" };
}
