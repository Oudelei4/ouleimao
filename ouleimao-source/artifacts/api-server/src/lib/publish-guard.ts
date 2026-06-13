import type { Request, Response, NextFunction } from "express";
import type { AuthedRequest } from "./auth";

type Bucket = { count: number; resetAt: number };
const store = new Map<string, Bucket>();
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
}, 60_000).unref?.();

export interface PublishRateOpts {
  windowMs: number;
  max: number;
  key: string;
  message?: string;
}

/**
 * V7.6-B6 公开发布限频：按 userId+key 计数；仅对登录用户生效（必须挂在 requireAuth 之后）。
 * 默认：1 分钟 × 3 条（适用于 tasks/services/resources/circle/cards 等公开发布接口）
 */
export function publishRateLimit(opts: PublishRateOpts) {
  const message = opts.message || "发布过于频繁，请稍后再试。";
  return function publishRateMw(req: Request, res: Response, next: NextFunction): void {
    const uid = (req as AuthedRequest).user?.id;
    if (!uid) { next(); return; }
    const k = `${opts.key}|u:${uid}`;
    const now = Date.now();
    const b = store.get(k);
    if (!b || b.resetAt <= now) {
      store.set(k, { count: 1, resetAt: now + opts.windowMs });
      next();
      return;
    }
    if (b.count >= opts.max) {
      const retryAfter = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      res.status(429).json({ error: message, retryAfter });
      return;
    }
    b.count += 1;
    next();
  };
}

// 全站公开内容发布：同一登录用户 1 分钟内最多 3 条
export const publicPublishLimiter = publishRateLimit({
  windowMs: 60 * 1000,
  max: 3,
  key: "public-publish",
  message: "发布过于频繁，请稍后再试。",
});

// 开服共创投稿：同一登录用户 24 小时内最多 2 条
export const creatorBoostLimiter = publishRateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: 2,
  key: "creator-boost-submit",
  message: "今天投稿次数已达上限，请明天再试。",
});

// ─── 文本基础风险词拦截（公开内容）─────────────────────────────────────────
// V7.6-B6 第一版：硬编码关键词；命中即拒绝（400）。不依赖 DB 表，零延迟。
// 设计原则：宁可漏判，避免误杀正常"加微信/QQ"联系方式（开服共创允许联系方式，对私聊也不拦截）
const RISKY_KEYWORDS: RegExp[] = [
  // 色情低俗（明显词，避免误杀医美/健康相关）
  /色情|淫秽|裸聊|约炮|嫖娼|一夜情|找小姐|找小妹|找鸭|援交|sm 玩|3p|做爱视频|av 番号|岛国片/i,
  // 赌博/博彩
  /彩票代理|博彩平台|赌博网站|境外赌场|网投平台|刷流水|开盘下注|百家乐|时时彩平台|六合彩|赌\b|博彩\b/i,
  // 色情网站域名/常见马甲
  /91[\.\s]*porn|pornhub|xvideos|onlyfans 代充|草榴|swag\s*推特|telegram 黄群|t\.me\/.*黄|tg.*色/i,
  // 站外私下交易引流（仅明显意图）
  /私下交易|站外付款|脱离平台|线下交易|绕过平台|加我私聊后|不走平台|外站接|私付/i,
];

const URL_RE = /https?:\/\/[^\s]+/g;

export interface TextRiskResult {
  ok: boolean;
  reason?: string;
  matchedKeyword?: string;
}

/**
 * 检测公开发布文本是否包含违规内容。
 * 命中时返回 { ok:false, reason:"...", matchedKeyword:"..." }
 */
// 垃圾内容检测
function isGarbageText(text: string): string | null {
  const t = text.trim();
  if (t.length === 0) return null;
  // 全数字
  if (/^\d+$/.test(t)) return "标题不能是纯数字";
  // 全符号/表情
  if (/^[\s\p{P}\p{S}]+$/u.test(t)) return "标题不能是纯符号";
  // 连续重复字符超过 6 个（如 "aaaaaaa" / "！！！！！！"）
  if (/(.)\1{5,}/.test(t)) return "内容包含过多重复字符，请修改";
  // 过短有效文字（去掉空白后不足 2 个中/英字符）
  const stripped = t.replace(/[\s\p{P}\p{S}\d]/gu, "");
  if (t.length >= 4 && stripped.length < 2) return "标题或内容文字过少";
  return null;
}

export function containsRiskyContent(text: string | null | undefined): TextRiskResult {
  if (!text) return { ok: true };
  const t = String(text);
  for (const re of RISKY_KEYWORDS) {
    const m = t.match(re);
    if (m) {
      return { ok: false, reason: "内容包含违规信息，请修改后再发布。", matchedKeyword: m[0] };
    }
  }
  // 外链堆叠：3 条以上外链一律拒
  const urls = t.match(URL_RE) || [];
  if (urls.length >= 4) {
    return { ok: false, reason: "外链数量过多，请精简后再发布。" };
  }
  // 垃圾内容检测
  const garbageReason = isGarbageText(t);
  if (garbageReason) return { ok: false, reason: garbageReason };
  return { ok: true };
}

/**
 * 多段文本统一检查；只要任一段命中即返回拒绝。
 */
export function checkPublishTexts(...parts: Array<string | null | undefined>): TextRiskResult {
  for (const p of parts) {
    const r = containsRiskyContent(p);
    if (!r.ok) return r;
  }
  return { ok: true };
}
