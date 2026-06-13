#!/usr/bin/env bash
# ==============================================================
# AI接单广场 — PostgreSQL 恢复脚本
# 使用方式：
#   DATABASE_URL=postgresql://... ./scripts/restore-postgres.sh backups/postgres_20260101_120000.dump
#
# 安全提示：
#   - 恢复操作会覆盖目标数据库中的现有数据！
#   - 执行前务必确认目标数据库和备份文件正确
#   - 建议恢复到测试库先验证，再操作生产库
#   - 恢复生产库前必须停止或只读挂起应用服务
# ==============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

BACKUP_FILE="${1:-}"

if [[ -z "$BACKUP_FILE" ]]; then
  echo "[ERROR] 请指定备份文件路径，例如："
  echo "  $0 backups/postgres_20260101_120000.dump"
  exit 1
fi

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "[ERROR] 备份文件不存在：$BACKUP_FILE" >&2
  exit 1
fi

# 检查 DATABASE_URL
if [[ -z "${DATABASE_URL:-}" ]]; then
  if [[ -f "$PROJECT_ROOT/.env.production" ]]; then
    DATABASE_URL=$(grep '^DATABASE_URL=' "$PROJECT_ROOT/.env.production" | cut -d'=' -f2-)
  fi
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "[ERROR] 未找到 DATABASE_URL，请先设置环境变量或创建 .env.production" >&2
  exit 1
fi

# 检查 pg_restore
if ! command -v pg_restore &>/dev/null; then
  echo "[ERROR] 未找到 pg_restore，请安装 postgresql-client" >&2
  exit 1
fi

echo ""
echo "==== 警告 ====================================================="
echo " 即将恢复数据库，此操作将覆盖目标库中的数据！"
echo " 备份文件：$BACKUP_FILE"
echo " 目标数据库：$(echo "$DATABASE_URL" | sed 's|://[^:]*:[^@]*@|://***:***@|')"
echo "================================================================"
echo ""
read -r -p "确认恢复？输入 YES 继续（大写）：" CONFIRM

if [[ "$CONFIRM" != "YES" ]]; then
  echo "[ABORT] 用户取消，未执行恢复。"
  exit 0
fi

echo "[INFO] 开始恢复：$(date '+%Y-%m-%d %H:%M:%S')"
echo "[INFO] 备份文件：$BACKUP_FILE"

# 执行恢复
pg_restore "$DATABASE_URL" \
  --clean \
  --if-exists \
  --no-acl \
  --no-owner \
  --single-transaction \
  "$BACKUP_FILE"

echo "[OK] 恢复完成：$(date '+%Y-%m-%d %H:%M:%S')"
echo ""
echo "提示：恢复完成后请重启应用服务，并执行上线检查清单验证功能正常。"
