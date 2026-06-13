import { Router, type IRouter } from "express";
import { db, usersTable, walletsTable, emailCodesTable } from "@workspace/db";
import { eq, or, and, isNull, desc } from "drizzle-orm";
import {
  hashPassword, verifyPassword, createSession, destroySession,
  setSessionCookie, clearSessionCookie, getSidFromReq, attachUser, type AuthedRequest,
} from "../lib/auth.js";
import { limiters, checkEmailCodeRateLimit } from "../lib/rate-limit.js";
import { nextHandle } from "../lib/handle.js";
import { sendVerificationEmail, generateCode, isEmailServiceConfigured } from "../lib/email.js";

const router: IRouter = Router();

const isEmailStr = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// ─── Send email verification code ────────────────────────────────────────────
router.post("/auth/send-email-code", limiters.authStrict, async (req, res): Promise<void> => {
  const { email, type } = req.body || {};
  if (!email || !type) {
    res.status(400).json({ error: "请提供邮箱和类型" });
    return;
  }
  if (!["register", "reset"].includes(type)) {
    res.status(400).json({ error: "无效的验证码类型" });
    return;
  }
  const emailStr = String(email).trim().toLowerCase();
  if (!isEmailStr(emailStr)) {
    res.status(400).json({ error: "请输入有效的邮箱地址" });
    return;
  }

  // Check email existence BEFORE applying rate limit, so user gets a clear error
  // (not a confusing "too frequent" message) when email is already registered / not found.
  if (type === "register") {
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.email, emailStr));
    if (existing) {
      res.status(409).json({ error: "该邮箱已注册，请直接登录或使用忘记密码找回" });
      return;
    }
  }
  if (type === "reset") {
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.email, emailStr));
    if (!existing) {
      res.status(404).json({ error: "该邮箱未注册" });
      return;
    }
  }

  // Email-specific rate limit (per-email, 1/60s, max 10/h)
  const rateLimitErr = checkEmailCodeRateLimit(emailStr);
  if (rateLimitErr) {
    res.status(429).json({ error: rateLimitErr });
    return;
  }

  // Invalidate all previous unused codes for this email+type
  await db.update(emailCodesTable)
    .set({ usedAt: new Date() })
    .where(and(
      eq(emailCodesTable.email, emailStr),
      eq(emailCodesTable.type, type),
      isNull(emailCodesTable.usedAt),
    ));

  const code = generateCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await db.insert(emailCodesTable).values({ email: emailStr, code, type, expiresAt });

  const result = await sendVerificationEmail(emailStr, code, type as "register" | "reset");
  if (!result.ok) {
    res.status(503).json({ error: result.error });
    return;
  }

  const devHint = process.env["NODE_ENV"] !== "production" && !isEmailServiceConfigured()
    ? { devNote: "SMTP 未配置，验证码已打印到服务器日志" }
    : {};

  res.json({ ok: true, ...devHint });
});

// ─── Helper: find latest valid (unused, unexpired, under attempts limit) code ─
async function findValidCode(emailStr: string, type: string) {
  // Get the newest unused code for this email+type
  const [codeRow] = await db.select().from(emailCodesTable)
    .where(and(
      eq(emailCodesTable.email, emailStr),
      eq(emailCodesTable.type, type),
      isNull(emailCodesTable.usedAt),
    ))
    .orderBy(desc(emailCodesTable.createdAt))
    .limit(1);
  return codeRow ?? null;
}

