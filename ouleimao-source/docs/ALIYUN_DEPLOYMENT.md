# 阿里云轻量服务器部署文档

> 版本：V7.8-B · 阿里云部署预演版，build/start 均验证通过。
> 本文档为迁移参考，不涉及当前 Replit 环境任何修改。

---

## 一、推荐服务器配置

| 配置项 | 最低 | 推荐 |
|---|---|---|
| CPU | 2 核 | 4 核 |
| 内存 | 4 GB | 8 GB |
| 磁盘 | 40 GB SSD | 100 GB SSD |
| 带宽 | 5 Mbps | 10 Mbps |
| 系统 | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS |
| 地域 | 华东 / 华北（根据用户分布选） | 华东（上海）|

> 数据库建议使用阿里云 RDS PostgreSQL（独立实例），避免与应用争抢内存。
> 对象存储建议使用阿里云 OSS，替换 Replit Object Storage。

---

## 二、Ubuntu 初始化

```bash
# 以 root 身份执行，或加 sudo
apt update && apt upgrade -y
apt install -y curl wget git unzip build-essential ufw

# 创建应用用户（非 root 运行）
useradd -m -s /bin/bash appuser
echo "appuser ALL=(ALL) NOPASSWD:/bin/systemctl" >> /etc/sudoers.d/appuser

# 配置防火墙
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

---

## 三、安装 Node.js（推荐 nvm 管理版本）

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc

nvm install 24
nvm alias default 24
node -v   # 确认 v24.x（项目要求 Node 24）
```

---

## 四、安装 pnpm

```bash
npm install -g pnpm
pnpm -v   # 确认版本
```

---

## 五、安装 Git

```bash
apt install -y git
git --version

# 配置（仅用于 clone，按需修改）
git config --global user.name "deploy"
git config --global user.email "deploy@example.com"
```

---

## 六、安装 PostgreSQL（本机方案，RDS 方案跳过）

```bash
apt install -y postgresql postgresql-contrib
systemctl enable postgresql
systemctl start postgresql

# 创建数据库与用户
sudo -u postgres psql <<'SQL'
CREATE USER appuser WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
CREATE DATABASE aijiedan OWNER appuser;
GRANT ALL PRIVILEGES ON DATABASE aijiedan TO appuser;
SQL
```

> 如使用阿里云 RDS，直接配置 `DATABASE_URL` 指向 RDS 内网地址即可，跳过此步骤。

---

## 七、安装 Nginx

```bash
apt install -y nginx
systemctl enable nginx
systemctl start nginx
```

---

## 八、防火墙端口说明

| 端口 | 用途 | 是否对外 |
|---|---|---|
| 22 | SSH | 仅白名单 IP |
| 80 | HTTP（301 重定向到 HTTPS） | 是 |
| 443 | HTTPS | 是 |
| 8080 | 后端 API（仅 Nginx 内部访问） | 否 |

---

## 九、克隆代码 & 安装依赖

```bash
su - appuser
cd /home/appuser
git clone https://github.com/yourorg/aijiedan.git app
cd app

# 安装所有 workspace 依赖
pnpm install --frozen-lockfile
```

---

## 十、前端构建

```bash
cd /home/appuser/app

# 前端构建需要 PORT 和 BASE_PATH 两个环境变量（vite.config.ts 强制要求）
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/ai-jie-dan run build

# 产物输出到 artifacts/ai-jie-dan/dist/public/
# ── Nginx root 指向此目录 ──────────────────────────────────
# /home/appuser/app/artifacts/ai-jie-dan/dist/public/
```

## 十、-B：后端构建

```bash
cd /home/appuser/app

# 后端编译为 ESM bundle（esbuild，约 2.7 MB）
pnpm --filter @workspace/api-server run build

# 产物：artifacts/api-server/dist/index.mjs
# 启动命令：
NODE_ENV=production PORT=8080 node --enable-source-maps \
  artifacts/api-server/dist/index.mjs
```

