// V8.3-I.1: 微信回调身份最小加固 — 定向验证（纯函数，无 DB / 无密钥 / 无网络）。
// 运行：pnpm --filter @workspace/api-server run verify:wechat-guard
// 仅校验 Wechatpay-Serial 与解密后商户身份的纯逻辑；签名验签 / CAS 幂等 / 并发
// 由 verifyWechatNotifySignature 与 markWechatOrderPaid 既有逻辑保证（本轮未改动）。
import assert from "node:assert/strict";
import { checkWechatpaySerial, checkWechatNotifyIdentity } from "../lib/payments/wechat";

let passed = 0;
function ok(name: string, cond: boolean): void {
  assert.ok(cond, `FAILED: ${name}`);
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const PUBKEY_ID = "PUB_KEY_ID_TEST_0001"; // 仅测试用占位，非真实值
const APPID = "wx_test_app";
const MCHID = "1600000000";
const goodDecrypted = {
  appid: APPID, mchid: MCHID, out_trade_no: "PO123-1700000000",
  trade_state: "SUCCESS", transaction_id: "42000xxxx", amount: { total: 100 },
};

console.log("[verify] Wechatpay-Serial 校验");
ok("缺少 Serial → 拒绝", checkWechatpaySerial("", PUBKEY_ID).ok === false);
ok("本地未配置公钥 ID → 拒绝（dev 安全闸）", checkWechatpaySerial(PUBKEY_ID, "").ok === false);
ok("Serial 与公钥 ID 不一致 → 拒绝", checkWechatpaySerial("WRONG_SERIAL", PUBKEY_ID).ok === false);
{
  const r = checkWechatpaySerial("  " + PUBKEY_ID + "  ", PUBKEY_ID);
  ok("Serial 一致（含空白）→ 通过", r.ok === true);
}

console.log("[verify] 商户身份校验（appid/mchid/out_trade_no/amount）");
ok("缺少 appid → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, appid: "" }, { appId: APPID, mchId: MCHID }).ok === false);
ok("appid 不一致 → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, appid: "other" }, { appId: APPID, mchId: MCHID }).ok === false);
ok("本地 appid 未配置 → 拒绝", checkWechatNotifyIdentity(goodDecrypted, { appId: "", mchId: MCHID }).ok === false);
ok("缺少 mchid → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, mchid: "" }, { appId: APPID, mchId: MCHID }).ok === false);
ok("mchid 不一致 → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, mchid: "9999" }, { appId: APPID, mchId: MCHID }).ok === false);
ok("缺少 out_trade_no → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, out_trade_no: "" }, { appId: APPID, mchId: MCHID }).ok === false);
ok("缺少 amount.total → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, amount: {} }, { appId: APPID, mchId: MCHID }).ok === false);
ok("amount.total 非整数 → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, amount: { total: 1.5 } }, { appId: APPID, mchId: MCHID }).ok === false);
ok("amount.total <= 0 → 拒绝", checkWechatNotifyIdentity({ ...goodDecrypted, amount: { total: 0 } }, { appId: APPID, mchId: MCHID }).ok === false);
{
  const r = checkWechatNotifyIdentity(goodDecrypted, { appId: APPID, mchId: MCHID });
  ok("全部正确 → 通过并返回 outTradeNo+amountTotalCents",
    r.ok === true && r.outTradeNo === "PO123-1700000000" && r.amountTotalCents === 100);
}

console.log(`\n[verify] 全部 ${passed} 项通过 ✅`);
