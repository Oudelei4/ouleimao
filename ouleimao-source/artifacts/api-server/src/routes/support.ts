import { Router, type IRouter } from "express";
import { db, supportTicketsTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { logAdminAction } from "../lib/audit";
import { sanitizeOwnedMediaIds, expandMediaIds } from "./storage";

const router: IRouter = Router();

const ALLOWED_TYPES = [
  "账号问题", "发布问题", "投稿活动", "内容审核",
  "交易沟通", "上传问题", "举报补充", "其他问题",
];
const ALLOWED_STATUS = ["pending", "processing", "resolved", "closed"];
const ALLOWED_RELATED_TYPES = [
  "creator_boost_submission", "task", "task_submission", "order_intent",
  "order", "report", "feedback", "other",
];
const STATUS_LABEL: Record<string, string> = {
  pending: "待处理", processing: "处理中", resolved: "已解决", closed: "已关闭",
};

router.post("/support/tickets", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const { type, title, content, contact, mediaIds, relatedType, relatedId, pageUrl } = req.body || {};
  if (!type || !ALLOWED_TYPES.includes(String(type))) {
    res.status(400).json({ error: "请选择有效的问题类型" }); return;
  }
  if (!title || String(title).trim().length < 2) {
    res.status(400).json({ error: "请填写问题标题（至少 2 个字）" }); return;
  }
  if (!content || String(content).trim().length < 5) {
    res.status(400).json({ error: "问题描述至少 5 个字" }); return;
  }
  let cleanRelatedType: string | null = null;
  let cleanRelatedId: number | null = null;
  if (relatedType) {
    if (!ALLOWED_RELATED_TYPES.includes(String(relatedType))) {
      res.status(400).json({ error: "无效的关联对象类型" }); return;
    }
    cleanRelatedType = String(relatedType);
    if (relatedId !== undefined && relatedId !== null && relatedId !== "") {
      const n = Number(relatedId);
      if (!Number.isInteger(n) || n <= 0) {
        res.status(400).json({ error: "关联对象 ID 必须是正整数" }); return;
      }
      cleanRelatedId = n;
    }
  }

  const cleanMediaIds = await sanitizeOwnedMediaIds(mediaIds, req.user!.id, 6);

  const [row] = await db.insert(supportTicketsTable).values({
    userId: req.user!.id,
    type: String(type),
    title: String(title).trim().slice(0, 120),
    content: String(content).slice(0, 2000),
    contact: contact ? String(contact).slice(0, 100) : null,
    mediaIds: cleanMediaIds,
    relatedType: cleanRelatedType,
    relatedId: cleanRelatedId,
    pageUrl: pageUrl ? String(pageUrl).slice(0, 500) : null,
  }).returning();

  await logActivity({
    actorUserId: req.user!.id,
    action: "support.submit",
    targetType: "support_ticket",
    targetId: row.id,
    note: `${type} · ${String(title).slice(0, 40)}`,
  });

  res.status(201).json({
    id: row.id, status: row.status,
    statusLabel: STATUS_LABEL[row.status] ?? row.status,
    createdAt: row.createdAt.toISOString(),
  });
});

router.get("/support/tickets/my", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(supportTicketsTable)
    .where(eq(supportTicketsTable.userId, req.user!.id))
    .orderBy(desc(supportTicketsTable.createdAt));
  const out = await Promise.all(rows.map(async r => ({
    id: r.id, type: r.type, title: r.title, content: r.content,
    contact: r.contact, relatedType: r.relatedType, relatedId: r.relatedId,
    pageUrl: r.pageUrl,
    status: r.status, statusLabel: STATUS_LABEL[r.status] ?? r.status,
    adminReply: r.adminReply,
    handledAt: r.handledAt?.toISOString() ?? null,
    media: await expandMediaIds(r.mediaIds),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  })));
  res.json(out);
});

// Admin endpoints (also globally guarded by router.use("/admin", requireAdmin) in routes/index.ts)
router.get("/admin/support-tickets", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  const type = typeof req.query.type === "string" ? req.query.type : null;
  const conds: any[] = [];
  if (status && ALLOWED_STATUS.includes(status)) conds.push(eq(supportTicketsTable.status, status));
  if (type && ALLOWED_TYPES.includes(type)) conds.push(eq(supportTicketsTable.type, type));
  const where = conds.length === 0 ? undefined : conds.length === 1 ? conds[0] : and(...conds);
  const rows = await (where
    ? db.select().from(supportTicketsTable).where(where).orderBy(desc(supportTicketsTable.createdAt))
    : db.select().from(supportTicketsTable).orderBy(desc(supportTicketsTable.createdAt)));
  const out = await Promise.all(rows.map(async r => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.userId));
    return {
      id: r.id, userId: r.userId,
      userNickname: u?.nickname ?? "未知用户",
      type: r.type, title: r.title, content: r.content,
      contact: r.contact, relatedType: r.relatedType, relatedId: r.relatedId,
      pageUrl: r.pageUrl,
      status: r.status, statusLabel: STATUS_LABEL[r.status] ?? r.status,
      adminReply: r.adminReply, adminNote: r.adminNote,
      handledBy: r.handledBy,
      handledAt: r.handledAt?.toISOString() ?? null,
      media: await expandMediaIds(r.mediaIds),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }));
  res.json(out);
});

router.patch("/admin/support-tickets/:id", requireAdmin as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "无效的工单 ID" }); return; }
  const { status, adminReply, adminNote } = req.body || {};
  const patch: any = { updatedAt: new Date() };
  const actions: string[] = [];
  if (status) {
    if (!ALLOWED_STATUS.includes(status)) { res.status(400).json({ error: "无效的工单状态" }); return; }
    patch.status = status;
    patch.handledBy = req.user!.id;
    patch.handledAt = new Date();
    actions.push(`状态→${STATUS_LABEL[status] ?? status}`);
  }
  if (typeof adminReply === "string") {
    patch.adminReply = adminReply.slice(0, 2000);
    actions.push(adminReply ? "回复用户" : "清空回复");
  }
  if (typeof adminNote === "string") {
    patch.adminNote = adminNote.slice(0, 500);
    actions.push("更新内部备注");
  }
  const [updated] = await db.update(supportTicketsTable)
    .set(patch).where(eq(supportTicketsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "工单不存在" }); return; }
  await logAdminAction(req, "support.update", "support_ticket", id, actions.join(" · ") || null);
  res.json({
    ok: true, status: updated.status,
    statusLabel: STATUS_LABEL[updated.status] ?? updated.status,
  });
});

export default router;
