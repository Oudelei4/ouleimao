# 备份与恢复指南 (BACKUP)

> AI接单广场 V7.2 · 数据保护策略

## 1. 备份范围

| 资产 | 备份方式 | 频率建议 |
| --- | --- | --- |
| PostgreSQL 数据 | `pg_dump` 全量 + WAL 增量 / 托管商内置快照 | **每日 1 次全量** + 持续 WAL（可 PITR） |
| 对象存储（图片/视频） | 桶级版本管理 + 跨区复制 | 开启版本控制即可 |
| 应用代码 | Git 远端仓库 | 每次提交即备份 |
| 部署配置 (`.replit`, `artifact.toml`) | 同上随 git 备份 | — |
| Replit Secrets | 人工导出加密保管 | 改动时手动同步 |

## 2. PostgreSQL 全量备份

### 用 pg_dump（推荐，可移植）

```bash
# 使用项目 DATABASE_URL；输出自定义格式（最快、可并行恢复）
pg_dump "$DATABASE_URL" \
  --format=custom \
  --no-owner --no-privileges \
  --file="backup-$(date +%Y%m%d-%H%M%S).dump"
```

- `--format=custom` 配合 `pg_restore -j 4` 可并行还原。
- 文件保管：本地短期 + 离线对象存储长期（建议加 KMS 加密）。

### 用托管平台快照（Replit / Neon / Supabase）

各家都提供「Point-In-Time Recovery」开关，按平台文档启用即可。
**优势**：增量、低成本；**劣势**：跨厂商迁移困难。两者建议同时启用。

## 3. 对象存储备份

- Replit App Storage / S3-compatible：在桶设置中开启「版本控制 (Versioning)」。
- 跨区复制：勾选「Cross-Region Replication」抵御单 region 故障。
- 误删恢复：用历史版本回滚，无需还原其它对象。

## 4. 备份频率与保留策略

| 类型 | 频率 | 保留 |
| --- | --- | --- |
| 全量 pg_dump | 每日 02:00 UTC | 保留 30 天 |
| WAL 归档 | 持续 | 保留 7 天 |
| 对象存储版本 | 每次写入即生成 | 保留 90 天 |
| 季度归档 | 每季度 1 份 | 保留 1 年（合规） |

## 5. 恢复流程演练

### 场景 A：误删一行业务数据（最常见）

1. 找到误删时刻。
2. 在 staging 实例 `pg_restore` 全量到「误删前 5 分钟」。
3. 从 staging `\copy` 出受影响行 → 导回生产。
4. 写 `audit_logs` 记录人工恢复。

### 场景 B：整库损坏

1. 立即停止应用流量（Replit 切到维护页）。
2. `pg_restore -j 4 backup-xxx.dump` 到新库。
3. 切换 `DATABASE_URL` 到新库，重启 api-server。
4. 跑 `/api/system/health` + `/api/admin/data-governance/stats` 校验。
5. 复盘并补充 `replit.md` 的事故记录。

### 场景 C：对象存储误删图片

- 在桶版本控制中找到删除标记 → Restore previous version。
- 如批量误删，用 `aws s3api list-object-versions --prefix uploads/` 脚本批量恢复。

## 6. 自动化建议

- 用 cron / Replit Scheduled Job 每日跑 `pg_dump`，上传到独立对象存储桶。
- 上传成功后用 webhook 通知运维。
- 失败重试 3 次，仍失败发邮件 + 钉钉报警。

## 7. 备份验证（不可省）

> 没演练过的备份等于没备份。

每月至少 **1 次恢复演练**：
1. 拉取最新备份。
2. 在 staging 全量恢复。
3. 抽样校验：`SELECT count(*) FROM users / tasks / orders / wallets`。
4. 对比与生产差异 < WAL 周期即视为通过。

## 8. 应急通讯

- 故障时第一时间在管理员群通报。
- 创建事故时间线文档 → 录入 `audit_logs` 与 `feedbacks`（便于复盘）。
- 重大事故 24h 内向用户发送 `/notifications` 系统公告。
