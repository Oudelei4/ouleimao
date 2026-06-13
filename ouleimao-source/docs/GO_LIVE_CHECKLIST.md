# 上线检查清单

> AI接单广场 — 生产部署前必须逐项核对并打勾，所有项目通过后方可切换正式流量。

---

## 一、域名 & 网络

- [ ] **1. 域名备案已通过**（中国大陆服务器必须）
- [ ] **2. 域名 A 记录已解析到服务器公网 IP**（`dig example.com` 验证）
- [ ] **3. HTTPS 证书正常**（`curl -I https://example.com` 返回 200，证书未过期）
- [ ] **4. HTTP 自动跳转 HTTPS**（`curl -I http://example.com` 返回 301）

---

## 二、安全配置

- [ ] **5. NODE_ENV=production**（`echo $NODE_ENV` 验证；非 production 不得上线）
- [ ] **6. Cookie secure 已启用**（生产环境 session cookie 必须带 `Secure` 标志）
- [ ] **7. SESSION_SECRET 已替换为生产独立随机值**（不得使用默认值或测试值）
- [ ] **8. BOOTSTRAP_TOKEN 已删除或置空**（上线后不应存在此变量）
- [ ] **9. .env.production 已加入 .gitignore，未提交到 Git**

---

## 三、数据库

- [ ] **10. 数据库已完整备份**（执行 `scripts/backup-postgres.sh` 并保存副本）
- [ ] **11. Schema 已推送到生产库**（`pnpm --filter @workspace/db run push` 已执行）
- [ ] **12. 数据库连接正常**（`psql "$DATABASE_URL" -c "SELECT 1;"` 返回 1）

---

## 四、存储

- [ ] **13. 对象存储已配置**（`DEFAULT_OBJECT_STORAGE_BUCKET_ID` 已填写有效值）
- [ ] **14. 上传功能测试通过**（上传一张图片，返回可访问 URL）

---

## 五、权限验证

- [ ] **15. 管理员账号可正常登录后台 `/admin`**
- [ ] **16. 普通用户访问 `/admin` 返回 403 或跳转到首页**
- [ ] **17. `/api/admin/*` 接口未登录返回 401**

---

## 六、核心功能冒烟测试

- [ ] **18. 普通用户注册 & 登录正常**
- [ ] **19. 发布需求（`/publish`）功能正常**
- [ ] **20. 私聊会话（`/messages`）功能正常**
- [ ] **21. 投方案 & 报价 & 生成订单意向流程正常**
- [ ] **22. 举报 & 仲裁提交正常**（`/my/reports` 有记录）
- [ ] **23. 后台举报管理（`/admin/reports`）可查看 & 处理**

---

## 七、支付状态（V7.7-B：支付宝 H5 真实接入）

- [ ] **24. PAYMENT_ENABLED=true**（支付宝 H5 真实接入已完成，生产环境应为 true）
- [ ] **25. PAYMENT_MODE=production**
- [ ] **26. ALIPAY_NOTIFY_URL 已改为正式域名**（`https://ouleimao.top/api/payments/alipay/notify`）
- [ ] **27. ALIPAY_RETURN_URL 已改为正式域名**（`https://ouleimao.top/orders/pay-result`）
- [ ] **28. 支付宝开放平台控制台已同步更新回调地址**（与上两条一致）
- [ ] **29. 1 元真实支付端到端验收通过**（下单 → 跳转 → 支付 → notify 命中 → payment_attempt paid → payment_order paid → 用户侧显示正确）
- [ ] **30. PUBLIC_BASE_URL 已配置**（`https://ouleimao.top`，用于邮件链接正确指向正式域名）

---

## 八、监控 & 日志

- [ ] **31. PM2 进程正常运行**（`pm2 status` 所有进程 online）
- [ ] **32. 后端日志正常输出**（`pm2 logs api-server --lines 20`，无 ERROR）
- [ ] **33. Nginx access log 正常**（`tail /var/log/nginx/aijiedan.access.log`）

---

## 九、回滚方案

- [ ] **34. 回滚方案已阅读并准备好**（见 `docs/ROLLBACK.md`）
- [ ] **35. 数据库备份副本存储在服务器之外（OSS / 本地）**
- [ ] **36. 旧版代码 commit hash 已记录**，可一键 `git checkout <hash>` 回滚

---

## 十、增量迁移 SQL（V7.6–V7.7）

- [ ] **37. 已执行 `docs/MIGRATION_V77.md` 中全部 SQL**（幂等，可安全重跑）
- [ ] **38. 执行后确认各表 `\d <tablename>` 字段与 schema 一致**

---

**全部 ✅ 后，方可切换正式流量。**
