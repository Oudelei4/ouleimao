/**
 * Post-build prerender script.
 *
 * 1. For every known public static route, reads dist/public/index.html,
 *    replaces head meta tags (title/description/canonical/OG/Twitter) with
 *    route-specific values, AND injects semantic body HTML into <div id="root">
 *    so crawlers and social bots receive meaningful content before JS runs.
 *    React's createRoot().render() overwrites this content on hydration.
 *
 * 2. Optionally fetches live API data to prerender public detail pages
 *    (/tasks/:id, /services/:id, /resources/:id) with entity-specific head +
 *    body HTML. This step is skipped gracefully if the API is unreachable.
 */

import fs from "fs";
import path from "path";
import http from "http";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist/public");
const templatePath = path.join(distDir, "index.html");

const SITE_NAME = "欧雷猫";
const SITE_URL = "https://ouleimao.top";
const DEFAULT_IMAGE = `${SITE_URL}/opengraph.jpg`;

// API base URL for build-time data fetching (optional)
const API_BASE = process.env.API_PRERENDER_URL || "http://localhost:8080";
// Maximum detail pages to prerender per type to avoid excessively long builds
const MAX_DETAIL_PAGES = 50;

// ─── Static route manifest ────────────────────────────────────────────────────

const STATIC_ROUTES = [
  {
    path: "",
    title: `${SITE_NAME} · 有想法，找会 AI 的人帮你做`,
    description: "AI供需撮合平台 — 发布需求、找会AI的创作者、安全交易。视频、自动化、工具、本地商家宣传，一站搞定。",
    h1: "有想法，找会 AI 的人帮你做",
    bodyExtra: "<p>会 AI，就来这里接单赚钱</p>",
  },
  {
    path: "tasks",
    title: `需求大厅 — 浏览 AI 需求 · ${SITE_NAME}`,
    description: "浏览买家发布的真实 AI 需求：视频制作、自动化工具、本地商家宣传、学习资料等。找到合适的单子，投递方案。",
    h1: "需求大厅",
    bodyExtra: "<p>浏览买家发布的真实 AI 需求，找到合适的单子，投递方案。</p>",
  },
  {
    path: "services",
    title: `服务包 — AI 创作者服务目录 · ${SITE_NAME}`,
    description: "浏览 AI 创作者打包好的服务：AI视频、自动化工作流、本地商家宣传、小工具开发等。创作者自报价，选定方案直接下单。",
    h1: "服务包",
    bodyExtra: "<p>浏览 AI 创作者打包好的服务，选定方案直接下单。</p>",
  },
  {
    path: "creators",
    title: `找 AI 创作者 · ${SITE_NAME}`,
    description: "欧雷猫创作者广场：浏览会 AI 视频、自动化、工具开发的创作者。查看作品集、能力标签，直接沟通下单。",
    h1: "AI 创作者",
    bodyExtra: "<p>浏览会 AI 视频、自动化、工具开发的创作者，直接沟通下单。</p>",
  },
  {
    path: "works",
    title: `作品橱窗 — AI 创作者作品展示 · ${SITE_NAME}`,
    description: "浏览 AI 创作者发布的真实作品：AI视频、AI图片、自动化工具、网站等。看作品找创作者，直接对话下单。",
    h1: "作品橱窗",
    bodyExtra: "<p>浏览 AI 创作者发布的真实作品，看作品找创作者，直接对话下单。</p>",
  },
  {
    path: "cards",
    title: `创作者名片 — AI 接单者主页 · ${SITE_NAME}`,
    description: "浏览欧雷猫创作者名片：技能标签、接单状态、代表作品一览。找到合适的 AI 创作者，直接发起合作。",
    h1: "找创作者",
    bodyExtra: "<p>浏览创作者名片：技能标签、接单状态、代表作品一览。</p>",
  },
  {
    path: "resources",
    title: `AI 资源库 — 需求描述模板 · ${SITE_NAME}`,
    description: "精选需求描述模板，涵盖 AI 视频脚本、自动化流程、数据分析、运营内容等场景，一键复制快速发布需求。",
    h1: "AI 资源库",
    bodyExtra: "<p>精选需求描述模板，一键复制快速发布需求。</p>",
  },
  {
    path: "guide",
    title: `新手指南 — 如何发需求和接单 · ${SITE_NAME}`,
    description: "欧雷猫使用指南：买家如何发布 AI 需求、选定方案、付款验收；创作者如何接单投递方案、交付、完成结算。",
    h1: "怎么用 欧雷猫？",
    bodyExtra: "<p>买家发布需求 → 选定方案 → 付款验收；创作者接单 → 投递方案 → 交付结算。</p>",
  },
  {
    path: "rules",
    title: `平台规则 · ${SITE_NAME}`,
    description: "欧雷猫平台规则：交易流程、创作者行为准则、版权规定、退款争议处理、保证金制度等完整规则说明。",
    h1: "欧雷猫 平台规则",
    bodyExtra: "<p>交易流程、创作者行为准则、版权规定、退款争议处理。</p>",
  },
  {
    path: "terms",
    title: `用户协议 · ${SITE_NAME}`,
    description: "欧雷猫用户协议：注册、使用平台的账号规则、内容规范、禁止行为、平台权利与免责说明。",
    h1: "欧雷猫 用户协议",
    bodyExtra: "",
  },
  {
    path: "privacy",
    title: `隐私政策 · ${SITE_NAME}`,
    description: "欧雷猫隐私政策：我们如何收集、使用、保护您的个人信息，以及您的权利说明。",
    h1: "欧雷猫 隐私政策",
    bodyExtra: "",
  },
  {
    path: "local-business",
    title: `本地商家 AI 宣传 — 找创作者做门店内容 · ${SITE_NAME}`,
    description: "餐饮、零售、民宿、教培等本地商家，用 AI 做宣传视频、探店短片、菜单海报、私域运营内容。",
    h1: "AI 帮本地商家做宣传",
    bodyExtra: "<p>餐饮、零售、民宿、教培等本地商家，用 AI 做宣传视频、探店短片、菜单海报。</p>",
  },
  {
    path: "support",
    title: `帮助中心 — 常见问题 · ${SITE_NAME}`,
    description: "欧雷猫帮助中心：新手入门、交易流程、创作者接单、支付退款等常见问题解答。",
    h1: "常见问题",
    bodyExtra: "<p>新手入门、交易流程、创作者接单、支付退款等常见问题解答。</p>",
  },
  {
    path: "contact",
    title: `联系我们 · ${SITE_NAME}`,
    description: "联系欧雷猫客服：订单问题、举报问题、账号问题、商务合作。通过站内反馈提交问题。",
    h1: "联系我们",
    bodyExtra: "<p>订单问题、举报问题、账号问题、商务合作，通过站内反馈提交。</p>",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function esc(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escAttr(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function buildPrerenderedRoot({ h1, description, bodyExtra = "" }) {
  return `<div id="root"><main aria-label="页面内容预览" style="font-family:system-ui,sans-serif;padding:2rem 1.5rem;max-width:860px;margin:0 auto;color:#1f2937"><h1 style="font-size:1.5rem;font-weight:700;line-height:1.3;margin-bottom:0.75rem">${esc(h1)}</h1><p style="color:#6b7280;line-height:1.6;margin-bottom:0.5rem">${esc(description)}</p>${bodyExtra}</main></div>`;
}

function injectMeta(html, { title, description, url, h1, bodyExtra = "" }) {
  let result = html;

  result = result.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  result = result.replace(
    /<meta name="description" content="[^"]*"/,
    `<meta name="description" content="${escAttr(description)}"`
  );
  result = result.replace(
    /<link rel="canonical" href="[^"]*"/,
    `<link rel="canonical" href="${escAttr(url)}"`
  );
  result = result.replace(
    /<meta property="og:url" content="[^"]*"/,
    `<meta property="og:url" content="${escAttr(url)}"`
  );
  result = result.replace(
    /<meta property="og:title" content="[^"]*"/,
    `<meta property="og:title" content="${escAttr(title)}"`
  );
  result = result.replace(
    /<meta property="og:description" content="[^"]*"/,
    `<meta property="og:description" content="${escAttr(description)}"`
  );
  result = result.replace(
    /<meta property="og:image" content="[^"]*"/,
    `<meta property="og:image" content="${escAttr(DEFAULT_IMAGE)}"`
  );
  result = result.replace(
    /<meta name="twitter:title" content="[^"]*"/,
    `<meta name="twitter:title" content="${escAttr(title)}"`
  );
  result = result.replace(
    /<meta name="twitter:description" content="[^"]*"/,
    `<meta name="twitter:description" content="${escAttr(description)}"`
  );
  result = result.replace(
    /<meta name="twitter:image" content="[^"]*"/,
    `<meta name="twitter:image" content="${escAttr(DEFAULT_IMAGE)}"`
  );

  if (h1) {
    const renderedRoot = buildPrerenderedRoot({ h1, description, bodyExtra });
    result = result.replace(/<div id="root"><\/div>/, renderedRoot);
    result = result.replace(/<div id="root"\s*\/>/, renderedRoot);
  }

  return result;
}

