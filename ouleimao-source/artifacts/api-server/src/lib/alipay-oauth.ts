// V8.0-B: 支付宝 OAuth 2.0 授权 — alipay.system.oauth.token
// 复用 Node.js crypto，零外部 SDK 依赖
import crypto from "crypto";

const ALIPAY_GATEWAY = "https://openapi.alipay.com/gateway.do";

function wrapPem(raw: string, type: "RSA PRIVATE KEY" | "PUBLIC KEY"): string {
  const clean = raw.replace(/\s+/g, "");
  if (clean.startsWith("-----BEGIN")) return raw;
  const body = clean.match(/.{1,64}/g)?.join("\n") ?? clean;
  return `-----BEGIN ${type}-----\n${body}\n-----END ${type}-----`;
}

function buildSignContent(params: Record<string, string>): string {
  return Object.keys(params)
    .filter(k => k !== "sign" && params[k] !== "" && params[k] != null)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join("&");
}

function rsaSign(content: string, privateKeyRaw: string): string {
  const clean = privateKeyRaw.replace(/\s+/g, "");
  let keyObj: crypto.KeyObject;
  if (clean.startsWith("-----BEGIN")) {
    keyObj = crypto.createPrivateKey(privateKeyRaw);
  } else {
    const derBuf = Buffer.from(clean, "base64");
    try {
      keyObj = crypto.createPrivateKey({ key: derBuf, format: "der", type: "pkcs8" });
    } catch {
      keyObj = crypto.createPrivateKey({ key: derBuf, format: "der", type: "pkcs1" });
    }
  }
  return crypto.createSign("RSA-SHA256").update(content, "utf8").sign(keyObj, "base64");
}

function cstTimestamp(): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

export interface AlipayOAuthConfig {
  appId: string;
  privateKey: string;
  publicKey: string;
  redirectUri: string;
}

export function getAlipayOAuthConfig(): AlipayOAuthConfig | null {
  const appId      = (process.env.ALIPAY_APP_ID ?? "").trim();
  const privateKey = (process.env.ALIPAY_PRIVATE_KEY ?? "").trim();
  const publicKey  = (process.env.ALIPAY_PUBLIC_KEY ?? "").trim();
  const redirectUri = (process.env.ALIPAY_OAUTH_REDIRECT_URI ?? "").trim();
  if (!appId || !privateKey || !publicKey || !redirectUri) return null;
  return { appId, privateKey, publicKey, redirectUri };
}

/** 构造支付宝授权 URL */
export function buildAlipayAuthUrl(cfg: AlipayOAuthConfig, state: string): string {
  const params = new URLSearchParams({
    app_id: cfg.appId,
    scope: "auth_user",
    redirect_uri: cfg.redirectUri,
    state,
  });
  return `https://openauth.alipay.com/oauth2/publicAppAuthorize.htm?${params.toString()}`;
}

export interface AlipayTokenResult {
  userId: string;
  openId: string;
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
}

/** 用 auth_code 换取 access_token + user_id */
export async function alipayExchangeToken(
  cfg: AlipayOAuthConfig,
  authCode: string
): Promise<AlipayTokenResult> {
  const params: Record<string, string> = {
    app_id: cfg.appId,
    method: "alipay.system.oauth.token",
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: cstTimestamp(),
    version: "1.0",
    biz_content: JSON.stringify({ grant_type: "authorization_code", code: authCode }),
  };

  const signContent = buildSignContent(params);
  params.sign = rsaSign(signContent, cfg.privateKey);

  const body = new URLSearchParams(params as Record<string, string>).toString();
  const resp = await fetch(ALIPAY_GATEWAY, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" },
    body,
  });

  const data = await resp.json() as Record<string, any>;
  const r = data.alipay_system_oauth_token_response;
  if (!r?.user_id && !r?.open_id) {
    const errResp = data.error_response ?? r ?? data;
    throw new Error(`Alipay token exchange failed: ${JSON.stringify(errResp)}`);
  }

  return {
    userId:           r.user_id ?? "",
    openId:           r.open_id ?? "",
    accessToken:      r.access_token ?? "",
    refreshToken:     r.refresh_token ?? "",
    accessExpiresIn:  Number(r.expires_in ?? 1296000),
    refreshExpiresIn: Number(r.re_expires_in ?? 2592000),
  };
}

/** 验签支付宝 OAuth 响应体 */
export function verifyAlipayOAuthSign(
  responseBody: Record<string, unknown>,
  sign: string,
  publicKeyRaw: string
): boolean {
  if (!sign || !publicKeyRaw) return false;
  try {
    const content = JSON.stringify(responseBody);
    const pem = wrapPem(publicKeyRaw, "PUBLIC KEY");
    return crypto.createVerify("RSA-SHA256").update(content, "utf8").verify(pem, sign, "base64");
  } catch {
    return false;
  }
}
