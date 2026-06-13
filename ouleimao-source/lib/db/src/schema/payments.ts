import { pgTable, serial, text, integer, boolean, timestamp, jsonb, uniqueIndex, unique, index } from "drizzle-orm/pg-core";

export const paymentOrdersTable = pgTable("payment_orders", {
  id: serial("id").primaryKey(),
  orderIntentId: integer("order_intent_id"),
  conversationId: integer("conversation_id"),
  sourceMessageId: integer("source_message_id"),
  sourceType: text("source_type").notNull().default("quote"),
  buyerId: integer("buyer_id").notNull(),
  providerId: integer("provider_id").notNull(),
  taskId: integer("task_id"),
  title: text("title").notNull(),
  amountCents: integer("amount_cents").notNull(),
  platformFeeCents: integer("platform_fee_cents").notNull().default(0),
  providerAmountCents: integer("provider_amount_cents").notNull().default(0),
  currency: text("currency").notNull().default("CNY"),
  paymentStatus: text("payment_status").notNull().default("unpaid"),
  escrowStatus: text("escrow_status").notNull().default("not_started"),
  settlementStatus: text("settlement_status").notNull().default("not_started"),
  refundStatus: text("refund_status").notNull().default("none"),
  paymentChannel: text("payment_channel").notNull().default("none"),
  isMockPayment: boolean("is_mock_payment").notNull().default(false),
  tradeNo: text("trade_no"),
  outTradeNo: text("out_trade_no"),
  providerTradeNo: text("provider_trade_no"),
  deliverables: text("deliverables").notNull().default(""),
  deadlineNote: text("deadline_note").notNull().default(""),
  revisionsNote: text("revisions_note").notNull().default(""),
  payloadSnapshot: jsonb("payload_snapshot"),
  refundReason: text("refund_reason"),
  refundDetail: text("refund_detail"),
  refundEvidenceMediaIds: integer("refund_evidence_media_ids").array().notNull().default([]),
  adminNote: text("admin_note"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  deliveryDeadlineAt: timestamp("delivery_deadline_at", { withTimezone: true }),
  confirmDeadlineAt: timestamp("confirm_deadline_at", { withTimezone: true }),
  autoConfirmedAt: timestamp("auto_confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // ── V8.4-A: 支付架构模式字段（nullable ecommerce 专属；direct 模式下均为 null/默认值） ──
  // platformMode: "direct"（普通直连）| "ecommerce"（平台收付通）
  platformMode:             text("platform_mode").notNull().default("direct"),
  combineOutTradeNo:        text("combine_out_trade_no"),      // 合单商户订单号
  combineTransactionId:     text("combine_transaction_id"),    // 合单微信支付订单号
  subOutTradeNo:            text("sub_out_trade_no"),          // 子单商户订单号
  ecomSubMchid:             text("ecom_sub_mchid"),           // 二级商户号（快照）
  wechatTransactionId:      text("wechat_transaction_id"),     // 子单微信交易号
  profitSharingRequired:    boolean("profit_sharing_required").notNull().default(false),
  frozenAmountCents:        integer("frozen_amount_cents"),    // 冻结金额（分）
  platformCommissionCents:  integer("platform_commission_cents"), // 平台佣金快照（分，下单时锁定）
  sellerNetAmountCents:     integer("seller_net_amount_cents"), // 服务方净收入快照（分）
  profitSharingOutOrderNo:  text("profit_sharing_out_order_no"), // 分账幂等单号
  profitSharingState:       text("profit_sharing_state").notNull().default("not_started"),
  profitSharingCompletedAt: timestamp("profit_sharing_completed_at", { withTimezone: true }),
  fundsUnfrozenAt:          timestamp("funds_unfrozen_at", { withTimezone: true }),
}, (t) => ({
  // 线上 DB 为 UNIQUE 约束（非 uniqueIndex），schema 必须用 unique() 对齐，
  // 否则下次 db push 时 drizzle-kit 会尝试 drop 约束改建索引（破坏性变更）。
  uqSourceMessageId: unique("uq_payment_orders_source_message_id").on(t.sourceMessageId),
  idxPlatformMode:   index("idx_payment_orders_platform_mode").on(t.platformMode),
}));

export type PaymentOrder = typeof paymentOrdersTable.$inferSelect;

export const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "cancelled", "refunded"] as const;
export const ESCROW_STATUSES = ["not_started", "holding", "working", "delivered", "released", "disputed", "refunded"] as const;
export const SETTLEMENT_STATUSES = ["not_started", "pending", "settled", "failed"] as const;
export const REFUND_STATUSES = ["none", "requested", "approved", "rejected", "refunded"] as const;
export const PAYMENT_CHANNELS = ["none", "wechat", "alipay", "manual", "mock"] as const;

// ──────────────────────────────────────────────────────────────────────────────
// V7.7-B5: payment_attempts — 每次向第三方下单都记录一条，outTradeNo 唯一
// 目的：防止多次下单时互相覆盖 outTradeNo，notify/query 通过 outTradeNo 精确命中
// ──────────────────────────────────────────────────────────────────────────────
export const paymentAttemptsTable = pgTable("payment_attempts", {
  id:              serial("id").primaryKey(),
  paymentOrderId:  integer("payment_order_id").notNull(),
  channel:         text("channel").notNull().default("alipay"),
  outTradeNo:      text("out_trade_no").notNull(),
  amountCents:     integer("amount_cents").notNull(),
  // status: created(已下单未跳转) / pending(已跳转) / paid(已付款) / closed(支付宝侧关单) / failed
  status:          text("status").notNull().default("created"),
  payUrl:          text("pay_url"),
  thirdPartyTradeNo: text("third_party_trade_no"),   // 支付宝 trade_no
  rawNotify:       jsonb("raw_notify"),              // 脱敏后的 notify body（无 sign）
  rawQuery:        jsonb("raw_query"),               // 最近一次 alipay.trade.query 响应
  createdAt:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt:          timestamp("paid_at",    { withTimezone: true }),
  closedAt:        timestamp("closed_at",  { withTimezone: true }),
  lastQueriedAt:   timestamp("last_queried_at", { withTimezone: true }),
}, (t) => ({
  uqOutTradeNo:   uniqueIndex("uq_payment_attempts_out_trade_no").on(t.outTradeNo),
  idxOrderId:     index("idx_payment_attempts_order_id").on(t.paymentOrderId),
}));

export type PaymentAttempt = typeof paymentAttemptsTable.$inferSelect;

// ─── seller_payout_accounts ────────────────────────────────────────────────────
export const sellerPayoutAccountsTable = pgTable("seller_payout_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  payoutType: text("payout_type").notNull(), // "alipay" | "wechat"
  account: text("account").notNull(),
  realName: text("real_name").notNull(),
  phone: text("phone"),
  status: text("status").notNull().default("unbound"), // unbound | pending | verified | abnormal
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  rejectedReason: text("rejected_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // V8.0-B: OAuth 授权绑定字段
  oauthProvider:   text("oauth_provider").notNull().default("manual"), // "manual" | "alipay" | "wechat"
  providerUserId:  text("provider_user_id"),
  providerOpenId:  text("provider_open_id"),
  providerUnionId: text("provider_union_id"),
  accessTokenEnc:  text("access_token_enc"),
  refreshTokenEnc: text("refresh_token_enc"),
  tokenExpiresAt:  timestamp("token_expires_at",  { withTimezone: true }),
  refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }),
  oauthAuthedAt:   timestamp("oauth_authed_at",   { withTimezone: true }),
  reauthRequired:  boolean("reauth_required").notNull().default(false),
}, (t) => ({
  idxUserId: index("idx_payout_accounts_user_id").on(t.userId),
}));