## 十、-C：环境变量校验

上线前执行：

```bash
chmod +x scripts/check-production-env.sh
source .env.production
bash scripts/check-production-env.sh
# 全部 OK 或仅有 WARN（微信变量）才允许上线
```

脚本检查 16 个变量，包括：PUBLIC_BASE_URL / DATABASE_URL / SESSION_SECRET /
SMTP 五项 / PAYMENT_ENABLED + MODE / 支付宝六项。微信支付变量标注暂缓不阻断。

---

## 十一、数据库迁移执行顺序（V7.8-B 预演确认）

> **总原则**：先备份 → 再执行 SQL → 再验证 → 再启动服务 → 再做健康检查 → 最后跑 1 元支付宝测试。

### Step 1 — 备份数据库

```bash
pg_dump "$DATABASE_URL" -Fc -f backups/prod_$(date +%Y%m%d_%H%M%S).dump
# 备份文件同时上传 OSS，防止服务器单点丢失
```

### Step 2 — 执行增量迁移 SQL（`docs/MIGRATION_V77.md`）

全部 SQL 均幂等（`IF NOT EXISTS`），可安全重跑，**不删除任何列**。

```bash
# 推荐：逐节执行（方便定位错误）
psql "$DATABASE_URL" <<'SQL'
-- 见 MIGRATION_V77.md 一~十一节，按顺序粘贴执行
SQL

# 或使用 --single-transaction 批量执行（任意一句失败则整体回滚）
psql "$DATABASE_URL" --single-transaction \
  -f <(grep -A9999 '```sql' docs/MIGRATION_V77.md | grep -v '```' )
```

执行顺序（8 项）：

| 顺序 | 表 | 变更内容 |
|------|-----|---------|
| 1 | `users` | email_verified + email 列，邮箱唯一索引 |
| 2 | `email_verification_codes` | 新建表 + 索引 |
| 3 | `order_intents` | cancel_requested_by / reason / at 三列 |
| 4 | `payment_orders` | 新建表（若从早期迁移）+ 唯一索引 |
| 5 | `payment_attempts` | 新建表 + 唯一索引 |
| 6 | `uploads_media` | source_page + moderation_* 列 |
| 7 | `circle_comments` | parent_id + reply_to_user_id 列 |
| 8 | `clarification_replies` | 新建表 |
| 9 | `circle_likes / circle_favorites` | 新建表 + 唯一索引 |
| 10 | `user_activity_logs` | 新建表 |
| 11 | `categories` | is_hidden 列（V7.8-A1）|

### Step 3 — 执行验证 SQL

```bash
psql "$DATABASE_URL" <<'SQL'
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

-- 确认 categories.is_hidden 列
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name='categories' AND column_name='is_hidden';
SQL
```

### Step 4 — 启动服务

```bash
pm2 start ecosystem.config.cjs --env production
pm2 status   # 确认 online
```

### Step 5 — 健康检查

```bash
curl -s http://localhost:8080/api/healthz
curl -s https://ouleimao.top/api/system/health | python3 -m json.tool
```

### Step 6 — 1 元支付宝端到端验收

```bash
# 在手机浏览器打开 https://ouleimao.top，下一笔 1 元订单
# 完成支付后验证：
psql "$DATABASE_URL" -c "
  SELECT po.id, po.payment_status, po.escrow_status,
         pa.status AS attempt_status, pa.out_trade_no
  FROM payment_orders po
  JOIN payment_attempts pa ON pa.payment_order_id = po.id
  ORDER BY po.id DESC LIMIT 3;
"
```

---

## 十一-B：数据库 Schema 推送（Drizzle，仅开发）

```bash
# 首次部署推送 schema（请先备份）
pnpm --filter @workspace/db run push
```

