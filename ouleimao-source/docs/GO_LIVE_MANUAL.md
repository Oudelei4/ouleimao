# 正式上线人工操作手册 — 欧雷猫 / AI接单广场

> 版本：V7.8-C  
> 本文档按你实际操作顺序写，不是泛泛教程。  
> 域名：ouleimao.top  
> 联系邮箱：1766058797@qq.com

---

## 零、服务器配置建议（初期小流量）

> 按初期 0–1 阶段（日活 < 500）选配，后续可平滑升配。

| 项目 | 最低配置 | 推荐配置 |
|------|---------|---------|
| CPU | 2 核 | 2 核 |
| 内存 | 4 GB | **4 GB**（Node.js + PostgreSQL 同机） |
| 系统盘 | 40 GB SSD | 60 GB SSD |
| 带宽 | 3 Mbps | **5 Mbps** |
| 系统 | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS |
| 地域 | 华东（上海）| 华东（上海）|
| 月费参考 | ≈ ¥50–80/月 | ≈ ¥80–120/月 |

**常见问题：**

- **宝塔面板**：**不建议**。宝塔会抢占 80/443 并自带一套 Nginx，与手工配置冲突。用命令行更简洁可控。
- **PM2**：**强烈推荐**。开机自启、内存超限重启、日志管理一步到位。
- **PostgreSQL 同机**：初期 OK，日活 500+ 后考虑迁 RDS。同机节省带宽，但内存需 4 GB 以上。

---

## 一、备案等待期可以做的事（域名没批下来之前）

> 在 Replit 环境继续开发和测试，不需要等备案。

### 1.1 服务器购买 & 初始化

```bash
# 购买阿里云轻量应用服务器（Ubuntu 22.04 LTS）
# 安全组端口放行：22 / 80 / 443（内部 8080 不对外）

# SSH 登录后执行：
apt update && apt upgrade -y
apt install -y curl wget git build-essential ufw postgresql nginx

# 防火墙
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable

# 创建应用用户
useradd -m -s /bin/bash appuser
echo "appuser ALL=(ALL) NOPASSWD:/bin/systemctl" >> /etc/sudoers.d/appuser
mkdir -p /home/appuser/logs
```

### 1.2 安装 Node.js 24 + pnpm

```bash
# 以 appuser 身份
su - appuser
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 24 && nvm alias default 24
node -v   # 确认 v24.x

npm install -g pnpm pm2
pnpm -v && pm2 -v
```

### 1.3 准备 PostgreSQL 数据库

```bash
# root 执行
sudo -u postgres psql <<'SQL'
CREATE USER appuser WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
CREATE DATABASE aijiedan OWNER appuser;
GRANT ALL PRIVILEGES ON DATABASE aijiedan TO appuser;
SQL

# 测试连接
psql "postgresql://appuser:CHANGE_ME_STRONG_PASSWORD@localhost/aijiedan" -c "SELECT 1;"
```

### 1.4 准备环境变量模板

在服务器上创建 `/home/appuser/app/.env.production`（不提交到 Git）：

```bash
# 基础配置
NODE_ENV=production
PORT=8080
PUBLIC_BASE_URL=https://ouleimao.top

# 数据库
DATABASE_URL=postgresql://appuser:CHANGE_ME_STRONG_PASSWORD@localhost/aijiedan

# 会话密钥（必须 >= 32 位随机字符串）
SESSION_SECRET=请用 openssl rand -base64 32 生成

# SMTP（QQ 邮箱示例）
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_USER=你的QQ邮箱@qq.com
SMTP_PASS=QQ邮箱授权码（非登录密码）
SMTP_FROM=欧雷猫平台 <你的QQ邮箱@qq.com>

# 支付宝 H5
PAYMENT_ENABLED=true
PAYMENT_MODE=production
ALIPAY_APP_ID=你的AppID
ALIPAY_PRIVATE_KEY=你的RSA2私钥
ALIPAY_PUBLIC_KEY=支付宝平台公钥
ALIPAY_GATEWAY=openapi.alipay.com
ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify
ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result

# 微信支付（暂缓）
# WECHAT_PAY_APP_ID=
# WECHAT_PAY_MCH_ID=

# 对象存储
DEFAULT_OBJECT_STORAGE_BUCKET_ID=你的BucketID
```