function writeRoute(routePath, html) {
  const outDir = routePath ? path.join(distDir, routePath) : distDir;
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "index.html");
  fs.writeFileSync(outPath, html, "utf8");
  const display = routePath ? `/${routePath}` : "/";
  console.log(`[prerender] ${display} → ${path.relative(distDir, outPath)}`);
}

// ─── API fetch helpers ────────────────────────────────────────────────────────

function fetchJson(url, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), timeoutMs);
    try {
      http.get(url, (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          clearTimeout(timeout);
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(null);
          }
        });
        res.on("error", () => { clearTimeout(timeout); resolve(null); });
      }).on("error", () => { clearTimeout(timeout); resolve(null); });
    } catch {
      clearTimeout(timeout);
      resolve(null);
    }
  });
}

async function prerenderTaskDetail(template, taskId, task) {
  const title = `${task.title ?? "AI 需求"} · ${SITE_NAME}`;
  const description = [
    task.description?.slice(0, 100),
    task.category ? `类别：${task.category}` : null,
  ].filter(Boolean).join(" — ") || `欧雷猫 AI 需求 #${taskId}`;
  const url = `${SITE_URL}/tasks/${taskId}`;
  const html = injectMeta(template, {
    title, description, url,
    h1: task.title ?? `AI 需求 #${taskId}`,
    bodyExtra: task.description ? `<p style="color:#374151;font-size:0.9rem;line-height:1.6">${esc(task.description.slice(0, 200))}</p>` : "",
  });
  writeRoute(`tasks/${taskId}`, html);
}

