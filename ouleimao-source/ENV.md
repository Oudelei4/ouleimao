# 环境变量与密钥 (ENV)

> AI接单广场 V7.2 · 全部 ENV 与 Secrets 清单

## 1. 必备 Secrets（缺一不可启动）

| 名称 | 用途 | 示例 / 来源 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串 | `postgres://user:pass@host:5432/db?sslmode=require` |
| `SESSION_SECRET` | Cookie 会话签名 | 任意 ≥ 32 位随机字符串 |
| `DEFAULT_OBJECT_STORAGE_BUCKET_ID` | 默认对象存储桶 ID | Replit App Storage 自动注入 |
| `PRIVATE_OBJECT_DIR` | 私有对象目录前缀 | `private/` |
| `PUBLIC_OBJECT_SEARCH_PATHS` | 公开对象搜索路径（逗号分隔） | `public/,uploads/` |

> 在 Replit：Tools → Secrets 添加。在自托管：写到 `.env` 并 `dotenv` 加载。

## 2. 可选 Secrets

| 名称 | 用途 | 缺省行为 |
| --- | --- | --- |
| `BOOTSTRAP_TOKEN` | `/api/admin/bootstrap` 首次启用管理员校验 | 仅 `NODE_ENV=development` 下放行 |
| `NODE_ENV` | 运行模式 | `development`（线上务必设 `production`） |
| `PORT` | api-server 监听端口 | 由 Replit 工作流自动注入；本地默认 8080 |

## 3. 自动注入（Replit 平台变量）

| 名称 | 来源 | 用途 |
| --- | --- | --- |
| `REPL_ID`, `REPL_OWNER`, `REPL_SLUG` | Replit | 调试时打日志 |
| `REPLIT_DOMAINS` | Replit | 当前部署域名（逗号分隔） |
| `REPLIT_DEV_DOMAIN` | Replit | 当前开发域名（用于 `curl` 调试） |
| `REPLIT_EXPO_DEV_DOMAIN` | Replit (Expo) | 仅 Expo artifact 使用 |

无需手动设置，由 Replit runtime 提供。

## 4. 前端环境变量

`@workspace/ai-jie-dan` (Vite) 使用：

| 名称 | 用途 | 示例 |
| --- | --- | --- |
| `VITE_API_BASE` *(可选)* | 强制覆盖 API 前缀 | `https://api.example.com` |
| `BASE_URL` | Vite 自动注入，按 artifact 路径前缀 | `/` 或 `/admin/` |

> 默认走相对路径 `/api/*`，由 :80 代理转发到 api-server，无需配置。

## 5. 数据库 / 对象存储 提供商对照

| 提供商 | DATABASE_URL 形式 | 备注 |
| --- | --- | --- |
| Replit Postgres | 自动注入，无需手填 | 仅 dev/preview，生产建议外部 |
| Neon | `postgres://...neon.tech?sslmode=require` | 推荐，serverless |
| Supabase | `postgres://...supabase.co:5432/postgres` | 同时获得 Storage |
| 阿里云 RDS | 标准 PG URL | 需开 SSL + 白名单 |

| 对象存储 | 配置 | 备注 |
| --- | --- | --- |
| Replit App Storage | 全部 secret 自动注入 | 默认推荐 |
| 自建 MinIO | 修改 `objectStorage.ts` driver | 需自行实现 |

## 6. 安全规范

- **绝不**把 `.env` 提交到 git；`.gitignore` 已忽略。
- `SESSION_SECRET` 上线后**禁止旋转**，否则所有用户会被强制登出（如必须旋转，请提前公告）。
- `DATABASE_URL` 中的密码切勿出现在客户端 bundle、日志、issue 截图中。
- 生产环境务必 `NODE_ENV=production`，否则：
  - cookie `Secure` 标志不会自动开启
  - `/api/system/health` 会返回详细系统信息（信息泄露）

## 7. 本地启动模板（自托管）

```bash
cat > .env <<'EOF'
DATABASE_URL=postgres://localhost:5432/jiedan_dev
SESSION_SECRET=$(openssl rand -hex 32)
DEFAULT_OBJECT_STORAGE_BUCKET_ID=local-dev-bucket
PRIVATE_OBJECT_DIR=private/
PUBLIC_OBJECT_SEARCH_PATHS=public/,uploads/
NODE_ENV=development
EOF

pnpm install
pnpm --filter @workspace/db run push
pnpm --filter @workspace/api-server run dev   # 终端 1
pnpm --filter @workspace/ai-jie-dan run dev   # 终端 2
```

## 8. 健康检查命令

```bash
# 必备 Secrets 是否齐全（管理员登录后）
curl -s -b cookie.txt $REPLIT_DEV_DOMAIN/api/admin/system | jq '.secrets'
# 期望：所有字段为 true
```
