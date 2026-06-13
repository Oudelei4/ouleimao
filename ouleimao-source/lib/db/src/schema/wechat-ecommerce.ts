// V8.4-A: 微信平台收付通 — 二级商户进件表
// 独立数据模型，不复用 seller_payout_accounts（那个是 OAuth 绑定，此表是法人资质进件）
import {
  pgTable, serial, text, integer, boolean, timestamp, jsonb, index, unique,
} from "drizzle-orm/pg-core";

// ─── 常量 ────────────────────────────────────────────────────────────────────

export const WECHAT_SUB_MERCHANT_APPLYMENT_STATES = [
  "draft",                    // 草稿，尚未提交
  "pending_submission",       // 待提交（本地校验通过，未调微信接口）
  "checking",                 // 微信资料核实中
  "auditing",                 // 微信人工审核中
  "pending_sign",             // 待签约（审核通过，等法人扫码签约）
  "signed",                   // 已签约，等账户验证
  "pending_account_validation", // 待账户验证
  "approved",                 // 完全审核通过（含签约+账户验证）
  "rejected",                 // 驳回
  "frozen",                   // 二级商户账户冻结
  "cancelled",                // 已注销
] as const;

export type WechatSubMerchantApplymentState =
  typeof WECHAT_SUB_MERCHANT_APPLYMENT_STATES[number];

export const WECHAT_SUB_MERCHANT_SUBJECT_TYPES = [
  "small_micro",     // 小微商户（无营业执照）
  "personal",        // 个人卖家（有条件限制，不等于无执照）
  "individual_biz",  // 个体工商户
  "enterprise",      // 企业
  "other",           // 其他合法主体
] as const;

export type WechatSubMerchantSubjectType =
  typeof WECHAT_SUB_MERCHANT_SUBJECT_TYPES[number];

// ─── 表定义 ──────────────────────────────────────────────────────────────────

export const wechatSubMerchantsTable = pgTable("wechat_sub_merchants", {
  id:           serial("id").primaryKey(),
  userId:       integer("user_id").notNull(),   // 关联 users.id（一个用户只有一条进件）

  // 主体类型
  subjectType:  text("subject_type").notNull().default("individual_biz"),

  // 工商信息（公开字段，可明文）
  businessName: text("business_name"),
  settlementBankName:    text("settlement_bank_name"),
  settlementAccountName: text("settlement_account_name"),

  // ── 敏感字段（必须在写入前加密；此处仅存密文；字段名后缀 _enc） ──────────
  // 当前版本：加密由调用方负责（AES-256-GCM + WECHAT_ECOMMERCE_FIELD_KEY）
  // 绝不在接口响应/日志中返回完整值
  legalNameEnc:          text("legal_name_enc"),         // 法人/经营者姓名
  legalIdNoEnc:          text("legal_id_no_enc"),        // 身份证号
  contactNameEnc:        text("contact_name_enc"),       // 超级管理员姓名
  contactMobileEnc:      text("contact_mobile_enc"),     // 手机号
  settlementAccountEnc:  text("settlement_account_enc"), // 结算银行卡号

  // 草稿表单数据（多步骤表单中间状态，提交后清除敏感字段）
  draftDataJson: jsonb("draft_data_json"),

  // ── 微信申请状态 ──────────────────────────────────────────────────────────
  applymentId:       text("applyment_id"),      // 微信申请单号（接口返回，全局唯一）
  applymentState:    text("applyment_state").notNull().default("draft"),
  applymentStateDesc: text("applyment_state_desc"),

  // ── 签约 ─────────────────────────────────────────────────────────────────
  signState:       text("sign_state").notNull().default("unsigned"), // unsigned | signed
  signUrl:         text("sign_url"),
  signUrlExpireAt: timestamp("sign_url_expire_at", { withTimezone: true }),

  // ── 账户验证 ──────────────────────────────────────────────────────────────
  accountValidationState:    text("account_validation_state"),
  accountValidationDeadline: timestamp("account_validation_deadline", { withTimezone: true }),

  // ── 审核结果 ──────────────────────────────────────────────────────────────
  subMchid:               text("sub_mchid"),       // 微信分配的二级商户号（审核通过后）
  settlementAccountStatus: text("settlement_account_status"), // normal | pending | abnormal
  wechatReviewReason:     text("wechat_review_reason"),       // 驳回原因

  // ── 时间戳 ────────────────────────────────────────────────────────────────
  submittedAt:  timestamp("submitted_at",   { withTimezone: true }),
  approvedAt:   timestamp("approved_at",    { withTimezone: true }),
  rejectedAt:   timestamp("rejected_at",    { withTimezone: true }),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  createdAt:    timestamp("created_at",     { withTimezone: true }).notNull().defaultNow(),
  updatedAt:    timestamp("updated_at",     { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  // 每个用户只能有一条进件记录
  uqUserId:      unique("uq_wechat_sub_merchants_user_id").on(t.userId),
  // sub_mchid 由微信分配，全局唯一（nullable → PG 允许多个 NULL）
  uqSubMchid:    unique("uq_wechat_sub_merchants_sub_mchid").on(t.subMchid),
  // 申请单号唯一（nullable）
  uqApplymentId: unique("uq_wechat_sub_merchants_applyment_id").on(t.applymentId),
  // 按状态查询管理员列表
  idxState:      index("idx_wechat_sub_merchants_state").on(t.applymentState),
}));

export type WechatSubMerchant = typeof wechatSubMerchantsTable.$inferSelect;
export type WechatSubMerchantInsert = typeof wechatSubMerchantsTable.$inferInsert;

// ─── 分账结果常量（配合 payment_orders.profitSharingState） ─────────────────
export const PROFIT_SHARING_STATES = [
  "not_started",  // 尚未发起（默认）
  "pending",      // 已调接口，待处理
  "processing",   // 微信处理中（受理成功，非终态）
  "success",      // 分账成功（查单确认后终态）
  "failed",       // 分账失败（可用同一幂等单号重试）
] as const;

export type ProfitSharingState = typeof PROFIT_SHARING_STATES[number];