> **警告**：`db push` 在交互式环境下可能卡住（见 users 唯一约束提示）。
> 生产环境推荐使用 `MIGRATION_V77.md` 手动 SQL 代替 `db push`。

### V7.7-B5 新增：payment_attempts 表（手动迁移 SQL）

`drizzle-kit push` 在交互式环境下可能卡住，建议直接执行以下 SQL（幂等，可安全重跑）：

```sql
-- V7.7-B5: 支付尝试流水表
-- 每次向第三方（支付宝）下单都写入一行，outTradeNo 唯一
-- 防止多次点击"继续支付"互相覆盖 outTradeNo，notify/query 通过 outTradeNo 精确命中
CREATE TABLE IF NOT EXISTS payment_attempts (
  id                   SERIAL PRIMARY KEY,
  payment_order_id     INTEGER NOT NULL,
  channel              TEXT NOT NULL DEFAULT 'alipay',
  out_trade_no         TEXT NOT NULL,
  amount_cents         INTEGER NOT NULL,
  status               TEXT NOT NULL DEFAULT 'created',
  -- status 取值：created(已下单未跳转) / pending(已跳转支付宝) /
  --              paid(已付款) / closed(支付宝侧关单) / failed
  pay_url              TEXT,
  third_party_trade_no TEXT,          -- 支付宝 trade_no
  raw_notify           JSONB,         -- 脱敏后的 notify body（无 sign）
  raw_query            JSONB,         -- 最近一次 alipay.trade.query 响应
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at              TIMESTAMPTZ,
  closed_at            TIMESTAMPTZ,
  last_queried_at      TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_attempts_out_trade_no
  ON payment_attempts(out_trade_no);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_order_id
  ON payment_attempts(payment_order_id);
```

> 注：如从 Replit 迁移，需同时将 `payment_attempts` 表的历史数据（含 PO#4 回填记录）导出并导入目标库。

---

## 十二、后端启动

```bash
# 环境变量
cp .env.production.example .env.production
# 编辑 .env.production，填入真实值

# 导出环境变量
export $(cat .env.production | grep -v '^#' | xargs)

# 直接启动（测试用）
pnpm --filter @workspace/api-server run start
```

---

## 十三、PM2 守护进程方案（推荐）

```bash
npm install -g pm2

# 创建日志目录
mkdir -p /home/appuser/logs

# 使用项目根目录的 ecosystem.config.cjs 启动
cd /home/appuser/app
pm2 start ecosystem.config.cjs --env production

# 设置开机自启
pm2 startup
pm2 save

# 查看状态
pm2 status
pm2 logs api-server
pm2 monit
```

> ecosystem.config.cjs 已在项目根目录创建，包含：进程名、启动命令、
> 工作目录、日志路径、内存限制（1G）、自动重启策略。
> 密钥变量不写入此文件，全部从系统 shell 环境继承。
>
> 若需单独启动（不用 ecosystem 文件）：
> ```bash
> NODE_ENV=production PORT=8080 pm2 start \
>   "node --enable-source-maps artifacts/api-server/dist/index.mjs" \
>   --name api-server \
>   --max-memory-restart 1G \
>   --log /home/appuser/logs/api-out.log \
>   --error /home/appuser/logs/api-err.log
> ```

---

## 十四、Nginx 反向代理配置

配置文件已在 `deploy/nginx/ouleimao.conf`，直接复制使用：

