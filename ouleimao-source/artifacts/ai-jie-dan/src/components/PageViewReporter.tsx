import { useEffect } from "react";
import { useLocation } from "wouter";

const STORAGE_KEY = "ai_jd_visitor_id";
const THROTTLE_KEY = "ai_jd_pv_last";

function getVisitorId(): string {
  try {
    let v = localStorage.getItem(STORAGE_KEY);
    if (!v) {
      v = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(STORAGE_KEY, v);
    }
    return v;
  } catch {
    return "anon_" + Date.now();
  }
}

export function PageViewReporter() {
  const [path] = useLocation();
  useEffect(() => {
    try {
      // 客户端节流：每个 path 在 3s 内只上报一次
      const key = `${THROTTLE_KEY}:${path}`;
      const now = Date.now();
      const last = parseInt(sessionStorage.getItem(key) ?? "0", 10);
      if (now - last < 3000) return;
      sessionStorage.setItem(key, String(now));
      const body = JSON.stringify({
        visitorId: getVisitorId(),
        path,
        referrer: document.referrer || null,
      });
      // fire-and-forget；keepalive 保证页面跳转时也能发送
      fetch("/api/analytics/page-view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body,
        keepalive: true,
      }).catch(() => { /* 不影响用户使用 */ });
    } catch { /* swallow */ }
  }, [path]);
  return null;
}
