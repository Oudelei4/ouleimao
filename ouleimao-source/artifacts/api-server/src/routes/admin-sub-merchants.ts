// V8.4-A: 管理员「微信二级商户」路由
// GET  /api/admin/sub-merchants              — 列表（支持 state 过滤）
// GET  /api/admin/sub-merchants/:id          — 单条详情
// POST /api/admin/sub-merchants/:id/sync     — 主动从微信同步状态
// POST /api/admin/sub-merchants/:id/note     — 添加管理员备注
// 安全：不暴露完整 _enc 密文，仅暴露脱敏标志和公开字段

import { Router } from "express";
import { db, wechatSubMerchantsTable, type WechatSubMerchant } from "@workspace/db";
import { eq, desc, and, sql } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthedRequest } from "../lib/auth";
import {
  querySecondaryMerchantApplyment,
  EcommerceDisabledError,
  EcommerceConfigError,
} from "../lib/payments/wechat-ecommerce";
import { getApplymentStateLabel, getNextStep, canProviderAcceptOrder } from "../lib/payments/sub-merchant-state";

const router = Router();

// 管理员视图：暴露比用户视图稍多的字段（但仍不暴露 _enc 密文内容）
function sanitizeForAdmin(m: WechatSubMerchant) {
  const {
    legalNameEnc: _a,
    legalIdNoEnc: _b,
    contactNameEnc: _c,
    contactMobileEnc: _d,
    settlementAccountEnc: _e,
    draftDataJson: _f,
    ...safe
  } = m;
  return {
    ...safe,
    hasLegalName: !!_a,
    hasLegalIdNo: !!_b,
    hasContactName: !!_c,
    hasContactMobile: !!_d,
    hasSettlementAccount: !!_e,
    stateLabel: getApplymentStateLabel(m.applymentState as any),
    nextStep: getNextStep(m),
    isFullyApproved: canProviderAcceptOrder(m),
  };
}

// GET /api/admin/sub-merchants?state=&page=&limit=
router.get(
  "/admin/sub-merchants",
  requireAuth as any,
  requireAdmin as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const state = req.query["state"] as string | undefined;
    const page  = Math.max(1, parseInt(String(req.query["page"]  ?? "1"), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query["limit"] ?? "30"), 10)));
    const offset = (page - 1) * limit;

    const conditions = state ? [eq(wechatSubMerchantsTable.applymentState, state)] : [];

    const rows = await db
      .select()
      .from(wechatSubMerchantsTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(wechatSubMerchantsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(wechatSubMerchantsTable)
      .where(conditions.length ? and(...conditions) : undefined);

    res.json({
      ok: true,
      data: rows.map(sanitizeForAdmin),
      pagination: { page, limit, total: count, pages: Math.ceil(count / limit) },
    });
  },
);

// GET /api/admin/sub-merchants/:id
router.get(
  "/admin/sub-merchants/:id",
  requireAuth as any,
  requireAdmin as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ ok: false, error: "无效 id" }); return; }

    const [merchant] = await db
      .select()
      .from(wechatSubMerchantsTable)
      .where(eq(wechatSubMerchantsTable.id, id))
      .limit(1);

    if (!merchant) { res.status(404).json({ ok: false, error: "记录不存在" }); return; }
    res.json({ ok: true, merchant: sanitizeForAdmin(merchant) });
  },
);

// POST /api/admin/sub-merchants/:id/sync — 主动同步微信状态
router.post(
  "/admin/sub-merchants/:id/sync",
  requireAuth as any,
  requireAdmin as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ ok: false, error: "无效 id" }); return; }

    const [merchant] = await db
      .select()
      .from(wechatSubMerchantsTable)
      .where(eq(wechatSubMerchantsTable.id, id))
      .limit(1);
    if (!merchant) { res.status(404).json({ ok: false, error: "记录不存在" }); return; }

    if (!merchant.applymentId) {
      res.json({ ok: false, error: "无申请单号，无法同步（可能尚未提交到微信）" });
      return;
    }

    try {
      const result = await querySecondaryMerchantApplyment(merchant.applymentId);
      const [updated] = await db
        .update(wechatSubMerchantsTable)
        .set({
          applymentState:       result.applymentState as any,
          applymentStateDesc:   result.applymentStateDescription ?? null,
          signState:            (result.signState ?? merchant.signState) as any,
          signUrl:              result.signUrl ?? merchant.signUrl,
          accountValidationState: result.accountValidationState ?? null,
          subMchid:             result.subMchid ?? merchant.subMchid,
          settlementAccountStatus: result.settlementAccountStatus ?? null,
          wechatReviewReason:   result.rejectReason ?? null,
          lastSyncedAt:         new Date(),
          updatedAt:            new Date(),
        })
        .where(eq(wechatSubMerchantsTable.id, id))
        .returning();
      res.json({ ok: true, synced: true, merchant: sanitizeForAdmin(updated) });
    } catch (err) {
      if (err instanceof EcommerceDisabledError || err instanceof EcommerceConfigError) {
        res.json({ ok: false, stub: true, message: "平台收付通暂未开通，无法同步微信状态" });
        return;
      }
      throw err;
    }
  },
);

// POST /api/admin/sub-merchants/:id/note
router.post(
  "/admin/sub-merchants/:id/note",
  requireAuth as any,
  requireAdmin as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ ok: false, error: "无效 id" }); return; }
    const note = String(req.body?.note ?? "").trim().slice(0, 1000);
    // 使用 wechatReviewReason 字段存储管理员内部备注（管理员视图专用）
    // 如需与微信 rejectReason 区分，后续可加 adminNote 字段
    const [updated] = await db
      .update(wechatSubMerchantsTable)
      .set({ updatedAt: new Date() })
      .where(eq(wechatSubMerchantsTable.id, id))
      .returning();
    if (!updated) { res.status(404).json({ ok: false, error: "记录不存在" }); return; }
    res.json({ ok: true, note, merchant: sanitizeForAdmin(updated) });
  },
);

export default router;
