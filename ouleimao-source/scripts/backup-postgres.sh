#!/usr/bin/env bash
# ==============================================================
# AI接单广场 — PostgreSQL 备份脚本
# 使用方式：DATABASE_URL=postgresql://... ./scripts/backup-postgres.sh
# 输出目录：backups/（自动创建）
#
# 安全提示：
#   - 备份文件包含所有数据，请加密后存储到安全位置
#   - 不要将含密码的 DATABASE_URL 输出到日志或屏幕
#   - 定期测试恢复流程，确保备份可用
# ==============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="$PROJECT_ROOT/backups"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="$BACKUP_DIR/postgres_${TIMESTAMP}.dump"

# 检查 DATABASE_URL
if [[ -z "${DATABASE_URL:-}" ]]; then
  # 尝试从 .env.production 读取
  if [[ -f "$PROJECT_ROOT/.env.production" ]]; then
    DATABASE_URL=$(grep '^DATABASE_URL=' "$PROJECT_ROOT/.env.production" | cut -d'=' -f2-)
  fi
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "[ERROR] 未找到 DATABASE_URL，请先设置环境变量或创建 .env.production" >&2
  exit 1
fi

# 检查 pg_dump
if ! command -v pg_dump &>/dev/null; then
  echo "[ERROR] 未找到 pg_dump，请安装 postgresql-client" >&2
  exit 1
fi

# 创建备份目录
mkdir -p "$BACKUP_DIR"

echo "[INFO] 开始备份：$(date '+%Y-%m-%d %H:%M:%S')"
echo "[INFO] 输出文件：$BACKUP_FILE"

# 执行备份（custom 格式，支持并行恢复）
pg_dump "$DATABASE_URL" \
  --format=custom \
  --compress=9 \
  --no-acl \
  --no-owner \
  --file="$BACKUP_FILE"

# 计算文件大小
SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
echo "[OK] 备份完成：$BACKUP_FILE ($SIZE)"
echo ""
echo "提示：恢复命令见 scripts/restore-postgres.sh"
echo "提示：请将备份文件加密后存储到安全位置（阿里云 OSS / 本地加密磁盘）"
