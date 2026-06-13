// V8.4-A: 服务方「微信二级商户进件」路由
// GET  /api/my/sub-merchant        — 查询当前用户进件状态
// POST /api/my/sub-merchant        — 创建草稿 or 更新草稿
// POST /api/my/sub-merchant/submit — 提交进件（调 wechat-ecommerce stub）
// GET  /api/my/sub-merchant/sign   — 获取签约链接（调 stub）
// POST /api/my/sub-merchant/sync   — 主动同步微信状态（调 stub）
// 安全：敏感 _enc 字段绝不在响应中返回

import { Router } from "express";
import { db, wechatSubMerchantsTable, type WechatSubMerchant } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import {
  querySecondaryMerchantApplyment,
  querySignUrl,
  EcommerceDisabledError,
  EcommerceConfigError,
} from "../lib/payments/wechat-ecommerce";
import {
  getApplymentStateLabel,
  getNextStep,
  canProviderAcceptOrder,
} from "../lib/payments/sub-merchant-state";
import { isWechatEcommerceEnabled } from "../lib/payments/config";

const router = Router();

// 脱敏：从 DB 记录中移除敏感 _enc 字段后返回给前端
function sanitizeMerchant(m: WechatSubMerchant) {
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
    // 只暴露脱敏标志，不暴露内容
    hasLegalName: !!_a,
    hasLegalIdNo: !!_b,
    hasContactName: !!_c,
    hasContactMobile: !!_d,
    hasSettlementAccount: !!_e,
    // 派生字段
    stateLabel: getApplymentStateLabel(m.applymentState as any),
    nextStep: getNextStep(m),
    isFullyApproved: canProviderAcceptOrder(m),
    ecommerceEnabled: isWechatEcommerceEnabled(),
  };
}

// GET /api/my/sub-merchant
router.get("/my/sub-merchant", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const [merchant] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .limit(1);

  if (!merchant) {
    res.json({ ok: true, merchant: null, ecommerceEnabled: isWechatEcommerceEnabled() });
    return;
  }
  res.json({ ok: true, merchant: sanitizeMerchant(merchant) });
});

// POST /api/my/sub-merchant  — 创建草稿 or 覆盖草稿数据
router.post("/my/sub-merchant", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const {
    subjectType, businessName,
    settlementBankName, settlementAccountName,
    // 注意：前端应先在本地加密敏感字段，再提交 _enc 密文
    legalNameEnc, legalIdNoEnc,
    contactNameEnc, contactMobileEnc,
    settlementAccountEnc,
  } = req.body as Record<string, string | undefined>;

  const VALID_TYPES = ["small_micro", "personal", "individual_biz", "enterprise", "other"];
  if (subjectType && !VALID_TYPES.includes(subjectType)) {
    res.status(400).json({ ok: false, error: "无效的主体类型" });
    return;
  }

  const [existing] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .limit(1);

  const now = new Date();

  if (!existing) {
    const [created] = await db
      .insert(wechatSubMerchantsTable)
      .values({
        userId,
        subjectType: subjectType ?? "individual_biz",
        businessName: businessName ?? null,
        settlementBankName: settlementBankName ?? null,
        settlementAccountName: settlementAccountName ?? null,
        legalNameEnc: legalNameEnc ?? null,
        legalIdNoEnc: legalIdNoEnc ?? null,
        contactNameEnc: contactNameEnc ?? null,
        contactMobileEnc: contactMobileEnc ?? null,
        settlementAccountEnc: settlementAccountEnc ?? null,
        applymentState: "draft",
        signState: "unsigned",
        updatedAt: now,
      })
      .returning();
    res.json({ ok: true, merchant: sanitizeMerchant(created) });
    return;
  }

  // 只允许在 draft / rejected 状态下修改
  if (!["draft", "rejected"].includes(existing.applymentState)) {
    res.status(409).json({ ok: false, error: `当前状态 ${existing.applymentState} 不允许修改资料` });
    return;
  }

  const updates: Partial<WechatSubMerchant> = {
    updatedAt: now,
    applymentState: existing.applymentState === "rejected" ? "draft" : existing.applymentState,
  };
  if (subjectType !== undefined) updates.subjectType = subjectType;
  if (businessName !== undefined) updates.businessName = businessName;
  if (settlementBankName !== undefined) updates.settlementBankName = settlementBankName;
  if (settlementAccountName !== undefined) updates.settlementAccountName = settlementAccountName;
  if (legalNameEnc !== undefined) updates.legalNameEnc = legalNameEnc;
  if (legalIdNoEnc !== undefined) updates.legalIdNoEnc = legalIdNoEnc;
  if (contactNameEnc !== undefined) updates.contactNameEnc = contactNameEnc;
  if (contactMobileEnc !== undefined) updates.contactMobileEnc = contactMobileEnc;
  if (settlementAccountEnc !== undefined) updates.settlementAccountEnc = settlementAccountEnc;

  const [updated] = await db
    .update(wechatSubMerchantsTable)
    .set(updates)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .returning();
  res.json({ ok: true, merchant: sanitizeMerchant(updated) });
});

