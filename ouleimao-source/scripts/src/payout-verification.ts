/**
 * payout-verification — V8.0-B 收款账户页面真实登录态截图验收
 *
 * 必须设置：ADMIN_TEST_EMAIL / ADMIN_TEST_PASSWORD
 * 截图保存到 artifacts/admin-inspection/screenshots/payout-*
 */
import { chromium, type Page } from "playwright";
import { mkdirSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, "..", "..");
const OUT_DIR = join(ROOT, "artifacts/admin-inspection/screenshots");
mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = process.env.BASE_URL ?? "http://localhost:80";
const EMAIL = process.env.ADMIN_TEST_EMAIL;
const PASSWORD = process.env.ADMIN_TEST_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error("❌ 缺少 ADMIN_TEST_EMAIL / ADMIN_TEST_PASSWORD");
  process.exit(1);
}

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/login`, { timeout: 20000 });
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);

  // 登录页 account 字段为 type="text"，placeholder="例如 13800138000 / abc@xxx.com / 张三"
  const accountSels = [
    'input[placeholder*="张三"]',
    'input[placeholder*="账号"]',
    'input[placeholder*="邮箱"]',
    'input[type="text"]:first-of-type',
  ];
  let filled = false;
  for (const sel of accountSels) {
    if (await page.locator(sel).count() > 0) {
      await page.fill(sel, EMAIL!);
      filled = true;
      break;
    }
  }
  if (!filled) throw new Error("找不到账号输入框");

  await page.fill('input[type="password"]', PASSWORD!);
  await page.keyboard.press("Enter");
  await page.waitForURL(u => !u.pathname.includes("/login"), { timeout: 12000 });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);

  const url = page.url();
  if (url.includes("/login")) {
    throw new Error(`登录失败：仍停留在 ${url}`);
  }
  console.log("  ✓ 登录成功，当前 URL:", url);
}

async function checkNoForbiddenWords(page: Page, pageLabel: string): Promise<void> {
  const bodyText = await page.innerText("body").catch(() => "");
  const forbidden = ["钱包", "充值", "提现", "秒到账", "自动到账", "建设中"];
  const found: string[] = [];
  for (const kw of forbidden) {
    if (bodyText.includes(kw)) found.push(kw);
  }
  if (found.length > 0) {
    console.error(`  ❌ [${pageLabel}] 禁止词汇出现：${found.join(", ")}`);
  } else {
    console.log(`  ✓ [${pageLabel}] 禁止词汇扫描通过`);
  }
}

async function checkRequiredContent(page: Page, pageLabel: string): Promise<void> {
  const bodyText = await page.innerText("body").catch(() => "");
  const required = [
    "官方授权绑定",
    "支付宝官方授权绑定",
    "微信授权绑定",
    "人工核验登记",
    "不读取账户余额",
  ];
  for (const kw of required) {
    if (bodyText.includes(kw)) {
      console.log(`  ✓ 包含：${kw}`);
    } else {
      console.error(`  ❌ 缺少：${kw}`);
    }
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  try {
    // ── 桌面端 1280px ─────────────────────────────────────────────────────────
    console.log("\n=== 1. 桌面端 /my/payout-account ===");
    const desktop = await browser.newPage();
    await desktop.setViewportSize({ width: 1280, height: 900 });
    await login(desktop);
    await desktop.goto(`${BASE_URL}/my/payout-account`, { timeout: 15000 });
    await desktop.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
    await desktop.waitForTimeout(1000);
    await checkRequiredContent(desktop, "桌面端");
    await checkNoForbiddenWords(desktop, "桌面端");
    await desktop.screenshot({ path: join(OUT_DIR, "payout-desktop-1280.png"), fullPage: true });
    console.log(`  ✓ 截图：artifacts/admin-inspection/screenshots/payout-desktop-1280.png`);

    // ── 点击支付宝按钮测试 config_missing ──────────────────────────────────────
    console.log("\n=== 2. 点击支付宝授权按钮（预期 toast config_missing）===");
    const alipayBtn = desktop.locator('button:has-text("支付宝官方授权绑定")');
    if (await alipayBtn.count() > 0) {
      await alipayBtn.click();
      await desktop.waitForTimeout(1500);
      const toastText = await desktop.locator('[role="status"], [data-sonner-toast], .toast').innerText().catch(() => "");
      console.log(`  Toast 内容：${toastText || "(未捕获到 role=status toast，检查 data-sonner-toaster)"}`);
      // 检查 sonner toaster
      const sonnerText = await desktop.locator('[data-sonner-toaster]').innerText().catch(() => "");
      if (sonnerText) console.log(`  Sonner toast：${sonnerText}`);
      await desktop.screenshot({ path: join(OUT_DIR, "payout-alipay-toast.png"), fullPage: false });
      console.log(`  ✓ 截图：payout-alipay-toast.png`);
    } else {
      console.error("  ❌ 未找到「支付宝官方授权绑定」按钮");
    }

    // ── 手机端 390px ──────────────────────────────────────────────────────────
    console.log("\n=== 3. 手机端 /my/payout-account ===");
    const mobile = await browser.newPage();
    await mobile.setViewportSize({ width: 390, height: 844 });
    // 复用 desktop 的 cookies
    const cookies = await desktop.context().cookies();
    await mobile.context().addCookies(cookies);
    await mobile.goto(`${BASE_URL}/my/payout-account`, { timeout: 15000 });
    await mobile.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
    await mobile.waitForTimeout(800);
    await checkNoForbiddenWords(mobile, "手机端");
    await mobile.screenshot({ path: join(OUT_DIR, "payout-mobile-390.png"), fullPage: true });
    console.log(`  ✓ 截图：artifacts/admin-inspection/screenshots/payout-mobile-390.png`);

    // ── 后台 /admin/payout-accounts ──────────────────────────────────────────
    console.log("\n=== 4. 后台 /admin/payout-accounts ===");
    const admin = await browser.newPage();
    await admin.setViewportSize({ width: 1280, height: 900 });
    const cookies2 = await desktop.context().cookies();
    await admin.context().addCookies(cookies2);
    await admin.goto(`${BASE_URL}/admin/payout-accounts`, { timeout: 15000 });
    await admin.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
    await admin.waitForTimeout(1000);

    const adminText = await admin.innerText("body").catch(() => "");
    if (adminText.includes("请先登录管理员账号")) {
      console.error("  ❌ 后台页显示管理员守卫，当前账号无 admin 权限");
    } else if (adminText.includes("核验方式")) {
      console.log("  ✓ 后台「核验方式」列存在");
    } else {
      console.log("  ⚠ 未确认「核验方式」列，页面文本摘要:", adminText.slice(0, 200));
    }
    await admin.screenshot({ path: join(OUT_DIR, "payout-admin-payout-accounts.png"), fullPage: true });
    console.log(`  ✓ 截图：artifacts/admin-inspection/screenshots/payout-admin-payout-accounts.png`);

    console.log("\n✅ 所有截图生成完毕。");
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error("Script failed:", e);
  process.exit(1);
});
