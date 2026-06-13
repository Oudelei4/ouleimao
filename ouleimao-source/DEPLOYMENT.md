# 部署指南 (DEPLOYMENT)

> AI接单广场 V7.2 · 内测候选版部署手册

## 1. 架构总览

```
[ Replit 路径代理 :80 ]
        ├─ /api/*  → @workspace/api-server (Express 5 + Drizzle)
        └─ /*      → @workspace/ai-jie-dan (React + Vite SPA)

PostgreSQL (DATABASE_URL)  ◀───── 所有读写
对象存储 (DEFAULT_OBJECT_STORAGE_BUCKET_ID) ◀── 图片 / 视频 / 头像
```

- monorepo: pnpm workspaces，三个 artifact (`api-server` / `ai-jie-dan` / `mockup-sandbox`)
- Node.js 24 · TypeScript 5.9 · esbuild 打包后端 · Vite 打包前端
- 所有跨 artifact 通信走 :80 代理；服务自身不直接互访端口

## 2. 环境前置

| 必备 | 说明 |
| --- | --- |
| Node.js 24 + pnpm | 安装与构建工具链 |
| PostgreSQL 实例 | Replit 内置 DB 或外部 RDS / Neon / Supabase |
| 对象存储桶 | 图片/视频上传，必须可公开读 |

环境变量见 [`ENV.md`](./ENV.md)。

## 3. 首次部署步骤

```bash
# 1. 安装依赖
pnpm install

# 2. 推送 schema 到生产 DB（开发期专用，正式生产建议改用 migrations）
pnpm --filter @workspace/db run push

# 3. 生成 OpenAPI 客户端（如有 spec 变更）
pnpm --filter @workspace/api-spec run codegen

# 4. 类型检查
pnpm run typecheck

# 5. 通过 Replit Deploy 按钮发布
#    · 点击右上角 Publish → Autoscale Deployment
#    · Build Command: pnpm install && pnpm run build
#    · Run Command:   pnpm --filter @workspace/api-server start （由 artifact.toml 自动接管）
```

## 4. 域名与 HTTPS

- Replit 会自动签发 `*.replit.app` HTTPS 证书。
- 自定义域名：Settings → Domains → Add Custom Domain，按 DNS 提示配置 CNAME。

## 5. 创始人首次登录

1. 打开 `/admin/login`，输入种子管理员账号 `admin / admin123`。
2. **立刻去 `/my/security` 修改密码**。
3. 进入 `/admin/dashboard` 查看「内测运营清单」与系统健康卡。
4. 如需新增管理员，访问 `/api/admin/bootstrap`（仅在开发期或首次启用时可用）。

## 6. 上线前清理 mock 数据

进入 `/admin/data-governance`：

1. 看顶部统计区，了解 10 张主表的「真实/官方示例/演示/已隐藏」分布。
2. 点击「一键隐藏 [内测演示] 数据」（推荐第一步，软隐藏 tasks + submissions）。
3. 验证前台 `/` `/tasks` 等页面看不到演示内容。
4. 如确认无误，再进危险区输入 `DELETE MOCK DATA` 物理删除。

> ⚠️ 官方示例（`is_official_example = true`）+ 真实用户内容 永远不会被该页操作。

## 7. 部署后健康检查

| 端点 | 期望 |
| --- | --- |
| `GET /api/system/health` | `{ ok: true }` |
| `GET /api/admin/system` | 200，`version: V7.2`、`secrets.DATABASE_URL: true` |
| `GET /` | SPA 首页正常 |
| 管理员登录 → `/admin` | 8 张统计卡 + 顶部待处理区 |

## 8. 回滚策略

- 应用层：Replit Deployments → 选历史版本 Rollback。
- 数据库：`pg_dump` 全量备份 + Point-In-Time 恢复，详见 [`BACKUP.md`](./BACKUP.md)。

## 9. 上线 Checklist

- [ ] `pnpm run typecheck` 全绿
- [ ] `.env` / Replit Secrets 全部就位（见 ENV.md）
- [ ] 创始人密码已修改、`admin123` 已废弃
- [ ] mock 数据已隐藏或清理
- [ ] 备份策略已配置 (BACKUP.md)
- [ ] `/api/system/health` 200
- [ ] 至少完成一次完整下单流程：发布 → 接单 → 私信 → 意向单 → 取消