async function prerenderServiceDetail(template, serviceId, service) {
  const title = `${service.title ?? "AI 服务包"} · ${SITE_NAME}`;
  const description = service.summary?.slice(0, 140) || `欧雷猫 AI 服务包`;
  const url = `${SITE_URL}/services/db-${serviceId}`;
  const html = injectMeta(template, {
    title, description, url,
    h1: service.title ?? `服务包`,
    bodyExtra: service.summary ? `<p style="color:#374151;font-size:0.9rem;line-height:1.6">${esc(service.summary.slice(0, 200))}</p>` : "",
  });
  writeRoute(`services/db-${serviceId}`, html);
}

async function prerenderResourceDetail(template, resourceId, resource) {
  const title = `${resource.title ?? "AI 资源"} · ${SITE_NAME}`;
  const description = resource.summary?.slice(0, 140) || `欧雷猫 AI 资源库`;
  const url = `${SITE_URL}/resources/${resourceId}`;
  const html = injectMeta(template, {
    title, description, url,
    h1: resource.title ?? `资源 #${resourceId}`,
    bodyExtra: resource.summary ? `<p style="color:#374151;font-size:0.9rem;line-height:1.6">${esc(resource.summary.slice(0, 200))}</p>` : "",
  });
  writeRoute(`resources/${resourceId}`, html);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

if (!fs.existsSync(templatePath)) {
  console.error(`[prerender] index.html not found at ${templatePath}. Run 'vite build' first.`);
  process.exit(1);
}

const template = fs.readFileSync(templatePath, "utf8");
let staticCount = 0;

console.log("[prerender] Generating route-specific HTML files...");

for (const route of STATIC_ROUTES) {
  const url = route.path ? `${SITE_URL}/${route.path}` : `${SITE_URL}/`;
  const html = injectMeta(template, { ...route, url });
  writeRoute(route.path, html);
  staticCount++;
}

console.log(`[prerender] ✓ ${staticCount} static routes done.`);

// ─── Optional: fetch API data for detail page prerendering ────────────────────

console.log(`[prerender] Attempting API-driven detail page prerendering from ${API_BASE} ...`);

const [tasks, services, resources] = await Promise.all([
  fetchJson(`${API_BASE}/api/tasks?page=1&limit=${MAX_DETAIL_PAGES}`),
  fetchJson(`${API_BASE}/api/services`),
  fetchJson(`${API_BASE}/api/resources`),
]);

let detailCount = 0;

if (tasks && Array.isArray(tasks.tasks ?? tasks)) {
  const list = (tasks.tasks ?? tasks).slice(0, MAX_DETAIL_PAGES);
  for (const task of list) {
    if (task?.id) {
      await prerenderTaskDetail(template, task.id, task);
      detailCount++;
    }
  }
  console.log(`[prerender] ✓ ${list.length} task detail pages done.`);
} else {
  console.warn("[prerender] ⚠ Could not fetch /api/tasks — task detail pages not prerendered.");
}

if (services && Array.isArray(services)) {
  const list = services.slice(0, MAX_DETAIL_PAGES);
  for (const svc of list) {
    if (svc?.id) {
      await prerenderServiceDetail(template, svc.id, svc);
      detailCount++;
    }
  }
  console.log(`[prerender] ✓ ${list.length} service detail pages done.`);
} else {
  console.warn("[prerender] ⚠ Could not fetch /api/services — service detail pages not prerendered.");
}

if (resources && Array.isArray(resources.resources ?? resources)) {
  const list = (resources.resources ?? resources).slice(0, MAX_DETAIL_PAGES);
  for (const res of list) {
    if (res?.id) {
      await prerenderResourceDetail(template, res.id, res);
      detailCount++;
    }
  }
  console.log(`[prerender] ✓ ${list.length} resource detail pages done.`);
} else {
  console.warn("[prerender] ⚠ Could not fetch /api/resources — resource detail pages not prerendered.");
}

console.log(`[prerender] Done. ${staticCount} static + ${detailCount} detail routes prerendered.`);
