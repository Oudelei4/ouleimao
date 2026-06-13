import { chromium } from "playwright";
import { mkdirSync } from "fs";
import { join } from "path";

const OUT = join(process.cwd(), "..", "artifacts/admin-inspection/screenshots/v80c");
mkdirSync(OUT, { recursive: true });
const BASE = "http://localhost:80";
const EMAIL = process.env.ADMIN_TEST_EMAIL!;
const PASS  = process.env.ADMIN_TEST_PASSWORD!;

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

await page.goto(`${BASE}/login`);
await page.waitForLoadState("networkidle").catch(()=>{});
await page.waitForTimeout(500);
for (const s of ['input[placeholder*="张三"]', 'input[type="text"]:first-of-type']) {
  if (await page.locator(s).count() > 0) { await page.fill(s, EMAIL); break; }
}
await page.fill('input[type="password"]', PASS);
await page.keyboard.press("Enter");
await page.waitForURL(u => !u.pathname.includes("/login"), { timeout: 12000 });
await page.waitForTimeout(800);

// 订单详情 /orders/7 (paid+released)
await page.goto(`${BASE}/orders/7`);
await page.waitForLoadState("networkidle").catch(()=>{});
await page.waitForTimeout(1200);
await page.screenshot({ path: join(OUT, "23-order-detail-paid-released.png"), fullPage: true });
const b7 = await page.innerText("body").catch(()=>"");
console.log("📸 /orders/7 -", b7.includes("交付") || b7.includes("已付款") ? "✅ 内容正常" : "⚠ 检查内容");
// 禁止词
const banned = ["建设中","充值","提现","秒到账","自动到账"];
const h7 = banned.filter(k => b7.includes(k));
console.log(h7.length ? `❌ 禁止词: ${h7.join(",")}` : "✅ 禁止词扫描通过");

// 订单详情 /orders/3 (pending)
await page.goto(`${BASE}/orders/3`);
await page.waitForLoadState("networkidle").catch(()=>{});
await page.waitForTimeout(1000);
await page.screenshot({ path: join(OUT, "24-order-pending-pay.png"), fullPage: true });
const b3 = await page.innerText("body").catch(()=>"");
console.log("📸 /orders/3 -", b3.includes("支付") || b3.includes("订单") ? "✅ 内容正常" : "⚠ 检查内容");
const h3 = banned.filter(k => b3.includes(k));
console.log(h3.length ? `❌ 禁止词: ${h3.join(",")}` : "✅ 禁止词扫描通过");

// 手机版订单详情
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await mctx.addCookies(await ctx.cookies());
const mp = await mctx.newPage();
await mp.goto(`${BASE}/orders/7`);
await mp.waitForLoadState("networkidle").catch(()=>{});
await mp.waitForTimeout(800);
await mp.screenshot({ path: join(OUT, "25-mobile-order-detail.png"), fullPage: true });
console.log("📸 mobile /orders/7");

await browser.close();
console.log("✅ 补充截图完成");
