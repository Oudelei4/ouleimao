/**
 * V8.0-C 全链路真实试运行截图验收
 * 覆盖：买家发布/服务方方案/支付页/订单详情/消息/后台结算/后台订单
 */
import { chromium, type Page, type BrowserContext } from "playwright";
import { mkdirSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, "..", "..");
const OUT = join(ROOT, "artifacts/admin-inspection/screenshots/v80c");
mkdirSync(OUT, { recursive: true });

const BASE = process.env.BASE_URL ?? "http://localhost:80";
const EMAIL = process.env.ADMIN_TEST_EMAIL!;
const PASS  = process.env.ADMIN_TEST_PASSWORD!;

if (!EMAIL || !PASS) { console.error("❌ 缺少账号环境变量"); process.exit(1); }

let saved = 0;
async function shot(page: Page, name: string, full = true) {
  const path = join(OUT, `${String(++saved).padStart(2,"0")}-${name}.png`);
  await page.screenshot({ path, fullPage: full }).catch(() => {});
  console.log(`  📸 ${name}`);
}

async function login(ctx: BrowserContext, w = 1280, h = 900): Promise<Page> {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${BASE}/login`, { timeout: 20000 });
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);

  for (const sel of ['input[placeholder*="张三"]','input[placeholder*="账号"]','input[type="text"]:first-of-type']) {
    if (await page.locator(sel).count() > 0) { await page.fill(sel, EMAIL); break; }
  }
  await page.fill('input[type="password"]', PASS);
  await page.keyboard.press("Enter");
  await page.waitForURL(u => !u.pathname.includes("/login"), { timeout: 12000 });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  console.log("  ✓ 登录 OK:", page.url());
  return page;
}

async function checkForbidden(page: Page, label: string) {
  const t = await page.innerText("body").catch(() => "");
  const banned = ["建设中","充值","提现","秒到账","自动到账"];
  const hits = banned.filter(k => t.includes(k));
  if (hits.length) console.error(`  ❌ [${label}] 禁止词: ${hits.join(", ")}`);
  else console.log(`  ✅ [${label}] 禁止词扫描通过`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });

  // ═══════════════════════════════════════════════════════════
  // 1. 买家侧
  // ═══════════════════════════════════════════════════════════
  console.log("\n=== A. 买家侧 ===");
  const buyer = await login(ctx);

  // 1a. 首页
  await buyer.goto(`${BASE}/`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-homepage");
  await checkForbidden(buyer, "首页");

  // 1b. 发布需求页
  await buyer.goto(`${BASE}/publish`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-publish");
  await checkForbidden(buyer, "发布需求");
  const publishBody = await buyer.innerText("body").catch(() => "");
  console.log(publishBody.includes("发布需求") || publishBody.includes("AI 需求") ? "  ✅ 发布页标题正常" : "  ❌ 发布页标题缺失");

  // 1c. 需求大厅（找到有多个方案的任务 ID=1）
  await buyer.goto(`${BASE}/tasks`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-tasks-hall");

  // 1d. 需求详情（任务 ID=1，有 3 个方案）
  await buyer.goto(`${BASE}/tasks/1`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(1000);
  await shot(buyer, "buyer-task-detail-with-proposals");
  const taskBody = await buyer.innerText("body").catch(() => "");
  console.log(taskBody.includes("方案") || taskBody.includes("提交方案") ? "  ✅ 任务详情含方案区" : "  ⚠ 任务详情方案区不明");

  // 1e. 订单详情页（已付款+已释放订单 ID=7）
  await buyer.goto(`${BASE}/payment-orders/7`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(1000);
  await shot(buyer, "buyer-order-detail-paid-released");
  await checkForbidden(buyer, "订单详情");

  // 1f. 支付页（order-intents 待付款托管 - 找一个）
  await buyer.goto(`${BASE}/my/payment-orders`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-my-payment-orders");

  // 1g. 私信列表
  await buyer.goto(`${BASE}/messages`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-messages-list");

  // 1h. 我的页面
  await buyer.goto(`${BASE}/my`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "buyer-my-page");
  await checkForbidden(buyer, "我的页面");

  // ═══════════════════════════════════════════════════════════
  // 2. 服务方侧
  // ═══════════════════════════════════════════════════════════
  console.log("\n=== B. 服务方侧 ===");

  // 2a. 收款账户页（使用同一账号，管理员也有服务方视角）
  await buyer.goto(`${BASE}/my/payout-account`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "provider-payout-account");

  // 2b. 任务详情（投方案区域）
  await buyer.goto(`${BASE}/tasks/1`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  // 滚动到下方（方案投递区）
  await buyer.evaluate(() => { (globalThis as any).scrollBy(0, 600); });
  await buyer.waitForTimeout(500);
  await shot(buyer, "provider-task-proposal-form", false);

  // 2c. 订单详情（服务方视角 - order 7 paid+released）
  await buyer.goto(`${BASE}/payment-orders/7`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "provider-order-detail");

  // 2d. 我的结算
  await buyer.goto(`${BASE}/my/settlements`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "provider-my-settlements");

  // 2e. 我的保证金
  await buyer.goto(`${BASE}/my/deposits`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "provider-my-deposits");
  await checkForbidden(buyer, "保证金页面");

  // ═══════════════════════════════════════════════════════════
  // 3. 后台侧
  // ═══════════════════════════════════════════════════════════
  console.log("\n=== C. 后台侧 ===");

  // 3a. 后台首页
  await buyer.goto(`${BASE}/admin`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(1000);
  await shot(buyer, "admin-dashboard");

  // 3b. 后台收款账户审核
  await buyer.goto(`${BASE}/admin/payout-accounts`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "admin-payout-accounts");

  // 3c. 后台支付订单
  await buyer.goto(`${BASE}/admin/payment-orders`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(1000);
  await shot(buyer, "admin-payment-orders");
  const adminPoBody = await buyer.innerText("body").catch(() => "");
  console.log(adminPoBody.includes("支付订单") || adminPoBody.includes("payment") ? "  ✅ 后台支付订单页正常" : "  ⚠ 后台支付订单页内容未确认");

  // 3d. 后台结算记录
  await buyer.goto(`${BASE}/admin/settlements`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "admin-settlements");

  // 3e. 后台操作日志
  await buyer.goto(`${BASE}/admin/audit-logs`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "admin-audit-logs");

  // 3f. 后台举报管理
  await buyer.goto(`${BASE}/admin/reports`, { timeout: 15000 });
  await buyer.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(800);
  await shot(buyer, "admin-reports");

  // ═══════════════════════════════════════════════════════════
  // 4. 手机端核心路径
  // ═══════════════════════════════════════════════════════════
  console.log("\n=== D. 手机端核心路径（390px）===");
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // 复用 cookie
  const cookies = await ctx.cookies();
  await mobileCtx.addCookies(cookies);
  const mobile = await mobileCtx.newPage();

  await mobile.goto(`${BASE}/tasks/1`, { timeout: 15000 });
  await mobile.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: join(OUT, `${String(++saved).padStart(2,"0")}-mobile-task-detail.png`), fullPage: true });
  console.log("  📸 mobile-task-detail");

  await mobile.goto(`${BASE}/payment-orders/7`, { timeout: 15000 });
  await mobile.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: join(OUT, `${String(++saved).padStart(2,"0")}-mobile-order-detail.png`), fullPage: true });
  console.log("  📸 mobile-order-detail");

  await mobile.goto(`${BASE}/publish`, { timeout: 15000 });
  await mobile.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: join(OUT, `${String(++saved).padStart(2,"0")}-mobile-publish.png`), fullPage: true });
  console.log("  📸 mobile-publish");

  await mobile.goto(`${BASE}/my/payout-account`, { timeout: 15000 });
  await mobile.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: join(OUT, `${String(++saved).padStart(2,"0")}-mobile-payout-account.png`), fullPage: true });
  console.log("  📸 mobile-payout-account");

  console.log(`\n✅ 全部 ${saved} 张截图生成完毕：artifacts/admin-inspection/screenshots/v80c/`);
  await browser.close();
}

main().catch(e => { console.error("Script failed:", e); process.exit(1); });
