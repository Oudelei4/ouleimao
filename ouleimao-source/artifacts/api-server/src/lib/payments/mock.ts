// V7.5-B1: 内测 mock 通道 — 仅供后台 admin 主动触发的"模拟付款"使用
// 与真实支付完全分离，所有金额计入 isMockPayment=true，不混入真实台账。
import type { CreatePaymentResult } from "./types";

export function getMockStatus() {
  return {
    channel: "mock" as const,
    label: "内测模拟通道",
    configured: true,
    enabled: true,
    note: "仅供后台管理员模拟支付状态机，不代表真实资金流动",
  };
}

export async function createMockPayment(): Promise<CreatePaymentResult> {
  // mock 通道也不通过 create-payment 接口给买家用，只在 admin 路径下被调用
  return {
    ok: false, code: "PAYMENT_NOT_IMPLEMENTED",
    message: "mock 通道仅供后台管理员调用，不对外开放",
    qrCodeUrl: null, payUrl: null, thirdPartyOrderNo: null,
  };
}