// ─── Register ─────────────────────────────────────────────────────────────────
router.post("/auth/register", limiters.authStrict, async (req, res): Promise<void> => {
  const { account, password, nickname, emailCode } = req.body || {};
  if (!account || !password || !nickname) {
    res.status(400).json({ error: "请填写账号、密码和昵称" });
    return;
  }
  const accountTrimmed = String(account).trim();
  // Normalize early so we can check email length correctly
  const accountIsEmail = isEmailStr(accountTrimmed);
  const accountStr = accountIsEmail ? accountTrimmed.toLowerCase() : accountTrimmed;

  if (accountIsEmail) {
    if (accountStr.length > 254) {
      res.status(400).json({ error: "邮箱地址过长" });
      return;
    }
  } else {
    if (accountStr.length < 2 || accountStr.length > 32) {
      res.status(400).json({ error: "账号长度需 2-32 位（支持手机号/用户名/中文昵称）" });
      return;
    }
  }
  if (String(password).length < 6) {
    res.status(400).json({ error: "密码至少 6 位" });
    return;
  }

  // Email registration requires verification code
  if (accountIsEmail) {
    if (!emailCode) {
      res.status(400).json({ error: "邮箱注册需要验证码，请先获取验证码" });
      return;
    }

    const codeStr = String(emailCode).trim();
    const codeRow = await findValidCode(accountStr, "register");

    if (!codeRow) {
      res.status(400).json({ error: "验证码不存在或已过期，请重新获取" });
      return;
    }
    if (new Date() > codeRow.expiresAt) {
      res.status(400).json({ error: "验证码已过期，请重新获取" });
      return;
    }
    if (codeRow.attempts >= 5) {
      res.status(400).json({ error: "验证码错误次数过多，请重新获取" });
      return;
    }
    if (codeRow.code !== codeStr) {
      const newAttempts = codeRow.attempts + 1;
      await db.update(emailCodesTable)
        .set({ attempts: newAttempts })
        .where(eq(emailCodesTable.id, codeRow.id));
      const left = 5 - newAttempts;
      res.status(400).json({ error: `验证码错误${left > 0 ? `，还剩 ${left} 次机会` : "，已达上限请重新获取"}` });
      return;
    }

    // Mark code as used
    await db.update(emailCodesTable)
      .set({ usedAt: new Date() })
      .where(eq(emailCodesTable.id, codeRow.id));
  }

  // Check account uniqueness
  const [accountExists] = await db.select({ id: usersTable.id }).from(usersTable)
    .where(eq(usersTable.account, accountStr));
  if (accountExists) {
    res.status(409).json({ error: "该账号已被注册" });
    return;
  }

  // Check email uniqueness (covers both verified and unverified registrations)
  if (accountIsEmail) {
    const [emailExists] = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.email, accountStr));
    if (emailExists) {
      res.status(409).json({ error: "该邮箱已注册，请直接登录" });
      return;
    }
  }

  const isPhone = /^1[3-9]\d{9}$/.test(accountStr);
  const handle = await nextHandle();
  const [user] = await db.insert(usersTable).values({
    account: accountStr,
    handle,
    passwordHash: hashPassword(String(password)),
    nickname: String(nickname).trim().slice(0, 32),
    phone: isPhone ? accountStr : null,
    email: accountIsEmail ? accountStr : null,
    emailVerified: accountIsEmail,
    role: "user",
  } as any).returning();

  if (!user) {
    res.status(500).json({ error: "注册失败" });
    return;
  }
  await db.insert(walletsTable).values({ userId: user.id }).onConflictDoNothing();
  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  res.json({ id: user.id, nickname: user.nickname, role: user.role });
});

// ─── Login ────────────────────────────────────────────────────────────────────
router.post("/auth/login", limiters.authStrict, async (req, res): Promise<void> => {
  const { account, password } = req.body || {};
  if (!account || !password) {
    res.status(400).json({ error: "请填写账号和密码" });
    return;
  }
  const raw = String(account).trim();
  // Normalize email to lowercase for case-insensitive login
  // (emails are stored lowercase at registration)
  const accountStr = isEmailStr(raw) ? raw.toLowerCase() : raw;

  const [user] = await db.select().from(usersTable).where(
    or(
      eq(usersTable.account, accountStr),
      eq(usersTable.phone, accountStr),
      eq(usersTable.email, accountStr),
    )
  );
  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "账号或密码错误" });
    return;
  }
  if (!verifyPassword(String(password), user.passwordHash)) {
    res.status(401).json({ error: "账号或密码错误" });
    return;
  }
  if (user.bannedUntil && user.bannedUntil > new Date()) {
    res.status(403).json({ error: `账号已封禁至 ${user.bannedUntil.toLocaleString("zh-CN")}` });
    return;
  }
  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  res.json({
    id: user.id, nickname: user.nickname, role: user.role,
    isAdmin: user.role === "admin" || user.role === "super_admin",
  });
});