```bash
cp deploy/nginx/ouleimao.conf /etc/nginx/sites-available/aijiedan.conf
# server_name 已填好 ouleimao.top www.ouleimao.top，无需修改域名
# 确认 root 路径与实际部署路径一致（默认 /home/appuser/app/artifacts/ai-jie-dan/dist/public）
ln -sf /etc/nginx/sites-available/aijiedan.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

**Nginx 配置要点（已包含在 deploy/nginx/ouleimao.conf）：**
| 项目 | 值 |
|------|-----|
| `server_name` | ouleimao.top www.ouleimao.top |
| HTTP → HTTPS | 301 强跳 |
| 前端 root | /home/appuser/app/artifacts/ai-jie-dan/dist/public |
| `/api/` 反代 | http://127.0.0.1:8080 |
| WebSocket headers | Upgrade + Connection（预留实时消息）|
| 支付宝 notify | 独立 location，proxy_cache off，no-store |
| gzip | on，level 6 |
| client_max_body_size | 50M（媒体上传）|
| 静态资源缓存 | 1y + immutable |
| SPA fallback | try_files → /index.html |

---

## 十五、HTTPS 证书配置（Let's Encrypt）

```bash
apt install -y certbot python3-certbot-nginx

# 申请证书（指向真实域名）
certbot --nginx -d ouleimao.top -d www.ouleimao.top

# 自动续签（certbot 已自动创建 cron，验证一下）
certbot renew --dry-run
```

> 如果域名已备案，也可使用阿里云 SSL 免费证书，下载后手动填写 nginx 配置中：
> ```nginx
> ssl_certificate     /path/to/ouleimao.top.pem;
> ssl_certificate_key /path/to/ouleimao.top.key;
> ```
> certbot 申请的证书路径为 `/etc/letsencrypt/live/ouleimao.top/`（已在 nginx conf 预填）。

---

## 十六、域名解析说明

1. 登录阿里云 DNS 控制台。
2. 添加 A 记录：`@` 和 `www` → 服务器公网 IP。
3. TTL 建议设置为 600（10 分钟），便于切换时快速生效。
4. 生效时间：通常 5–30 分钟，最长 48 小时。

---

## 十七、部署后检查命令

```bash
# 1. 后端健康检查
curl -s http://localhost:8080/api/healthz

# 2. Nginx 状态
systemctl status nginx

# 3. PM2 进程状态
pm2 status

# 4. 数据库连接
psql "$DATABASE_URL" -c "SELECT 1;"

# 5. HTTPS 证书有效期
echo | openssl s_client -connect ouleimao.top:443 2>/dev/null | openssl x509 -noout -dates

# 6. 查看后端日志
pm2 logs api-server --lines 50

# 7. 防火墙状态
ufw status

# 8. API 系统健康（版本 + 支付状态）
curl -s https://ouleimao.top/api/system/health | python3 -m json.tool
```

---

## 十八、V7.8-A 正式域名切换清单（ouleimao.top）

> 从 Replit 迁移到阿里云时，按此顺序操作。

### 1. DNS 解析

| 记录类型 | 主机记录 | 记录值 |
|----------|---------|--------|
| A | @ | 阿里云服务器公网 IP |
| A | www | 阿里云服务器公网 IP |

验证：`dig ouleimao.top` 返回正确 IP。

### 2. 环境变量更新（.env.production）

```bash
PUBLIC_BASE_URL=https://ouleimao.top
ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify
ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result
```

### 3. 支付宝开放平台控制台

- 登录 open.alipay.com → 应用详情 → 手机网站支付
- 「授权回调地址」改为 `https://ouleimao.top`

### 4. Nginx 配置中替换域名

```nginx
server_name ouleimao.top www.ouleimao.top;
```

### 5. HTTPS 证书申请

```bash
certbot --nginx -d ouleimao.top -d www.ouleimao.top
```

### 6. 增量迁移 SQL

```bash
psql "$DATABASE_URL" -f docs/MIGRATION_V77.md --single-transaction
```

### 7. 上线前最终检查

```bash
# 版本确认
curl -s https://ouleimao.top/api/system/health | grep version

# 支付健康状态
curl -s https://ouleimao.top/api/system/health | python3 -c \
  "import json,sys; d=json.load(sys.stdin); print(d['checks']['payment'])"

# notify 端点可达（GET 返回 405 即说明路由注册正常）
curl -I https://ouleimao.top/api/payments/alipay/notify
```
