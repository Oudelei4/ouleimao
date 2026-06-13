import type { Request, Response, NextFunction } from "express";

type Bucket = { count: number; resetAt: number };
const store = new Map<string, Bucket>();

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
}, 60_000).unref?.();

function getClientIp(req: Request): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  if (Array.isArray(xff) && xff[0]) return String(xff[0]).split(",")[0]!.trim();
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  key: string;
  message?: string;
  by?: "ip" | "user" | "ip+user";
}

export function rateLimit(opts: RateLimitOptions) {
  const message = opts.message || "操作过于频繁，请稍后再试";
  return function rateLimitMw(req: Request, res: Response, next: NextFunction): void {
    const ip = getClientIp(req);
    const userId = (req as any).user?.id ?? "anon";
    let id: string;
    if (opts.by === "user") id = `u:${userId}`;
    else if (opts.by === "ip+user") id = `${ip}|u:${userId}`;
    else id = ip;

    const k = `${opts.key}|${id}`;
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

export const limiters = {
  authStrict: rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: "auth", message: "登录/注册尝试过于频繁，请 15 分钟后再试" }),
  feedback: rateLimit({ windowMs: 60 * 60 * 1000, max: 20, key: "feedback", by: "ip+user", message: "反馈提交过于频繁，请稍后再试" }),
  message: rateLimit({ windowMs: 60 * 1000, max: 30, key: "msg", by: "ip+user", message: "消息发送过于频繁，请稍后再试" }),
  uploadSign: rateLimit({ windowMs: 60 * 1000, max: 30, key: "upload-sign", by: "ip+user", message: "上传请求过于频繁，请稍后再试" }),
  uploadRegister: rateLimit({ windowMs: 60 * 1000, max: 30, key: "upload-reg", by: "ip+user", message: "上传过于频繁，请稍后再试" }),
};

// Email-specific rate limiter (keyed by email address, not IP)
// Returns null if allowed, or an error message string if rate limited
export function checkEmailCodeRateLimit(email: string): string | null {
  const now = Date.now();
  const emailKey = email.toLowerCase().trim();

  // 1 send per 60 seconds per email
  const perMinKey = `email-code-min|${emailKey}`;
  const bMin = store.get(perMinKey);
  if (bMin && bMin.resetAt > now && bMin.count >= 1) {
    const wait = Math.ceil((bMin.resetAt - now) / 1000);
    return `发送过于频繁，请 ${wait} 秒后再试`;
  }

  // Max 10 sends per hour per email
  const perHourKey = `email-code-hr|${emailKey}`;
  const bHour = store.get(perHourKey);
  if (bHour && bHour.resetAt > now && bHour.count >= 10) {
    return "该邮箱今日发送次数已达上限，请明天再试";
  }

  // Increment both buckets
  if (!bMin || bMin.resetAt <= now) {
    store.set(perMinKey, { count: 1, resetAt: now + 60_000 });
  } else {
    bMin.count += 1;
  }
  if (!bHour || bHour.resetAt <= now) {
    store.set(perHourKey, { count: 1, resetAt: now + 3_600_000 });
  } else {
    bHour.count += 1;
  }
  return null;
}