### 1.5 准备管理员账号记录

在本地记录：
- 超级管理员用户名 / 邮箱（系统启动后第一个注册的账号通过 bootstrap 接口升级）
- 测试买家账号（用于端到端支付验收）
- 测试卖家账号（用于提方案 / 接单验收）

### 1.6 准备客服邮箱 & 平台规则

- 确认客服邮箱（如 service@ouleimao.top 或转发到 QQ 邮箱）
- 整理平台规则文案（首页公告、使用协议、隐私政策）

---

## 二、备案完成后 — 第一步操作顺序

> 收到"备案审核通过"短信后，按以下顺序操作，预计 3–4 小时完成上线。

---

## 三、服务器准备（备案后）

### 3.1 DNS 解析

登录阿里云 DNS 控制台，添加以下 A 记录：

| 记录类型 | 主机记录 | 记录值 |
|---------|---------|--------|
| A | @ | 服务器公网 IP |
| A | www | 服务器公网 IP |

TTL 设 600（10 分钟加速生效）。验证：

```bash
# 在本地或服务器执行（可能需要等 5–15 分钟）
dig ouleimao.top +short
# 返回正确 IP 才继续
```

### 3.2 克隆代码

```bash
su - appuser
cd /home/appuser
git clone https://github.com/yourorg/aijiedan.git app
cd app

pnpm install --frozen-lockfile
```

### 3.3 构建前端 & 后端

```bash
cd /home/appuser/app

# 后端构建（esbuild，约 1–2 分钟）
NODE_ENV=production pnpm --filter @workspace/api-server run build
# 产物：artifacts/api-server/dist/index.mjs（约 2.8 MB）

# 前端构建（vite，必须提供 PORT 和 BASE_PATH）
# PORT 在静态构建中仅用于 vite.config.ts 语法检查，值随意；BASE_PATH=/ 决定资产路径
PORT=25087 BASE_PATH=/ NODE_ENV=production pnpm --filter @workspace/ai-jie-dan run build
# 产物：artifacts/ai-jie-dan/dist/public/（index.html + assets/ + manifest.json + sw.js）
```

**验证产物：**

```bash
# 后端产物必须存在
ls -lh artifacts/api-server/dist/index.mjs
# 应输出约 2.8 MB

# 前端产物必须存在
ls -lh artifacts/ai-jie-dan/dist/public/index.html
# 应输出约 2 KB（非空）
```

> **V7.8-E1 验收（2026-05-23）：** 上述命令在 Replit 环境真实执行通过。前端 1970 模块、14 秒；后端 esbuild 1617ms。typecheck 全仓 0 错误。

---

## 四、数据库准备

### 4.1 从 Replit 导出数据（如需迁移历史数据）

```bash
# 在 Replit 或本地执行
pg_dump "$DATABASE_URL" -Fc -f backups/replit_export_$(date +%Y%m%d).dump

# 传到服务器
scp backups/replit_export_*.dump appuser@服务器IP:/home/appuser/backups/

# 在服务器恢复
pg_restore -d aijiedan /home/appuser/backups/replit_export_*.dump
```

如全新部署（不迁移数据），跳过此步，直接执行迁移 SQL（第九节）。

---

## 五、环境变量准备

```bash
# 将第 1.4 节的模板填写完整后上传到服务器
# 验证所有变量是否配置正确
cd /home/appuser/app
source .env.production
bash scripts/check-production-env.sh
# 全部 OK / 仅 WARN（微信暂缓）才继续
```

**SESSION_SECRET 生成：**

```bash
openssl rand -base64 32
# 复制输出粘贴到 .env.production 的 SESSION_SECRET
```

---

## 六、Nginx / HTTPS 准备

### 6.1 复制 Nginx 配置

