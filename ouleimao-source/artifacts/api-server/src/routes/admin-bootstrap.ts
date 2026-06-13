import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, or, sql } from "drizzle-orm";
import { hashPassword } from "../lib/auth";
import { nextHandle } from "../lib/handle";

const router: IRouter = Router();

// V7.1 一次性 bootstrap：仅在没有任何 super_admin 时可用，且需要 BOOTSTRAP_TOKEN 校验
router.get("/admin/bootstrap/status", async (_req, res): Promise<void> => {
  const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "super_admin"));
  res.json({
    superAdminExists: c > 0,
    bootstrapTokenConfigured: !!process.env.BOOTSTRAP_TOKEN,
  });
});

router.post("/admin/bootstrap", async (req, res): Promise<void> => {
  try {
    const expected = process.env.BOOTSTRAP_TOKEN;
    if (!expected) {
      res.status(500).json({ error: "BOOTSTRAP_TOKEN 环境变量未配置，无法初始化超级管理员" });
      return;
    }
    const { token, account, password, nickname, email } = req.body || {};
    if (!token || token !== expected) {
      res.status(403).json({ error: "BOOTSTRAP_TOKEN 校验失败" });
      return;
    }
    const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "super_admin"));
    if (c > 0) {
      res.status(403).json({ error: "已存在超级管理员，bootstrap 接口已自动失效" });
      return;
    }
    if (!account || typeof account !== "string" || account.length < 3) {
      res.status(400).json({ error: "account 至少 3 个字符" });
      return;
    }
    if (!password || typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "password 至少 8 个字符" });
      return;
    }
    const exists = await db.select().from(usersTable).where(or(eq(usersTable.account, account), eq(usersTable.email, email ?? "")));
    if (exists.length > 0) {
      res.status(409).json({ error: "账号或邮箱已存在" });
      return;
    }
    const passwordHash = hashPassword(password);
    const handle = await nextHandle();
    const [u] = await db.insert(usersTable).values({
      nickname: nickname || account,
      handle,
      role: "super_admin",
      account,
      passwordHash,
      email: email || null,
      isVerified: true,
      status: "active",
    }).returning({ id: usersTable.id, account: usersTable.account, role: usersTable.role });
    console.log("[admin.bootstrap] created super admin id=", u.id);
    res.status(201).json({ ok: true, id: u.id, account: u.account, role: u.role });
  } catch (e) {
    console.error("[admin.bootstrap]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

export default router;
