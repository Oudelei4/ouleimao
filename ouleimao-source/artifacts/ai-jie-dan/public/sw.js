/**
 * 欧雷猫 Service Worker — V7.8-N
 * 策略：
 *   - /api/*            → network only（不拦截，直接放行）
 *   - 敏感页面 navigate → network only（支付/订单/消息/通知/后台/登录/设置/账户）
 *   - 静态资源          → network first, fallback to cache
 *   - 离线 fallback     → /（SPA shell）
 *
 * V7.8-N: 升级缓存版本 v3→v4（清除旧缓存），新增 /my/wallet 为 network-only。
 */

const CACHE_NAME = "ouleimao-shell-v4";
const SHELL_URLS = ["/", "/brand/ouleimao-logo-192.png", "/brand/ouleimao-logo-512.png", "/favicon.svg"];

/**
 * 以下路径的 navigate 请求强制 network-only。
 * 规则：pathname === p  OR  pathname 以 p+"/" 开头  OR  pathname 以 p+"?" 开头
 * 覆盖：支付/订单/消息/通知/后台/登录/设置/order-intents/钱包账户
 */
const NETWORK_ONLY_NAV = [
  "/orders",
  "/order-intents",
  "/my/payment-orders",
  "/my/wallet",
  "/my/settlements",
  "/my/payout-account",
  "/my/deposits",
  "/my/settings",
  "/messages",
  "/notifications",
  "/admin",
  "/login",
  "/register",
];

function matchNetworkOnly(pathname) {
  return NETWORK_ONLY_NAV.some(
    (p) =>
      pathname === p ||
      pathname.startsWith(p + "/") ||
      pathname.startsWith(p + "?")
  );
}

// ─── Install: 预缓存 shell ──────────────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

// ─── Activate: 清理旧缓存 ──────────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ─── Fetch: 路由策略 ────────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. 非同源请求：直接放行
  if (url.origin !== self.location.origin) return;

  // 2. /api/* 请求：不拦截，直接放行（network only by browser default）
  if (url.pathname.startsWith("/api/")) return;

  // 3. navigate 到敏感页面：强制 network only
  //    这保证支付状态、订单状态、消息、通知、后台、登录页、账户页永远不从缓存读取
  if (request.mode === "navigate" && matchNetworkOnly(url.pathname)) {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match("/").then(
          (shell) =>
            shell ||
            new Response("Offline — 请联网后重试", {
              status: 503,
              statusText: "Offline",
            })
        )
      )
    );
    return;
  }

  // 4. 其余静态资源：network first，失败时用缓存（保证 shell 可离线访问）
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && request.method === "GET") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(request).then(
          (cached) =>
            cached ||
            caches.match("/").then(
              (shell) =>
                shell ||
                new Response("Offline — 请联网后重试", {
                  status: 503,
                  statusText: "Offline",
                })
            )
        )
      )
  );
});

// ─── Push: 未来扩展预留（当前不接入任何推送服务）─────────────────────────────
self.addEventListener("push", (event) => {
  const data = event.data?.json?.() ?? {};
  const title = data.title ?? "欧雷猫";
  const options = {
    body: data.body ?? "你有新消息",
    icon: "/brand/ouleimao-logo-192.png",
    badge: "/brand/ouleimao-logo-192.png",
    data: { url: data.url ?? "/" },
    vibrate: [200, 100, 200],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url ?? "/" ;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (
            client.url.includes(self.location.origin) &&
            "focus" in client
          ) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