// POST /api/my/sub-merchant/submit — 提交进件
router.post("/my/sub-merchant/submit", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const [merchant] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .limit(1);

  if (!merchant) {
    res.status(404).json({ ok: false, error: "请先创建进件草稿" });
    return;
  }
  if (!["draft", "rejected"].includes(merchant.applymentState)) {
    res.status(409).json({ ok: false, error: `当前状态 ${merchant.applymentState} 不可提交` });
    return;
  }

  // 检查必填字段
  if (!merchant.subjectType || !merchant.legalNameEnc || !merchant.contactMobileEnc || !merchant.settlementAccountEnc) {
    res.status(400).json({ ok: false, error: "请完整填写所有必填资料后再提交" });
    return;
  }

  // 标记为 pending_submission（真实提交到微信的操作留待 WECHAT_ECOMMERCE_ENABLED=true 后接入）
  const [updated] = await db
    .update(wechatSubMerchantsTable)
    .set({
      applymentState: "pending_submission",
      submittedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .returning();

  // 尝试调真实接口（当前会安全失败）
  try {
    // TODO: 取消注释并补充 input 字段，awaiting WECHAT_ECOMMERCE_ENABLED=true
    // const result = await createSecondaryMerchantApplyment({ outRequestNo: `APPL${userId}-${Date.now()}`, ... });
    // 更新 applymentId + 状态
  } catch (err) {
    // stub 或未开通时: 保留 pending_submission 状态，让管理员知晓
    if (err instanceof EcommerceDisabledError || err instanceof EcommerceConfigError) {
      res.json({
        ok: true,
        stub: true,
        message: "资料已保存，平台收付通开通后将自动提交至微信审核",
        merchant: sanitizeMerchant(updated),
      });
      return;
    }
    throw err;
  }

  res.json({ ok: true, merchant: sanitizeMerchant(updated) });
});

// GET /api/my/sub-merchant/sign — 获取签约链接
router.get("/my/sub-merchant/sign", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const [merchant] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .limit(1);

  if (!merchant?.subMchid) {
    res.status(400).json({ ok: false, error: "尚未取得二级商户号，请等待审核通过" });
    return;
  }

  try {
    const { signUrl, expireAt } = await querySignUrl(merchant.subMchid);
    await db.update(wechatSubMerchantsTable)
      .set({ signUrl, signUrlExpireAt: new Date(expireAt), updatedAt: new Date() })
      .where(eq(wechatSubMerchantsTable.userId, userId));
    res.json({ ok: true, signUrl, expireAt });
  } catch (err) {
    if (err instanceof EcommerceDisabledError || err instanceof EcommerceConfigError) {
      res.json({ ok: false, stub: true, message: "平台收付通暂未开通" });
      return;
    }
    throw err;
  }
});

// POST /api/my/sub-merchant/sync — 主动从微信同步进件状态
router.post("/my/sub-merchant/sync", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const [merchant] = await db
    .select()
    .from(wechatSubMerchantsTable)
    .where(eq(wechatSubMerchantsTable.userId, userId))
    .limit(1);

  if (!merchant?.applymentId) {
    res.json({ ok: false, error: "尚无申请单号，无法同步" });
    return;
  }

  try {
    const result = await querySecondaryMerchantApplyment(merchant.applymentId);
    await db.update(wechatSubMerchantsTable)
      .set({
        applymentState: result.applymentState as any,
        applymentStateDesc: result.applymentStateDescription ?? null,
        signState: result.signState as any ?? merchant.signState,
        signUrl: result.signUrl ?? merchant.signUrl,
        accountValidationState: result.accountValidationState ?? null,
        subMchid: result.subMchid ?? merchant.subMchid,
        settlementAccountStatus: result.settlementAccountStatus ?? null,
        wechatReviewReason: result.rejectReason ?? null,
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(wechatSubMerchantsTable.userId, userId));
    res.json({ ok: true, synced: true });
  } catch (err) {
    if (err instanceof EcommerceDisabledError || err instanceof EcommerceConfigError) {
      res.json({ ok: false, stub: true, message: "平台收付通暂未开通，无法同步" });
      return;
    }
    throw err;
  }
});

export default router;
