import { Router, type IRouter } from "express";
import { db, feedbacksTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { logAdminAction } from "../lib/audit";
import { limiters } from "../lib/rate-limit";

const router: IRouter = Router();

const ALLOWED_TYPES = ["功能建议", "BUG反馈", "内容问题", "交易纠纷", "其他"];
const ALLOWED_STATUS = ["待处理", "处理中", "已处理", "已关闭"];

router.post("/feedbacks", limiters.feedback, async (req, res): Promise<void> => {
  const { type, content, contact, relatedPage, attachmentUrl } = req.body || {};
  if (!type || !ALLOWED_TYPES.includes(String(type))) { res.status(400).json({ error: "请选择有效的反馈类型" }); return; }
  if (!content || String(content).trim().length < 5) { res.status(400).json({ error: "内容至少 5 个字" }); return; }

  const userId = (req as AuthedRequest).user?.id ?? null;
  const [row] = await db.insert(feedbacksTable).values({
    userId,
    type: String(type),
    content: String(content).slice(0, 2000),
    contact: contact ? String(contact).slice(0, 100) : null,
    relatedPage: relatedPage ? String(relatedPage).slice(0, 200) : null,
    attachmentUrl: attachmentUrl ? String(attachmentUrl).slice(0, 500) : null,
  }).returning();

  if (userId) {
    await logActivity({
      actorUserId: userId,
      action: "feedback.submit",
      targetType: "feedback",
      targetId: row.id,
      note: `${type}: ${String(content).slice(0, 60)}`,
    });
  }
  res.status(201).json({ id: row.id, status: row.status, createdAt: row.createdAt.toISOString() });
});

router.get("/feedbacks/mine", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(feedbacksTable)
    .where(eq(feedbacksTable.userId, req.user!.id))
    .orderBy(desc(feedbacksTable.createdAt));
  res.json(rows.map(r => ({
    id: r.id, type: r.type, content: r.content, status: r.status,
    adminNote: r.adminNote, createdAt: r.createdAt.toISOString(),
  })));
});

router.get("/admin/feedbacks", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  let rows = await db.select().from(feedbacksTable).orderBy(desc(feedbacksTable.createdAt));
  if (status) rows = rows.filter(r => r.status === status);
  const out = await Promise.all(rows.map(async r => {
    const [u] = r.userId ? await db.select().from(usersTable).where(eq(usersTable.id, r.userId)) : [];
    return {
      id: r.id, userId: r.userId, userNickname: u?.nickname ?? "匿名",
      type: r.type, content: r.content, contact: r.contact,
      relatedPage: r.relatedPage, attachmentUrl: r.attachmentUrl,
      status: r.status, adminNote: r.adminNote,
      createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
    };
  }));
  res.json(out);
});

router.patch("/admin/feedbacks/:id", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const { status, adminNote } = req.body || {};
  const patch: any = { updatedAt: new Date() };
  if (status) {
    if (!ALLOWED_STATUS.includes(status)) { res.status(400).json({ error: "无效的状态" }); return; }
    patch.status = status;
  }
  if (typeof adminNote === "string") patch.adminNote = adminNote.slice(0, 500);
  const [updated] = await db.update(feedbacksTable).set(patch).where(eq(feedbacksTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "反馈不存在" }); return; }
  await logAdminAction(req, "feedback.update", "feedback", id, `状态→${status ?? "（未变）"}; 备注→${adminNote?.slice(0,40) ?? "-"}`);
  res.json({ ok: true, status: updated.status });
});

export default router;
