import { Router, type IRouter } from "express";
import { db, announcementsTable, announcementReadsTable, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, or, isNull, lte, gte, desc, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin, attachUser, type AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

// ===== Public =====

// 当前生效的公告（已发布 + 在时间窗内）
router.get("/announcements/active", attachUser as any, async (req: AuthedRequest, res): Promise<void> => {
  const now = new Date();
  const all = await db.select().from(announcementsTable)
    .where(and(
      eq(announcementsTable.status, "published"),
      or(isNull(announcementsTable.startAt), lte(announcementsTable.startAt, now))!,
      or(isNull(announcementsTable.endAt), gte(announcementsTable.endAt, now))!,
    ))
    .orderBy(desc(announcementsTable.pinned), desc(announcementsTable.createdAt))
    .limit(20);

  // 已读 set
  const userId = req.user?.id;
  let readSet = new Set<number>();
  if (userId && all.length > 0) {
    const reads = await db.select().from(announcementReadsTable)
      .where(and(eq(announcementReadsTable.userId, userId), inArray(announcementReadsTable.announcementId, all.map(a => a.id))));
    readSet = new Set(reads.map(r => r.announcementId));
  }

  res.json(all.map(a => ({
    id: a.id, title: a.title, content: a.content, kind: a.kind,
    pinned: a.pinned, popup: a.popup,
    startAt: a.startAt?.toISOString() ?? null,
    endAt: a.endAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    read: readSet.has(a.id),
  })));
});

// 标记已读（登录后）
router.post("/announcements/:id/read", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  try {
    await db.insert(announcementReadsTable).values({
      announcementId: id, userId: req.user!.id,
    }).onConflictDoNothing();
  } catch {}
  res.json({ ok: true });
});

// ===== Admin（已被 /admin 前缀的 requireAdmin 全局守护）=====

router.get("/admin/announcements", requireAdmin as any, async (_req, res): Promise<void> => {
  const items = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.createdAt)).limit(200);
  res.json(items.map(a => ({
    ...a,
    startAt: a.startAt?.toISOString() ?? null,
    endAt: a.endAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  })));
});

router.post("/admin/announcements", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const b = req.body || {};
  if (!b.title || !b.content) { res.status(400).json({ error: "请填写标题与内容" }); return; }
  const [a] = await db.insert(announcementsTable).values({
    title: String(b.title).slice(0, 80),
    content: String(b.content).slice(0, 2000),
    kind: ["normal", "warn", "festival"].includes(b.kind) ? b.kind : "normal",
    startAt: b.startAt ? new Date(b.startAt) : null,
    endAt: b.endAt ? new Date(b.endAt) : null,
    pinned: !!b.pinned,
    popup: !!b.popup,
    alsoNotify: !!b.alsoNotify,
    status: b.status === "published" ? "published" : "draft",
    createdBy: req.user!.id,
  }).returning();
  await logAdminAction(req, "announcement.create", "announcement", a.id, `${a.title} [${a.status}]`);

  // 同步通知（可选）
  if (a.status === "published" && a.alsoNotify) {
    const users = await db.select({ id: usersTable.id }).from(usersTable);
    if (users.length > 0) {
      await db.insert(notificationsTable).values(users.map(u => ({
        userId: u.id, type: "system" as const,
        title: `平台公告：${a.title}`,
        content: String(a.content).slice(0, 200),
        relatedId: a.id, relatedType: "announcement",
      })));
    }
  }
  res.status(201).json({ ...a, createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString() });
});

router.patch("/admin/announcements/:id", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [existing] = await db.select().from(announcementsTable).where(eq(announcementsTable.id, id));
  if (!existing) { res.status(404).json({ error: "不存在" }); return; }
  const b = req.body || {};
  const upd: any = { updatedAt: new Date() };
  if (b.title !== undefined) upd.title = String(b.title).slice(0, 80);
  if (b.content !== undefined) upd.content = String(b.content).slice(0, 2000);
  if (b.kind !== undefined && ["normal", "warn", "festival"].includes(b.kind)) upd.kind = b.kind;
  if (b.startAt !== undefined) upd.startAt = b.startAt ? new Date(b.startAt) : null;
  if (b.endAt !== undefined) upd.endAt = b.endAt ? new Date(b.endAt) : null;
  if (b.pinned !== undefined) upd.pinned = !!b.pinned;
  if (b.popup !== undefined) upd.popup = !!b.popup;
  if (b.alsoNotify !== undefined) upd.alsoNotify = !!b.alsoNotify;
  if (b.status !== undefined && ["draft", "published", "closed"].includes(b.status)) upd.status = b.status;
  const [next] = await db.update(announcementsTable).set(upd).where(eq(announcementsTable.id, id)).returning();
  await logAdminAction(req, "announcement.update", "announcement", id, `${next.title} [${next.status}]`);
  res.json({ ...next, createdAt: next.createdAt.toISOString(), updatedAt: next.updatedAt.toISOString() });
});

router.delete("/admin/announcements/:id", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [existing] = await db.select().from(announcementsTable).where(eq(announcementsTable.id, id));
  if (!existing) { res.status(404).json({ error: "不存在" }); return; }
  await db.delete(announcementReadsTable).where(eq(announcementReadsTable.announcementId, id));
  await db.delete(announcementsTable).where(eq(announcementsTable.id, id));
  await logAdminAction(req, "announcement.delete", "announcement", id, existing.title);
  res.json({ ok: true });
});

export default router;
