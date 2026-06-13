import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { pageViewsTable } from "@workspace/db";
import { type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

// 简单内存节流：每个 visitor+path 1 秒内只记录一次
const recent = new Map<string, number>();
const TTL = 1000;
setInterval(() => {
  const now = Date.now();
  for (const [k, t] of recent) if (now - t > TTL * 5) recent.delete(k);
}, 60_000).unref?.();

function detectDevice(ua: string | undefined): string {
  if (!ua) return "unknown";
  if (/Mobile|Android|iPhone|iPad/i.test(ua)) return "mobile";
  if (/Tablet/i.test(ua)) return "tablet";
  return "desktop";
}

router.post("/analytics/page-view", async (req: AuthedRequest, res): Promise<void> => {
  try {
    const body = req.body ?? {};
    const visitorId = String(body.visitorId ?? "").slice(0, 64);
    const path = String(body.path ?? "").slice(0, 300);
    if (!visitorId || !path) {
      res.status(204).end();
      return;
    }
    const key = `${visitorId}|${path}`;
    const now = Date.now();
    const last = recent.get(key) ?? 0;
    if (now - last < TTL) {
      res.status(204).end();
      return;
    }
    recent.set(key, now);
    const referrer = body.referrer ? String(body.referrer).slice(0, 500) : null;
    const userAgent = (req.get("user-agent") ?? "").slice(0, 300);
    await db.insert(pageViewsTable).values({
      visitorId,
      userId: req.user?.id ?? null,
      path,
      referrer,
      userAgent: userAgent || null,
      deviceType: detectDevice(userAgent),
    });
    res.status(204).end();
  } catch (e) {
    // 不影响用户使用
    console.warn("[page-view] failed", e);
    res.status(204).end();
  }
});

export default router;
