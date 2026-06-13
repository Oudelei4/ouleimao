#!/usr/bin/env node
// V7.3.3 路由可达性巡检 — 不引入大依赖，纯 fetch
// 用法：node scripts/audit-routes.mjs [BASE_URL]
// 默认 BASE_URL=http://localhost:80（pnpm workspace 路径代理）

const BASE = process.argv[2] || process.env.BASE_URL || "http://localhost:80";

const FRONT = [
  "/", "/tasks", "/publish", "/one-yuan", "/resources", "/services",
  "/cards", "/creators", "/circle", "/my", "/my/content", "/my/interactions",
  "/my/security", "/my/support", "/messages", "/support", "/support/contact",
  "/creator-boost", "/beta", "/terms", "/privacy", "/rules",
  "/feedback", "/notifications",
];

const ADMIN = [
  "/admin", "/admin/inbox", "/admin/users", "/admin/tasks", "/admin/providers",
  "/admin/resources", "/admin/services", "/admin/posts", "/admin/comments",
  "/admin/media", "/admin/support-tickets", "/admin/creator-boost",
  "/admin/feedbacks", "/admin/reports", "/admin/risk-logs", "/admin/profanity",
  "/admin/data-governance", "/admin/announcements", "/admin/finance",
  "/admin/system", "/admin/audit-logs", "/admin/analytics", "/admin/guide",
];

// 发现 /admin/admin/* 双 admin 路径必须高亮
const DOUBLE_ADMIN = ["/admin/admin/users", "/admin/admin/tasks"];

async function check(path) {
  const url = `${BASE}${path}`;
  try {
    const res = await fetch(url, { redirect: "manual" });
    const status = res.status;
    const body = status >= 200 && status < 300 ? await res.text() : "";
    let result = "OK";
    let issue = "";
    if (status === 404) { result = "404"; issue = "页面不存在"; }
    else if (status >= 500) { result = "5xx"; issue = "服务端错误"; }
    else if (status >= 300 && status < 400) { result = `redirect ${status}`; }
    else if (body.includes("404") && body.includes("page-not-found")) { result = "NotFound"; issue = "渲染了 NotFound 组件"; }
    else if (body.length < 100) { result = "EMPTY"; issue = "响应过短，可能白屏"; }
    return { path, status, result, issue };
  } catch (e) {
    return { path, status: "ERR", result: "FETCH_FAIL", issue: e.message };
  }
}

function fmt(rows) {
  const w = (s, n) => String(s).padEnd(n).slice(0, n);
  console.log(w("route", 38), w("status", 10), w("result", 16), "issue");
  console.log("-".repeat(90));
  for (const r of rows) {
    const flag = r.path.startsWith("/admin/admin/") ? " 🚨" : "";
    console.log(w(r.path + flag, 38), w(r.status, 10), w(r.result, 16), r.issue || "");
  }
}

(async () => {
  console.log(`\n=== 路由巡检 BASE=${BASE} ===\n`);
  console.log("# 前台（未登录）");
  fmt(await Promise.all(FRONT.map(check)));
  console.log("\n# 后台（未登录 → 期望前端渲染登录提示，不应 404）");
  fmt(await Promise.all(ADMIN.map(check)));
  console.log("\n# 双 admin 路径（应被前端 redirect 修正）");
  fmt(await Promise.all(DOUBLE_ADMIN.map(check)));
  console.log("\n说明：所有前端路由由 React Router 客户端渲染，HTTP 层应统一返回 200 + index.html。404 表示后端代理或路由配置有问题。");
})();
