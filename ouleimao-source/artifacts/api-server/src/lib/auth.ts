import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { db, usersTable, userSessionsTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";

const SESSION_COOKIE = "ajd_sid";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const stored_buf = Buffer.from(hash, "hex");
  if (test.length !== stored_buf.length) return false;
  return timingSafeEqual(test, stored_buf);
}

export async function createSession(userId: number): Promise<string> {
  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(userSessionsTable).values({ id, userId, expiresAt });
  return id;
}

export async function getSessionUser(sid: string | undefined) {
  if (!sid) return null;
  const [sess] = await db.select().from(userSessionsTable)
    .where(and(eq(userSessionsTable.id, sid), gt(userSessionsTable.expiresAt, new Date())));
  if (!sess) return null;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, sess.userId));
  return user || null;
}

export async function destroySession(sid: string | undefined) {
  if (!sid) return;
  await db.delete(userSessionsTable).where(eq(userSessionsTable.id, sid));
}

const IS_PROD = process.env.NODE_ENV === "production";

// In Replit (dev or prod) the app is always accessed over HTTPS via the proxy.
// Cross-site iframes (Replit workspace embedding the preview) require
// SameSite=None; Secure=true — "lax" cookies are blocked by Chrome 120+.
// Pure localhost HTTP (non-Replit) still uses lax/false.
const IS_HTTPS_CONTEXT = IS_PROD || !!process.env.REPLIT_DOMAINS || !!process.env.REPLIT_DEV_DOMAIN;

export function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: IS_HTTPS_CONTEXT ? "none" : "lax",
    secure: IS_HTTPS_CONTEXT,
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: IS_HTTPS_CONTEXT ? "none" : "lax",
    secure: IS_HTTPS_CONTEXT,
  });
}

export function getSidFromReq(req: Request): string | undefined {
  return (req as any).cookies?.[SESSION_COOKIE];
}

export interface AuthedRequest extends Request {
  user?: { id: number; nickname: string; role: string; status: string; mutedUntil: Date | null; bannedUntil: Date | null };
}

export async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const sid = getSidFromReq(req);
  const user = await getSessionUser(sid);
  if (user) {
    req.user = {
      id: user.id, nickname: user.nickname, role: user.role, status: user.status,
      mutedUntil: user.mutedUntil, bannedUntil: user.bannedUntil,
    };
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "请先登录" });
    return;
  }
  const now = new Date();
  if (req.user.bannedUntil && req.user.bannedUntil > now) {
    res.status(403).json({ error: `账号已封禁至 ${req.user.bannedUntil.toLocaleString("zh-CN")}` });
    return;
  }
  next();
}

export function requireNotMuted(req: AuthedRequest, res: Response, next: NextFunction) {
  const now = new Date();
  if (req.user?.mutedUntil && req.user.mutedUntil > now) {
    res.status(403).json({ error: `已被禁言至 ${req.user.mutedUntil.toLocaleString("zh-CN")}` });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "请先登录" });
    return;
  }
  if (req.user.role !== "admin" && req.user.role !== "super_admin") {
    res.status(403).json({ error: "需要管理员权限" });
    return;
  }
  next();
}
