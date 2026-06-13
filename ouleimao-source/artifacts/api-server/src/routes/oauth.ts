// V8.0-B: OAuth 授权路由
// 支付宝：完整实现（authorize + callback）
// 微信：仅预留（config 缺失时明确告知，不假装完成）
import { Router, type IRouter } from "express";
import crypto from "crypto";
import { db, sellerPayoutAccountsTable } from "@workspace/db";
import { eq, and, ne } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import {
  getAlipayOAuthConfig,
  buildAlipayAuthUrl,
  alipayExchangeToken,
} from "../lib/alipay-oauth";
import {
  isTokenCryptoConfigured,
  encryptToken,
} from "../lib/token-crypto";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// ─── OAuth state 工具（HMAC-signed，无需 session 存储）─────────────────────────

function createOAuthState(userId: number, provider: string): string {
  const nonce = crypto.randomBytes(16).toString("hex");
  const exp = Date.now() + 10 * 60 * 1000; // 10 分钟
  const payload = Buffer.from(JSON.stringify({ userId, provider, nonce, exp })).toString("base64url");
  const secret = process.env.SESSION_SECRET ?? "fallback-secret";
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex").slice(0, 24);
  return `${payload}.${sig}`;
}

function verifyOAuthState(state: string): { userId: number; provider: string } | null {
  if (!state || !state.includes(".")) return null;
  const dotIdx = state.lastIndexOf(".");
  const payload = state.slice(0, dotIdx);
  const sig     = state.slice(dotIdx + 1);
  const secret = process.env.SESSION_SECRET ?? "fallback-secret";
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("hex").slice(0, 24);
  if (sig !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || Date.now() > data.exp) return null;
    return { userId: Number(data.userId), provider: String(data.provider) };
  } catch {
    return null;
  }
}

// ─── GET /api/oauth/alipay/authorize ──────────────────────────────────────────
router.get("/oauth/alipay/authorize", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const cfg = getAlipayOAuthConfig();
  if (!cfg) {
    res.status(503).json({
      ok: false,
      code: "config_missing",
      error: "支付宝 OAuth 配置未完成，请联系平台管理员配置 ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY / ALIPAY_PUBLIC_KEY / ALIPAY_OAUTH_REDIRECT_URI",
    });
    return;
  }
  if (!isTokenCryptoConfigured()) {
    res.status(503).json({
      ok: false,
      code: "config_missing",
      error: "平台 Token 加密密钥未配置（TOKEN_ENCRYPTION_KEY），请联系管理员",
    });
    return;
  }

  const state = createOAuthState(req.user!.id, "alipay");
  const authUrl = buildAlipayAuthUrl(cfg, state);
  res.json({ ok: true, authUrl });
});

