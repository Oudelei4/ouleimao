#!/usr/bin/env bash
# ============================================================
# 生产环境变量校验脚本
# AI接单广场 / 欧雷猫 — V7.8-B
#
# 使用方式：
#   chmod +x scripts/check-production-env.sh
#   source .env.production && bash scripts/check-production-env.sh
#
# 退出码：
#   0 = 全部通过
#   1 = 有阻断项未配置
# ============================================================

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RESET='\033[0m'

PASS=0
WARN=0
FAIL=0

check_required() {
  local var="$1"
  local desc="$2"
  local val="${!var:-}"
  if [[ -z "$val" ]]; then
    echo -e "${RED}[FAIL]${RESET} $var — $desc"
    FAIL=$((FAIL + 1))
  else
    echo -e "${GREEN}[OK]${RESET}   $var — $desc"
    PASS=$((PASS + 1))
  fi
}

check_optional() {
  local var="$1"
  local desc="$2"
  local val="${!var:-}"
  if [[ -z "$val" ]]; then
    echo -e "${YELLOW}[WARN]${RESET} $var — $desc（暂缓，不阻断上线）"
    WARN=$((WARN + 1))
  else
    echo -e "${GREEN}[OK]${RESET}   $var — $desc"
    PASS=$((PASS + 1))
  fi
}

check_value() {
  local var="$1"
  local expected="$2"
  local desc="$3"
  local val="${!var:-}"
  if [[ "$val" != "$expected" ]]; then
    echo -e "${YELLOW}[WARN]${RESET} $var=$val — 期望 $expected（$desc）"
    WARN=$((WARN + 1))
  else
    echo -e "${GREEN}[OK]${RESET}   $var=$val — $desc"
    PASS=$((PASS + 1))
  fi
}

check_https() {
  local var="$1"
  local desc="$2"
  local val="${!var:-}"
  if [[ -z "$val" ]]; then
    echo -e "${RED}[FAIL]${RESET} $var — $desc（未配置）"
    FAIL=$((FAIL + 1))
  elif [[ "$val" != https://* ]]; then
    echo -e "${YELLOW}[WARN]${RESET} $var=$val — $desc（建议使用 https://）"
    WARN=$((WARN + 1))
  else
    echo -e "${GREEN}[OK]${RESET}   $var — $desc"
    PASS=$((PASS + 1))
  fi
}

echo ""
echo -e "${BLUE}======================================================${RESET}"
echo -e "${BLUE}  AI接单广场 生产环境变量校验 — V7.8-B${RESET}"
echo -e "${BLUE}======================================================${RESET}"
echo ""

# ── 基础配置 ──────────────────────────────────────────────────
echo -e "${BLUE}【基础配置】${RESET}"
check_https  PUBLIC_BASE_URL        "站点根域名（用于邮件链接、getBaseUrl）"
check_required DATABASE_URL         "PostgreSQL 连接串"
check_required SESSION_SECRET       "会话加密密钥（至少 32 位随机字符串）"
check_value    NODE_ENV "production" "必须为 production"
echo ""

# ── SMTP 邮件 ─────────────────────────────────────────────────
echo -e "${BLUE}【SMTP 邮件（注册验证码 / 交易通知）】${RESET}"
check_required SMTP_HOST            "SMTP 服务器地址（如 smtp.qq.com）"
check_required SMTP_PORT            "SMTP 端口（465 / 587）"
check_required SMTP_USER            "SMTP 用户名（邮箱地址）"
check_required SMTP_PASS            "SMTP 授权码（非登录密码）"
check_required SMTP_FROM            "发件人显示地址（如 noreply@ouleimao.top）"
echo ""

# ── 支付宝 H5（V7.7-B 已接入）──────────────────────────────────
echo -e "${BLUE}【支付宝 H5 支付】${RESET}"
check_required PAYMENT_ENABLED      "支付开关（true=开启真实支付）"
check_required PAYMENT_MODE         "支付模式（production / sandbox）"
check_required ALIPAY_APP_ID        "支付宝应用 AppID"
check_required ALIPAY_PRIVATE_KEY   "支付宝应用私钥（RSA2）"
check_required ALIPAY_PUBLIC_KEY    "支付宝平台公钥（验签用）"
check_required ALIPAY_GATEWAY       "支付宝网关（生产：openapi.alipay.com）"
check_https    ALIPAY_NOTIFY_URL    "支付宝异步通知 URL（必须 HTTPS，指向生产域名）"
check_https    ALIPAY_RETURN_URL    "支付宝同步回调 URL（指向 /orders/pay-result）"
echo ""

# ── 微信支付（暂缓，缺 APP_ID）────────────────────────────────
echo -e "${BLUE}【微信支付（暂缓）】${RESET}"
check_optional WECHAT_PAY_APP_ID    "微信支付 AppID（待获取后接入）"
check_optional WECHAT_PAY_MCH_ID    "微信商户号"
check_optional WECHAT_PAY_API_V3_KEY "微信 APIv3 密钥"
check_optional WECHAT_PAY_PRIVATE_KEY "微信支付私钥"
echo ""

# ── 对象存储 ──────────────────────────────────────────────────
echo -e "${BLUE}【对象存储】${RESET}"
check_required DEFAULT_OBJECT_STORAGE_BUCKET_ID "OSS / Replit 存储 Bucket ID"
echo ""

# ── 安全检查 ──────────────────────────────────────────────────
echo -e "${BLUE}【安全检查】${RESET}"

# SESSION_SECRET 长度检查（>= 32）
SESSION_SECRET_LEN=${#SESSION_SECRET}
if [[ $SESSION_SECRET_LEN -lt 32 ]]; then
  echo -e "${YELLOW}[WARN]${RESET} SESSION_SECRET 长度 ${SESSION_SECRET_LEN} < 32，安全性不足"
  WARN=$((WARN + 1))
else
  echo -e "${GREEN}[OK]${RESET}   SESSION_SECRET 长度 ${SESSION_SECRET_LEN} 位"
  PASS=$((PASS + 1))
fi

# BOOTSTRAP_TOKEN 不应存在于生产
BOOTSTRAP_TOKEN="${BOOTSTRAP_TOKEN:-}"
if [[ -n "$BOOTSTRAP_TOKEN" ]]; then
  echo -e "${YELLOW}[WARN]${RESET} BOOTSTRAP_TOKEN 在生产环境应清空（上线后不需要）"
  WARN=$((WARN + 1))
else
  echo -e "${GREEN}[OK]${RESET}   BOOTSTRAP_TOKEN 未设置（正常）"
  PASS=$((PASS + 1))
fi
echo ""

# ── 汇总 ──────────────────────────────────────────────────────
echo -e "${BLUE}======================================================${RESET}"
echo -e "  通过：${GREEN}${PASS}${RESET}  警告：${YELLOW}${WARN}${RESET}  阻断：${RED}${FAIL}${RESET}"
echo -e "${BLUE}======================================================${RESET}"

if [[ $FAIL -gt 0 ]]; then
  echo -e "${RED}✗ 有 ${FAIL} 项阻断项未配置，不能上线！${RESET}"
  exit 1
elif [[ $WARN -gt 0 ]]; then
  echo -e "${YELLOW}⚠ 有 ${WARN} 项警告，请在上线前确认是否可接受。${RESET}"
  exit 0
else
  echo -e "${GREEN}✓ 全部通过，可以上线。${RESET}"
  exit 0
fi
