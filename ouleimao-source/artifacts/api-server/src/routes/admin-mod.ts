import { Router, type IRouter } from "express";
import { db, circlePostsTable, profanityWordsTable, usersTable, messageRiskLogsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { clearProfanityCache } from "../lib/profanity";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

router.get("/admin/posts", async (_req, res): Promise<void> => {
  const posts = await db.select().from(circlePostsTable).orderBy(desc(circlePostsTable.createdAt)).limit(200);
  res.json(posts.map(p => ({ ...p, createdAt: p.createdAt.toISOString() })));
});

router.post("/admin/posts/:id/hide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circlePostsTable).set({ isHidden: true }).where(eq(circlePostsTable.id, id));
  await logAdminAction(req, "post.hide", "circle_post", id, req.body?.reason ?? null);
  res.json({ ok: true });
});

router.post("/admin/posts/:id/unhide", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circlePostsTable).set({ isHidden: false }).where(eq(circlePostsTable.id, id));
  await logAdminAction(req, "post.unhide", "circle_post", id, null);
  res.json({ ok: true });
});

router.post("/admin/posts/:id/delete", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(circlePostsTable).set({ isDeleted: true }).where(eq(circlePostsTable.id, id));
  await logAdminAction(req, "post.delete", "circle_post", id, req.body?.reason ?? null);
  res.json({ ok: true });
});

router.get("/admin/profanity", async (_req, res): Promise<void> => {
  const rows = await db.select().from(profanityWordsTable).orderBy(desc(profanityWordsTable.createdAt));
  res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

router.post("/admin/profanity", async (req: AuthedRequest, res): Promise<void> => {
  const { word, category, severity } = req.body || {};
  if (!word) { res.status(400).json({ error: "关键词不能为空" }); return; }
  try {
    const [row] = await db.insert(profanityWordsTable).values({
      word: String(word).trim(),
      category: String(category || "引流"),
      severity: String(severity || "medium"),
    }).returning();
    clearProfanityCache();
    await logAdminAction(req, "profanity.add", "profanity_word", row.id, `${row.word} (${row.severity})`);
    res.json(row);
  } catch (e: any) {
    res.status(409).json({ error: "该词已存在" });
  }
});

router.delete("/admin/profanity/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [existing] = await db.select().from(profanityWordsTable).where(eq(profanityWordsTable.id, id));
  await db.delete(profanityWordsTable).where(eq(profanityWordsTable.id, id));
  clearProfanityCache();
  await logAdminAction(req, "profanity.delete", "profanity_word", id, existing?.word ?? null);
  res.json({ ok: true });
});

router.post("/admin/profanity/:id/toggle", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const [row] = await db.select().from(profanityWordsTable).where(eq(profanityWordsTable.id, id));
  if (!row) { res.status(404).json({ error: "未找到" }); return; }
  const next = !row.enabled;
  await db.update(profanityWordsTable).set({ enabled: next }).where(eq(profanityWordsTable.id, id));
  clearProfanityCache();
  await logAdminAction(req, next ? "profanity.enable" : "profanity.disable", "profanity_word", id, row.word);
  res.json({ ok: true });
});

router.post("/admin/users/:id/mute", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const days = Number(req.body?.days) || 7;
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.update(usersTable).set({ mutedUntil: until }).where(eq(usersTable.id, id));
  await logAdminAction(req, "user.mute", "user", id, `禁言 ${days} 天 · 至 ${until.toISOString()}${req.body?.reason ? " · " + req.body.reason : ""}`);
  res.json({ ok: true, until: until.toISOString() });
});

router.post("/admin/users/:id/unmute", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(usersTable).set({ mutedUntil: null }).where(eq(usersTable.id, id));
  await logAdminAction(req, "user.unmute", "user", id, null);
  res.json({ ok: true });
});

router.post("/admin/users/:id/ban", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const days = Number(req.body?.days) || 30;
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.update(usersTable).set({ bannedUntil: until, status: "banned" }).where(eq(usersTable.id, id));
  await logAdminAction(req, "user.ban", "user", id, `封禁 ${days} 天 · 至 ${until.toISOString()}${req.body?.reason ? " · " + req.body.reason : ""}`);
  res.json({ ok: true, until: until.toISOString() });
});

router.post("/admin/users/:id/unban", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  await db.update(usersTable).set({ bannedUntil: null, status: "active" }).where(eq(usersTable.id, id));
  await logAdminAction(req, "user.unban", "user", id, null);
  res.json({ ok: true });
});

router.get("/admin/risk-logs", async (_req, res): Promise<void> => {
  const rows = await db.select().from(messageRiskLogsTable).orderBy(desc(messageRiskLogsTable.createdAt)).limit(100);
  res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

export default router;