// ─── Change password (logged in) ──────────────────────────────────────────────
router.post("/auth/change-password", limiters.authStrict, attachUser as any, async (req: AuthedRequest, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "请先登录" }); return; }
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) { res.status(400).json({ error: "请填写原密码与新密码" }); return; }
  if (String(newPassword).length < 6) { res.status(400).json({ error: "新密码至少 6 位" }); return; }
  if (String(oldPassword) === String(newPassword)) { res.status(400).json({ error: "新密码不能与原密码相同" }); return; }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!u || !u.passwordHash) { res.status(404).json({ error: "用户不存在" }); return; }
  if (!verifyPassword(String(oldPassword), u.passwordHash)) { res.status(401).json({ error: "原密码错误" }); return; }
  await db.update(usersTable).set({ passwordHash: hashPassword(String(newPassword)) }).where(eq(usersTable.id, req.user.id));
  res.json({ ok: true });
});

// ─── Reset password via email code (forgot password) ─────────────────────────
router.post("/auth/reset-password", limiters.authStrict, async (req, res): Promise<void> => {
  const { email, code, newPassword } = req.body || {};
  if (!email || !code || !newPassword) {
    res.status(400).json({ error: "请填写邮箱、验证码和新密码" });
    return;
  }
  if (String(newPassword).length < 6) {
    res.status(400).json({ error: "新密码至少 6 位" });
    return;
  }
  const emailStr = String(email).trim().toLowerCase();
  const codeStr = String(code).trim();

  if (!isEmailStr(emailStr)) {
    res.status(400).json({ error: "请输入有效的邮箱地址" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, emailStr));
  if (!user) {
    res.status(404).json({ error: "该邮箱未注册" });
    return;
  }

  const codeRow = await findValidCode(emailStr, "reset");

  if (!codeRow) {
    res.status(400).json({ error: "验证码不存在或已过期，请重新获取" });
    return;
  }
  if (new Date() > codeRow.expiresAt) {
    res.status(400).json({ error: "验证码已过期，请重新获取" });
    return;
  }
  if (codeRow.attempts >= 5) {
    res.status(400).json({ error: "验证码错误次数过多，请重新获取" });
    return;
  }
  if (codeRow.code !== codeStr) {
    const newAttempts = codeRow.attempts + 1;
    await db.update(emailCodesTable)
      .set({ attempts: newAttempts })
      .where(eq(emailCodesTable.id, codeRow.id));
    const left = 5 - newAttempts;
    res.status(400).json({ error: `验证码错误${left > 0 ? `，还剩 ${left} 次机会` : "，已达上限请重新获取"}` });
    return;
  }

  await db.update(emailCodesTable).set({ usedAt: new Date() }).where(eq(emailCodesTable.id, codeRow.id));
  await db.update(usersTable)
    .set({ passwordHash: hashPassword(String(newPassword)) })
    .where(eq(usersTable.id, user.id));

  res.json({ ok: true });
});

// ─── Logout ───────────────────────────────────────────────────────────────────
router.post("/auth/logout", async (req, res): Promise<void> => {
  await destroySession(getSidFromReq(req));
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ─── Me ───────────────────────────────────────────────────────────────────────
router.get("/auth/me", attachUser as any, async (req: AuthedRequest, res): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "未登录" });
    return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!u) {
    res.status(404).json({ error: "用户不存在" });
    return;
  }
  res.json({
    id: u.id, nickname: u.nickname, handle: u.handle, avatar: u.avatar, role: u.role,
    isAdmin: u.role === "admin" || u.role === "super_admin",
    creditScore: u.creditScore, hasDeposit: u.hasDeposit, isVerified: u.isVerified,
    mutedUntil: u.mutedUntil?.toISOString() ?? null,
    bannedUntil: u.bannedUntil?.toISOString() ?? null,
  });
});

export default router;