```bash
cp /home/appuser/app/deploy/nginx/ouleimao.conf \
   /etc/nginx/sites-available/aijiedan.conf

# 确认 root 路径正确（默认已填写）
grep "root " /etc/nginx/sites-available/aijiedan.conf
# 应输出：root /home/appuser/app/artifacts/ai-jie-dan/dist/public;

ln -sf /etc/nginx/sites-available/aijiedan.conf /etc/nginx/sites-enabled/
nginx -t   # 必须输出 syntax is ok
```

### 6.2 申请 HTTPS 证书

```bash
apt install -y certbot python3-certbot-nginx

# DNS 已解析到此服务器后才能申请
certbot --nginx -d ouleimao.top -d www.ouleimao.top

# 验证自动续签
certbot renew --dry-run
```

### 6.3 重载 Nginx

```bash
systemctl reload nginx

# 验证 HTTPS
curl -sI https://ouleimao.top | head -5
# 应返回 200 或 redirect
```

---

## 七、支付宝后台回调地址切换

> **这一步必须在域名 DNS 生效 + HTTPS 正常后才做。**

1. 登录 [open.alipay.com](https://open.alipay.com) → 我的应用 → 选择你的手机网站支付应用
2. 点击「设置」→「功能配置」
3. 找到「授权回调地址」，改为：`https://ouleimao.top`
4. 找到「支付通知」或 「异步通知地址」（部分应用在网关配置），确认与 `.env.production` 中的 `ALIPAY_NOTIFY_URL` 一致：`https://ouleimao.top/api/payments/alipay/notify`
5. 保存，等待几分钟生效

**同时更新 `.env.production`（如之前填的是 Replit 域名）：**

```bash
# 确认以下两项已是生产域名
grep ALIPAY_NOTIFY_URL .env.production
# 应输出：ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify

grep ALIPAY_RETURN_URL .env.production
# 应输出：ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result
```

---

## 八、SMTP 邮件检查

```bash
# 在服务器上发一封测试邮件（需 api-server 已启动，见第十节）
curl -s -X POST http://localhost:8080/api/dev/test-email \
  -H "Content-Type: application/json" \
  -d '{"to":"1766058797@qq.com","subject":"上线测试邮件"}'
# 注意：dev 路由仅 NODE_ENV=development 时注册
# 生产环境可直接注册账号，收验证码邮件作为验证
```

**快速验收 SMTP：**
1. 打开 `https://ouleimao.top/register`
2. 输入真实邮箱 → 发送验证码
3. 确认邮件在 60 秒内到达（含 6 位验证码）
4. 检查后台「系统健康」→ Email 项显示「已配置」

---

## 九、数据库迁移执行

> **先备份，再执行，绝不跳过备份步骤。**

```bash
# 步骤 1：备份（生产库）
mkdir -p /home/appuser/backups
pg_dump "$DATABASE_URL" -Fc \
  -f /home/appuser/backups/pre_migration_$(date +%Y%m%d_%H%M%S).dump
ls -lh /home/appuser/backups/   # 确认文件存在且大小合理

# 步骤 2：执行 MIGRATION_V77.md 中的 SQL（逐节粘贴执行）
psql "$DATABASE_URL"
# 在 psql 交互模式中粘贴 MIGRATION_V77.md 各节 SQL

# 步骤 3：验证
psql "$DATABASE_URL" -c "
SELECT table_name FROM information_schema.tables
WHERE table_schema='public'
  AND table_name IN (
    'users','email_verification_codes','order_intents',
    'payment_orders','payment_attempts','uploads_media',
    'circle_comments','clarification_replies',
    'circle_likes','circle_favorites','user_activity_logs',
    'categories'
  )
ORDER BY table_name;
"
# 应返回 12 行
```

---

## 十、启动服务

```bash
cd /home/appuser/app

# 加载环境变量
export $(cat .env.production | grep -v '^#' | grep -v '^$' | xargs)

# 用 PM2 启动
pm2 start ecosystem.config.cjs --env production

# 查看状态（应显示 online）
pm2 status

# 设置开机自启
pm2 startup   # 执行输出的 sudo 命令
pm2 save
```

---

## 十一、健康检查

```bash
# 后端直连（确认端口监听）
curl -s http://localhost:8080/api/healthz
# 应返回 {"status":"ok"} 或类似

# 通过 Nginx 访问（确认反代正常）
curl -s https://ouleimao.top/api/healthz
# 应返回 {"status":"ok"}

# 系统全面健康检查
curl -s https://ouleimao.top/api/system/health | python3 -m json.tool
# 检查 db / email / payment 各项状态

# 查看 PM2 日志（确认无 ERROR）
pm2 logs api-server --lines 30
```

---

## 十二、管理员登录检查

1. 打开 `https://ouleimao.top/admin`
2. 用超级管理员账号登录（首次需通过 `/api/admin/bootstrap` 创建）
3. 检查：
   - 后台首页能正常加载统计数据
   - 「系统管理」→「系统健康」显示 DB/Email/支付状态
   - 用户列表、任务列表能正常查询
   - 分类管理、内容管理能正常打开

---

## 十三、前台用户登录检查

1. 用另一个浏览器（无痕模式）打开 `https://ouleimao.top`
2. 注册新账号 → 收验证码邮件 → 完成注册
3. 登录 → 确认首页正常加载
4. 检查「私信」「我的订单」「个人设置」等页面能正常访问

---

## 十四、发布需求测试

1. 用测试买家账号登录
2. 打开 `https://ouleimao.top/publish`
3. 填写需求标题 / 描述 / 分类 / 预算
4. 提交 → 跳转到需求详情页
5. 确认需求出现在 `https://ouleimao.top/tasks` 大厅

---

## 十五、提交方案测试

1. 换用测试卖家账号登录
2. 打开刚刚发布的需求详情页
3. 点击「投方案」→ 填写报价 / 工期
4. 提交 → 确认买家收到站内通知（后台可查）和邮件通知

---

## 十六、生成订单意向测试

1. 切回测试买家账号
2. 进入需求详情 → 查看方案列表
3. 点击「选择方案」→ 进入「创建订单意向」
4. 双方确认 → 生成待支付的 payment_order
5. 确认订单页面显示「待支付」状态

---

## 十七、1 元支付宝真实支付验收

> **在手机浏览器操作（H5 支付必须在手机端）。**

1. 手机浏览器打开 `https://ouleimao.top`，登录测试买家账号
2. 找到待支付订单（或提前创建一笔 1 元金额的测试订单）
3. 点击「立即支付」→ 跳转到支付宝 H5 收银台
4. 完成支付（可用花呗 / 余额）
5. 支付宝跳回 `https://ouleimao.top/orders/pay-result`
6. 等待 5–10 秒（轮询期），页面显示「支付成功」

**同时在服务器验证 notify 是否命中：**

```bash
# 查看 PM2 日志确认 notify 记录
pm2 logs api-server --lines 50 | grep -i "alipay\|notify\|paid"

# 数据库查验
psql "$DATABASE_URL" -c "
SELECT po.id, po.payment_status, po.escrow_status,
       pa.out_trade_no, pa.status AS attempt_status, pa.paid_at
FROM payment_orders po
JOIN payment_attempts pa ON pa.payment_order_id = po.id
ORDER BY po.id DESC LIMIT 3;
"
# payment_status 应为 paid，escrow_status 应为 not_started
# attempt_status 应为 paid
```

---

## 十八、支付成功后订单状态检查

检查项：
- [ ] `payment_orders.payment_status = paid`
- [ ] `payment_orders.escrow_status = not_started`
- [ ] `payment_attempts.status = paid`（最新一条）
- [ ] 用户侧订单页显示「已付款，等待服务方开始」
- [ ] 买家收到「支付成功」邮件通知（`type=order`）
- [ ] 卖家收到「您有新订单」邮件通知
- [ ] 后台「支付订单」列表能看到该订单

---

## 十九、服务流程验收

1. **服务方开始制作**：卖家在订单页点击「开始制作」
2. **交付**：卖家上传交付物、点击「提交交付」
3. **买家确认**：买家在订单页点击「确认收货」
4. 确认全流程各节点都有邮件 + 站内通知

---

## 二十、邮件通知检查

> 关键事件应触发邮件：

| 事件 | 收件方 | 验收方式 |
|------|--------|---------|
| 注册验证码 | 注册用户 | 步骤十三 |
| 方案投递 | 买家 | 步骤十五 |
| 方案被选中 | 卖家 | 步骤十六 |
| 订单支付成功 | 买卖双方 | 步骤十七 |
| 服务开始 | 买家 | 步骤十九 |
| 交付提交 | 买家 | 步骤十九 |

检查方式：实际走流程，确认邮件到达 `1766058797@qq.com`（测试账号绑定的邮箱）。

---

## 二十一、PWA 手机添加到桌面检查

1. 手机 Chrome 打开 `https://ouleimao.top`
2. 地址栏右侧应出现「添加到主屏幕」提示，或点三点菜单 → 「添加到主屏幕」
3. 桌面出现欧雷猫图标
4. 点击图标 → 独立窗口打开（非浏览器标签）
5. 检查图标是否正确显示（非白底默认图）

> 若 PWA manifest 或图标缺失，先记录问题，不阻断支付验收。

---

## 二十二、出现支付异常时如何立刻止损

**第一时间执行：**

```bash
# 1. 立即关闭支付开关
# 在服务器上修改 .env.production：
# PAYMENT_ENABLED=false
# 然后重启服务
pm2 restart api-server

# 用户侧「支付」按钮将自动变为灰色不可点
# 新的支付请求将被拒绝
```

**随后排查：**

```bash
# 2. 查看最近 notify 日志
pm2 logs api-server --lines 100 | grep -i "notify\|alipay\|ERROR"

# 3. 查看未核对的支付记录
psql "$DATABASE_URL" -c "
SELECT id, out_trade_no, amount_cents, status, created_at
FROM payment_attempts
WHERE status NOT IN ('paid','closed')
  AND created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;
"

# 4. 在支付宝商家后台核对交易流水
# https://openhome.alipay.com/platform/appManage.htm
# 找到对应 out_trade_no，人工确认是否付款

# 5. 如已收款但订单未更新，手动修正数据库（操作前备份！）：
psql "$DATABASE_URL" -c "
UPDATE payment_attempts
SET status='paid', paid_at=NOW()
WHERE out_trade_no='PO{id}-{ts}';

UPDATE payment_orders
SET payment_status='paid', escrow_status='not_started', paid_at=NOW()
WHERE id={order_id};
"
```

**notify 切回 Replit（过渡期回退）：**

```bash
# 在支付宝开放平台将 notify URL 改回 Replit 域名
# 同时更新 .env.production：
# ALIPAY_NOTIFY_URL=https://YOUR_REPLIT_DOMAIN.pike.replit.dev/api/payments/alipay/notify
pm2 restart api-server
```

---

## 二十三、回滚操作

### 情况一：支付异常

```bash
# PAYMENT_ENABLED=false 重启（见二十二节）
# 保留所有 payment_attempts 记录，不删数据
```

### 情况二：服务启动异常

```bash
# 查看进程状态
pm2 status
pm2 logs api-server --lines 50

# 如需回滚代码版本
git log --oneline -10   # 记录当前 commit
git checkout <上一个稳定 COMMIT_HASH>
pnpm --filter @workspace/api-server run build
pm2 restart api-server
```

### 情况三：数据库迁移异常

```bash
# 不删字段，先恢复备份
pg_restore -d aijiedan /home/appuser/backups/pre_migration_*.dump
# 恢复后重启应用
pm2 restart api-server
```

### 情况四：域名 / HTTPS 异常

```bash
# 方案 A：临时切回 Replit
# 在手机或浏览器打开 Replit 上的应用直链，通知用户
# 方案 B：展示维护页
echo '<html><body><h1>维护中，请稍后访问</h1></body></html>' \
  > /var/www/html/index.html
# 临时将 Nginx root 改为 /var/www/html
nginx -t && systemctl reload nginx
```

### 情况五：邮件异常

```bash
# 邮件异常不影响订单主流程
# 用户仍可在站内「通知」页查看所有通知
# 先依赖站内通知，SMTP 修好后补发不是必须的
# 修复方式：检查 SMTP 授权码是否过期，重新生成后更新 SMTP_PASS 并重启
```

> **总原则：出现任何异常，先保留日志，先备份数据，不要清空任何内容。**

---

## 二十四、上线当天 16 项必查清单

| # | 检查项 | 验证命令 / 操作 | 通过标准 |
|---|--------|----------------|---------|
| 1 | 域名解析生效 | `dig ouleimao.top +short` | 返回服务器公网 IP |
| 2 | HTTPS 正常 | `curl -sI https://ouleimao.top` | 200，证书有效 |
| 3 | `/api/healthz` 正常 | `curl -s https://ouleimao.top/api/healthz` | `{"status":"ok"}` |
| 4 | `/api/system/health` 正常 | 见命令 | DB/Email/Payment 均非 error |
| 5 | 管理员可登录 | 浏览器访问 `/admin` | 能进入后台，看到统计数据 |
| 6 | 普通用户可注册/登录 | 无痕模式注册 | 注册成功，能正常登录 |
| 7 | 邮箱验证码可收到 | 注册时发验证码 | 60 秒内收到 6 位验证码 |
| 8 | 支付宝按钮可点 | 进入待支付订单页 | 「立即支付」按钮可点击 |
| 9 | 1 元支付宝付款成功 | 手机端操作支付 | 跳转支付宝完成支付 |
| 10 | notify 命中 | `pm2 logs \| grep paid` | 日志有 `trade_status=TRADE_SUCCESS` |
| 11 | payment_attempt paid | psql 查询 | `attempt_status=paid` |
| 12 | payment_order paid | psql 查询 | `payment_status=paid` |
| 13 | 用户侧状态正确 | 浏览器查看订单 | 显示「已付款，等待服务方开始」 |
| 14 | 不能重复付款 | 再次点支付 | 按钮灰色或提示「已付款」 |
| 15 | 后台能看到订单 | `/admin/payment-orders` | 能查到该笔订单及支付记录 |
| 16 | PWA 图标正常 | 手机添加到桌面 | 桌面显示欧雷猫图标（非白底默认） |

---

## 附录 A：常用命令速查

```bash
# PM2 常用
pm2 status                    # 查看进程状态
pm2 restart api-server        # 重启后端
pm2 logs api-server --lines 50 # 查看最近日志
pm2 monit                     # 实时监控面板

# Nginx 常用
nginx -t                      # 检查配置语法
systemctl reload nginx         # 热重载配置
tail -f /var/log/nginx/aijiedan.access.log  # 实时访问日志
tail -f /var/log/nginx/aijiedan.error.log   # 实时错误日志

# 数据库常用
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM users;"  # 用户数
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM payment_orders WHERE payment_status='paid';"  # 已付款订单数

# 证书续签检查
certbot renew --dry-run

# 环境变量校验
bash /home/appuser/app/scripts/check-production-env.sh
```

---

## 附录 B：备案等待期任务清单

| # | 任务 | 状态 |
|---|------|------|
| 1 | 购买并初始化阿里云服务器 | ⬜ 待做 |
| 2 | 确认安全组端口（22/80/443） | ⬜ 待做 |
| 3 | 安装 Node 24 / pnpm / PM2 / Nginx / PostgreSQL | ⬜ 待做 |
| 4 | 创建 appuser 用户 & 数据库 | ⬜ 待做 |
| 5 | 准备 .env.production 模板（不填密钥，留空） | ⬜ 待做 |
| 6 | 整理管理员账号 & 测试账号 | ⬜ 待做 |
| 7 | 准备 QQ 邮箱 SMTP 授权码 | ⬜ 待做 |
| 8 | 整理平台规则文案（公告 / 协议） | ⬜ 待做 |
| 9 | 准备支付宝真实测试金额（1 元）账号余额 | ⬜ 待做 |
| 10 | 不继续扩复杂功能，保持代码稳定 | ⬜ 持续 |

---

*文档版本：V7.8-E1 | 最后更新：2026-05-23*