// ─── GET /api/oauth/alipay/callback ───────────────────────────────────────────
router.get("/oauth/alipay/callback", async (req: AuthedRequest, res): Promise<void> => {
  const authCode = req.query.auth_code ? String(req.query.auth_code) : "";
  const state    = req.query.state    ? String(req.query.state)    : "";

  const frontendBase = "/my/payout-account";

  // ① state 验证（CSRF）
  const stateData = verifyOAuthState(state);
  if (!stateData) {
    res.redirect(`${frontendBase}?oauth=error&reason=state_mismatch`);
    return;
  }

  // ② 用户取消
  if (!authCode) {
    res.redirect(`${frontendBase}?oauth=error&reason=user_cancelled`);
    return;
  }

  // ③ 配置检查
  const cfg = getAlipayOAuthConfig();
  if (!cfg) {
    res.redirect(`${frontendBase}?oauth=error&reason=config_missing`);
    return;
  }
  if (!isTokenCryptoConfigured()) {
    res.redirect(`${frontendBase}?oauth=error&reason=config_missing`);
    return;
  }

  try {
    // ④ code 换 token
    const tokenData = await alipayExchangeToken(cfg, authCode);

    // ⑤ 防冒绑：同一 provider_user_id 不允许绑到其他账号
    const providerKey = tokenData.openId || tokenData.userId;
    if (providerKey) {
      const [conflict] = await db
        .select({ id: sellerPayoutAccountsTable.id })
        .from(sellerPayoutAccountsTable)
        .where(
          and(
            eq(sellerPayoutAccountsTable.providerOpenId, providerKey),
            ne(sellerPayoutAccountsTable.userId, stateData.userId),
            eq(sellerPayoutAccountsTable.status, "verified")
          )
        )
        .limit(1);
      if (conflict) {
        res.redirect(`${frontendBase}?oauth=error&reason=already_bound`);
        return;
      }
    }

    // ⑥ 加密 token
    const accessTokenEnc  = encryptToken(tokenData.accessToken);
    const refreshTokenEnc = encryptToken(tokenData.refreshToken);
    const now = new Date();
    const tokenExpiresAt   = new Date(now.getTime() + tokenData.accessExpiresIn  * 1000);
    const refreshExpiresAt = new Date(now.getTime() + tokenData.refreshExpiresIn * 1000);

    // ⑦ Upsert 收款账户（按 userId）
    const [existing] = await db
      .select({ id: sellerPayoutAccountsTable.id })
      .from(sellerPayoutAccountsTable)
      .where(eq(sellerPayoutAccountsTable.userId, stateData.userId))
      .limit(1);

    const oauthPayload = {
      userId:           stateData.userId,
      payoutType:       "alipay" as const,
      account:          "[支付宝授权]",
      realName:         existing ? undefined as any : "",  // 下面按 upsert 分别处理
      oauthProvider:    "alipay",
      providerUserId:   tokenData.userId,
      providerOpenId:   tokenData.openId || tokenData.userId,
      accessTokenEnc,
      refreshTokenEnc,
      tokenExpiresAt,
      refreshExpiresAt,
      oauthAuthedAt:    now,
      status:           "verified" as const,
      verifiedAt:       now,
      rejectedReason:   null,
      reauthRequired:   false,
      updatedAt:        now,
    };

    if (!existing) {
      await db.insert(sellerPayoutAccountsTable).values({
        ...oauthPayload,
        realName: "",
      });
    } else {
      await db.update(sellerPayoutAccountsTable)
        .set({
          payoutType:     oauthPayload.payoutType,
          account:        oauthPayload.account,
          oauthProvider:  oauthPayload.oauthProvider,
          providerUserId: oauthPayload.providerUserId,
          providerOpenId: oauthPayload.providerOpenId,
          accessTokenEnc: oauthPayload.accessTokenEnc,
          refreshTokenEnc: oauthPayload.refreshTokenEnc,
          tokenExpiresAt: oauthPayload.tokenExpiresAt,
          refreshExpiresAt: oauthPayload.refreshExpiresAt,
          oauthAuthedAt:  oauthPayload.oauthAuthedAt,
          status:         oauthPayload.status,
          verifiedAt:     oauthPayload.verifiedAt,
          rejectedReason: oauthPayload.rejectedReason,
          reauthRequired: oauthPayload.reauthRequired,
          updatedAt:      oauthPayload.updatedAt,
        })
        .where(eq(sellerPayoutAccountsTable.userId, stateData.userId));
    }

    logger.info({ userId: stateData.userId, provider: "alipay" }, "OAuth payout account verified");
    res.redirect(`${frontendBase}?oauth=success`);
  } catch (err) {
    logger.error({ err }, "Alipay OAuth callback error");
    res.redirect(`${frontendBase}?oauth=error&reason=provider_error`);
  }
});

// ─── GET /api/oauth/status（公开，无需登录，供前端判断是否显示授权按钮）──────────
router.get("/oauth/status", (_req, res): void => {
  // 支付宝：必须 OAuth config 齐全（含 redirect_uri）**且** token 加密密钥已配置，
  // 与 /oauth/alipay/authorize 的真实可发起条件保持一致，避免显示无法发起绑定的假按钮
  const alipay = !!getAlipayOAuthConfig() && isTokenCryptoConfigured();
  // 微信：/oauth/wechat/callback 尚未实现，无论 secret 是否配置，绑定都无法真实完成，
  // 因此 status 始终返回 false，前台不显示微信绑定按钮（V8.3-A 不允许假入口）
  const wechat = false;
  res.json({ alipay, wechat });
});

// ─── GET /api/oauth/wechat/authorize （仅预留，配置不全时明确提示）──────────────
router.get("/oauth/wechat/authorize", requireAuth as any, (req: AuthedRequest, res): void => {
  const appId      = (process.env.WECHAT_PAY_APP_ID       ?? "").trim();
  const appSecret  = (process.env.WECHAT_APP_SECRET        ?? "").trim();
  const redirectUri = (process.env.WECHAT_OAUTH_REDIRECT_URI ?? "").trim();

  if (!appId || !appSecret || !redirectUri) {
    res.status(503).json({
      ok: false,
      code: "config_missing",
      error: "微信授权绑定需完成 AppID / AppSecret / redirect_uri 配置，且需企业资质认证后开放。请联系平台管理员。",
    });
    return;
  }

  // 配置齐全时才构造 URL（本轮不上 production）
  res.status(501).json({
    ok: false,
    code: "not_implemented",
    error: "微信授权绑定企业资质审核中，敬请期待。",
  });
});

export default router;
