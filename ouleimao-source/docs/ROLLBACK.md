# 回滚方案

> AI接单广场 — 生产环境回滚操作手册
> 任何回滚操作前请先备份当前状态。

---

## 一、什么时候必须回滚

以下情况必须立即评估回滚：

1. 部署后核心功能（登录/发布/私聊/订单）连续报错
2. 数据库 Schema 推送导致查询失败
3. 安全漏洞被利用，需紧急下线当前版本
4. 前端白屏，JS 构建产物异常
5. 性能急剧下降，PM2 进程反复崩溃
6. 上线检查清单中有关键项未通过

---

## 二、回滚前必须备份什么

```bash
# 1. 备份当前数据库
DATABASE_URL=postgresql://... ./scripts/backup-postgres.sh

# 2. 记录当前 Git commit
git log --oneline -5

# 3. 备份当前 .env.production
cp .env.production .env.production.bak_$(date +%Y%m%d_%H%M%S)

# 4. 记录当前 Nginx 配置
cp /etc/nginx/sites-available/aijiedan.conf \
   /etc/nginx/sites-available/aijiedan.conf.bak_$(date +%Y%m%d_%H%M%S)
```

---

## 三、代码回滚

```bash
# 查看最近提交记录，确认回滚目标 commit
git log --oneline -10

# 切换到上一个稳定版本（替换 COMMIT_HASH）
git checkout COMMIT_HASH

# 重新安装依赖（如有变化）
pnpm install --frozen-lockfile

# 重新构建前端
pnpm --filter @workspace/ai-jie-dan run build

# 重启后端服务
pm2 restart api-server

# 重载 Nginx
nginx -t && systemctl reload nginx
```

---

## 四、数据库恢复

```bash
# 使用备份文件恢复（会覆盖现有数据，请谨慎）
DATABASE_URL=postgresql://... ./scripts/restore-postgres.sh \
  backups/postgres_20260101_120000.dump

# 恢复完成后重启应用
pm2 restart api-server
```

> **强烈建议**：先恢复到测试数据库验证，再操作生产库。

---

## 五、Nginx 回滚

```bash
# 恢复备份配置
cp /etc/nginx/sites-available/aijiedan.conf.bak_20260101_120000 \
   /etc/nginx/sites-available/aijiedan.conf

# 验证配置语法
nginx -t

# 重载
systemctl reload nginx
```

---

## 六、环境变量回滚

```bash
# 恢复旧版环境变量（从备份文件）
cp .env.production.bak_20260101_120000 .env.production

# 重启应用使新配置生效
pm2 restart api-server
```

---

## 七、域名回切

如果已切换到新域名/服务器，需要回切到旧环境：

1. 登录阿里云 DNS 控制台
2. 将 A 记录改回旧服务器 IP
3. TTL 设为 600（10 分钟）加速生效
4. 等待 DNS 传播（5–30 分钟）
5. 验证：`curl -s https://example.com/api/healthz`
6. 如仍有用户访问新服务器，检查 CDN / 缓存是否需要清除

---

## 八、回滚后验证

回滚操作完成后，必须重新执行上线检查清单（`docs/GO_LIVE_CHECKLIST.md`）中的关键项：

- [ ] HTTPS 正常
- [ ] 管理员可登录后台
- [ ] 普通用户注册 & 登录正常
- [ ] 核心功能冒烟测试通过
- [ ] PM2 进程 online
- [ ] 日志无 ERROR

---

## 九、支付回滚（V7.7-B 支付宝 H5 接入后专项）

支付异常时，第一优先级是**关闭支付开关**，防止资金继续流入但订单状态未更新。

```bash
# 1. 立即关闭支付（修改环境变量后重启）
export PAYMENT_ENABLED=false
pm2 restart api-server

# 2. 通知用户：页面支付按钮会自动变为 disabled（前端已做 PAYMENT_ENABLED 守卫）

# 3. 支付宝后台：https://open.alipay.com → 我的应用 → 手机网站支付
#    如需完全禁用，可在支付宝开放平台暂停应用

# 4. 保留 payment_attempts 表记录，用于人工核对（不能删！）
#    查看未完成的支付记录：
psql "$DATABASE_URL" -c "
  SELECT id, out_trade_no, amount_cents, status, created_at
  FROM payment_attempts
  WHERE status NOT IN ('paid','closed')
  ORDER BY created_at DESC LIMIT 20;
"

# 5. 查看支付宝后台交易记录，与 payment_attempts 人工核对
#    https://openhome.alipay.com/platform/appManage.htm

# 6. 如仍有域名指向 Replit（切换过渡期）：
#    将 ALIPAY_NOTIFY_URL 切回 Replit 域名
#    export ALIPAY_NOTIFY_URL=https://YOUR_REPLIT_DOMAIN/api/payments/alipay/notify
#    pm2 restart api-server
```

> **数据库只做向前兼容**：payment_attempts / payment_orders 表不轻易 DROP 列，
> 新增字段用 `ADD COLUMN IF NOT EXISTS` 幂等 SQL，回滚时不删除已有字段。

---

## 十、联系方式 & 紧急升级

> 请在 `.env.production` 中补充以下注释：
> `# 紧急联系：技术负责人 @xxx，电话 / 微信`