export type SellerPayoutAccount = typeof sellerPayoutAccountsTable.$inferSelect;

// ─── settlements ───────────────────────────────────────────────────────────────
export const settlementsTable = pgTable("settlements", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  sellerId: integer("seller_id").notNull(),
  buyerId: integer("buyer_id").notNull(),
  grossAmount: integer("gross_amount").notNull(),       // cents
  platformFee: integer("platform_fee").notNull().default(0), // cents
  payoutAmount: integer("payout_amount").notNull(),     // cents (gross - fee)
  payoutType: text("payout_type"),                      // "alipay" | "wechat" | null
  payoutAccountId: integer("payout_account_id"),
  status: text("status").notNull().default("not_ready"), // not_ready | pending | processing | paid | failed | held | cancelled
  failReason: text("fail_reason"),
  retryCount: integer("retry_count").notNull().default(0),
  adminNote: text("admin_note"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  idxOrderId: index("idx_settlements_order_id").on(t.orderId),
  idxSellerId: index("idx_settlements_seller_id").on(t.sellerId),
}));

export type Settlement = typeof settlementsTable.$inferSelect;

export const SETTLEMENT_STATUS_VALUES = ["not_ready", "pending", "processing", "paid", "failed", "held", "cancelled"] as const;
export const PAYOUT_TYPE_VALUES = ["alipay", "wechat"] as const;

// ─── provider_deposits ─────────────────────────────────────────────────────────
export const providerDepositsTable = pgTable("provider_deposits", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  depositType: text("deposit_type").notNull().default("base"), // base | task
  taskId: integer("task_id"),
  // V8.1-D2: 关联字段
  applicationId: integer("application_id"),
  orderIntentId: integer("order_intent_id"),
  paymentOrderId: integer("payment_order_id"),
  amountCents: integer("amount_cents").notNull().default(0),
  status: text("status").notNull().default("not_paid"),
  // status 枚举语义：
  //   not_paid  — 已生成待缴记录，服务方尚未缴纳
  //   pending   — 缴纳流程中（支付发起但未确认）
  //   held      — 已缴纳，处于履约保障锁定状态
  //   released  — 订单完成后退还给服务方
  //   forfeited — 【唯一合法触发条件】已缴纳（held）后，经后台仲裁裁决扣除；
  //               绝不允许 not_paid / pending 直接进入 forfeited；
  //               超时未缴只应展示"已超时未缴"，不写 forfeited
  paidAt: timestamp("paid_at", { withTimezone: true }),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  forfeitedAt: timestamp("forfeited_at", { withTimezone: true }),
  forfeitReason: text("forfeit_reason"),
  // V8.1-D2: 缴纳截止时间 / 过期字段
  payDeadlineAt: timestamp("pay_deadline_at", { withTimezone: true }),
  expiredAt: timestamp("expired_at", { withTimezone: true }),
  expireReason: text("expire_reason"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  idxUserId: index("idx_provider_deposits_user_id").on(t.userId),
}));

export type ProviderDeposit = typeof providerDepositsTable.$inferSelect;

export const PROVIDER_DEPOSIT_STATUS_VALUES = ["not_paid", "pending", "held", "released", "forfeited"] as const;
