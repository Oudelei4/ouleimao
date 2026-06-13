/**
 * admin:smoke — 后台冒烟测试 + 截图
 *
 * 必须设置环境变量：
 *   ADMIN_TEST_EMAIL    管理员邮箱
 *   ADMIN_TEST_PASSWORD 管理员密码
 *   BASE_URL            应用 URL（默认 http://localhost:80）
 *
 * 如果未设置 ADMIN_TEST_EMAIL / ADMIN_TEST_PASSWORD，脚本立即退出失败，
 * 不生成任何截图，不允许以「请先登录」守卫页冒充成功。
 *
 * 截图保存到 artifacts/admin-inspection/screenshots/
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

// ─── 强制要求管理员账号 ────────────────────────────────────────────────────────
if (!EMAIL || !PASSWORD) {
  console.error("\n❌ 缺少管理员测试账号环境变量，无法生成后台真实截图。");
  console.error("   请设置：");
  console.error("   ADMIN_TEST_EMAIL=xxx ADMIN_TEST_PASSWORD=xxx pnpm --filter @workspace/scripts run test:admin-smoke");
  process.exit(1);
}

const PAGES = [
  { name: "admin-dashboard",         path: "/admin" },
  { name: "admin-payment-orders",    path: "/admin/payment-orders" },
  { name: "admin-settlements",       path: "/admin/settlements" },
  { name: "admin-reports",           path: "/admin/reports" },
  { name: "admin-platform-settings", path: "/admin/settings" },
  { name: "admin-audit-logs",        path: "/admin/audit-logs" },
];

// 判断是否是守卫页（「请先登录」或「无访问权限」）
async function isAuthGuardPage(page: Page): Promise<boolean> {
  const url = page.url();
  if (url.includes("/login")) return true;
  const text = await page.innerText("body").catch(() => "");
  if (text.includes("请先登录管理员账号")) return true;
  if (text.includes("无访问权限")) return true;
  return false;
}

// 登录并断言登录成功
async function login(page: Page): Promise<void> {
  console.log(`  → 访问登录页 ${BASE_URL}/login`);
  await page.goto(`${BASE_URL}/login`, { timeout: 20000 });
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);

  const emailSels = [
    'input[type="email"]',
    'input[name="email"]',
    'input[placeholder*="邮箱"]',
    'input[placeholder*="账号"]',
    'input[placeholder*="email" i]',
  ];
  const passSels = ['input[type="password"]'];

  let filled = false;
  for (const sel of emailSels) {
    if (await page.locator(sel).count() > 0) {
      await page.fill(sel, EMAIL!);
      filled = true;
      break;
    }
  }
  if (!filled) throw new Error("找不到邮箱输入框，登录流程失败");

  let passFilled = false;
  for (const sel of passSels) {
    if (await page.locator(sel).count() > 0) {
      await page.fill(sel, PASSWORD!);
      passFilled = true;
      break;
    }
  }
  if (!passFilled) throw new Error("找不到密码输入框，登录流程失败");

  await page.keyboard.press("Enter");
  await page.waitForURL(u => !u.pathname.includes("/login"), { timeout: 12000 });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);

  // 断言：当前不在登录守卫页
  const currentUrl = page.url();
  if (currentUrl.includes("/login")) {
    throw new Error(`登录失败：仍停留在 ${currentUrl}，请检查 ADMIN_TEST_EMAIL / ADMIN_TEST_PASSWORD`);
  }
  console.log(`  ✓ 登录成功，当前页面：${currentUrl}`);
}

async function shoot(viewportWidth: number, viewportHeight: number, suffix: string): Promise<{ succeeded: number; failed: number }> {
  const context = await chromium.launch({ headless: true }).then(b =>
    b.newContext({ viewport: { width: viewportWidth, height: viewportHeight } })
  );
  const page = await context.newPage();

  // 登录
  try {
    await login(page);
  } catch (e) {
    console.error(`\n❌ [${suffix}] 登录失败: ${(e as Error).message}`);
    await context.close();
    return { succeeded: 0, failed: PAGES.length };
  }

  let succeeded = 0, failed = 0;

  for (const pg of PAGES) {
    try {
      console.log(`  → [${suffix}] 访问 ${pg.path}`);
      await page.goto(`${BASE_URL}${pg.path}`, { timeout: 20000 });
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(1000); // 等待数据渲染

      // 断言：路径正确
      const finalUrl = page.url();
      if (!finalUrl.includes(pg.path)) {
        throw new Error(`被重定向到 ${finalUrl}，不是预期的 ${pg.path}`);
      }

      // 断言：不是守卫页
      if (await isAuthGuardPage(page)) {
        throw new Error(`仍停留在登录守卫页，无法截取真实后台内容`);
      }

      const filename = `${pg.name}-${suffix}.png`;
      await page.screenshot({ path: join(OUT_DIR, filename), fullPage: false });
      console.log(`  ✓ [${suffix}] ${pg.path} → ${filename}`);
      succeeded++;
    } catch (e) {
      console.error(`  ✗ [${suffix}] ${pg.path}: ${(e as Error).message}`);
      failed++;
    }
  }

  await context.close();
  return { succeeded, failed };
}

async function run() {
  console.log(`\n📸 管理后台冒烟截图 — BASE_URL: ${BASE_URL}`);
  console.log(`   管理员账号: ${EMAIL!.replace(/(.{2}).*(@.*)/, "$1***$2")}\n`);

  const browser = await chromium.launch({ headless: true });

  // 顺序执行（需要登录 session，并行会干扰）
  const desktopRes = await (async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try { await login(page); } catch (e) {
      console.error(`❌ 桌面端登录失败: ${(e as Error).message}`);
      await context.close();
      return { succeeded: 0, failed: PAGES.length };
    }
    let succeeded = 0, failed = 0;
    for (const pg of PAGES) {
      try {
        await page.goto(`${BASE_URL}${pg.path}`, { timeout: 20000 });
        await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(1000);
        const finalUrl = page.url();
        if (!finalUrl.includes(pg.path)) throw new Error(`被重定向到 ${finalUrl}`);
        if (await isAuthGuardPage(page)) throw new Error("仍在守卫页，未登录成功");
        const filename = `${pg.name}-desktop.png`;
        await page.screenshot({ path: join(OUT_DIR, filename), fullPage: false });
        console.log(`  ✓ [desktop] ${pg.path} → ${filename}`);
        succeeded++;
      } catch (e) {
        console.error(`  ✗ [desktop] ${pg.path}: ${(e as Error).message}`);
        failed++;
      }
    }
    await context.close();
    return { succeeded, failed };
  })();

  const mobileRes = await (async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try { await login(page); } catch (e) {
      console.error(`❌ 手机端登录失败: ${(e as Error).message}`);
      await context.close();
      return { succeeded: 0, failed: PAGES.length };
    }
    let succeeded = 0, failed = 0;
    for (const pg of PAGES) {
      try {
        await page.goto(`${BASE_URL}${pg.path}`, { timeout: 20000 });
        await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(1000);
        const finalUrl = page.url();
        if (!finalUrl.includes(pg.path)) throw new Error(`被重定向到 ${finalUrl}`);
        if (await isAuthGuardPage(page)) throw new Error("仍在守卫页，未登录成功");
        const filename = `${pg.name}-mobile.png`;
        await page.screenshot({ path: join(OUT_DIR, filename), fullPage: false });
        console.log(`  ✓ [mobile] ${pg.path} → ${filename}`);
        succeeded++;
      } catch (e) {
        console.error(`  ✗ [mobile] ${pg.path}: ${(e as Error).message}`);
        failed++;
      }
    }
    await context.close();
    return { succeeded, failed };
  })();

  await browser.close();

  console.log(`\n✅ 截图完成 → ${OUT_DIR}`);
  console.log(`   桌面端：${desktopRes.succeeded} 成功 / ${desktopRes.failed} 失败`);
  console.log(`   手机端：${mobileRes.succeeded} 成功 / ${mobileRes.failed} 失败`);
  console.log(`\n共生成 ${desktopRes.succeeded + mobileRes.succeeded} 张真实后台截图`);

  if (desktopRes.failed + mobileRes.failed > 0) {
    console.error(`\n❌ 有 ${desktopRes.failed + mobileRes.failed} 个页面截图失败`);
    process.exit(1);
  }
}

run().catch(e => {
  console.error("❌ 冒烟测试异常:", e);
  process.exit(1);
});
