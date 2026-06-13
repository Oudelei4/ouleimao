---
name: ouleimao.top production reachability checks
description: How to run read-only production health checks for the aliyun box, and why live verification fails from the Replit sandbox
---

# ouleimao.top 生产体检（只读）

- 生产服务器是阿里云独立主机（域名 `ouleimao.top`），与 Replit 开发环境**完全分离**。Replit 用 workflow，不用 PM2/Nginx。
- 该主机的 **80/443 端口从 Replit 沙箱探测会超时**（connection timeout，不是 refused/502/默认页）。沙箱本身出网正常（如 baidu 443 可达），所以超时来自目标侧——通常是阿里云安全组未放行、或服务器未监听、或该公网 IP 对沙箱方向不可达。
- **结论：无法从 Replit 远程验证生产的 Nginx 反代 / PM2 进程 / HTTPS 证书 / notify 公网可达性。** 这些只能 SSH 上服务器自查。不要因为连不上就判定「静态占位页」——超时 ≠ 占位页。

**Why:** 多轮支付上线体检会反复要求检查生产域名，但沙箱物理上够不到那台机器，避免每次重复试探后才发现。

**How to apply:** 体检时先 `getent hosts ouleimao.top` 确认 DNS（→ 阿里云 IP），再 curl 一个 known-good 站点证明沙箱出网正常，最后探测目标 80/443。能做的只有：(1) 公网可达性探测；(2) 读仓库内的部署模板；(3) 验证本地 dev 后端代码路径。仓库内的生产模板：`deploy/nginx/ouleimao.conf`（/api/ → 127.0.0.1:8080 反代）、`ecosystem.config.cjs`（PM2 api-server PORT 8080）、`docs/ALIYUN_DEPLOYMENT.md` / `docs/GO_LIVE_MANUAL.md`。
- 本地 dev 后端 notify 自检：`POST {}` 到 `/api/payments/wechat/notify` 返回 503 `微信支付通道未就绪` 即代码健康、仅缺 `WECHAT_PAY_APP_ID`/`WECHAT_PAY_PUBLIC_KEY`；GET 返回 404 是因为该路由仅 POST。
