import { Router, type IRouter } from "express";
import { db, notificationsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/notifications", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const items = await db.select().from(notificationsTable)
    .where(eq(notificationsTable.userId, uid))
    .orderBy(desc(notificationsTable.createdAt));
  res.json(items.map(n => ({
    id: n.id, userId: n.userId, type: n.type, title: n.title, content: n.content,
    isRead: n.isRead, relatedId: n.relatedId, relatedType: n.relatedType,
    createdAt: n.createdAt.toISOString(),
  })));
});

router.get("/notifications/unread-count", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const items = await db.select().from(notificationsTable)
    .where(and(eq(notificationsTable.userId, uid), eq(notificationsTable.isRead, false)));
  res.json({ count: items.length });
});

router.post("/notifications/:id/read", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  await db.update(notificationsTable).set({ isRead: true })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, req.user!.id)));
  res.json({ ok: true });
});

router.post("/notifications/read-all", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  await db.update(notificationsTable).set({ isRead: true })
    .where(eq(notificationsTable.userId, req.user!.id));
  res.json({ ok: true });
});

export default router;
