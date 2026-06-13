/**
 * V7.7-D1 媒体审核专用端点
 * GET  /api/admin/media-reviews  — 带精准关联的媒体列表
 * POST /api/admin/media-reviews/:id/moderate — approve/reject + 写 audit_logs
 */
import { Router } from "express";
import { db, uploadsMediaTable, usersTable } from "@workspace/db";
import { sql, desc, eq, and, inArray } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";
import { resolveMediaAssociations, serializeAssociations } from "../lib/media-associations";
import { logger } from "../lib/logger";

const router = Router();

// GET /api/admin/media-reviews
// qs: status=all|active|hidden  kind=all|image|video|file  modStatus=all|safe|pending|review|rejected  page=1
router.get("/admin/media-reviews", async (req, res): Promise<void> => {
  try {
    const { status, kind, modStatus } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(String(req.query["page"] ?? "1"), 10));
    const PAGE_SIZE = 24;

    const conds: ReturnType<typeof eq>[] = [];
    if (status && ["active", "hidden", "deleted"].includes(status))
      conds.push(eq(uploadsMediaTable.status, status));
    if (kind && ["image", "video", "file"].includes(kind))
      conds.push(eq(uploadsMediaTable.kind, kind));
    if (modStatus && ["safe", "pending", "review", "rejected"].includes(modStatus))
      conds.push(eq(uploadsMediaTable.moderationStatus, modStatus));

    const where = conds.length ? and(...conds) : undefined;

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(uploadsMediaTable)
      .where(where as any);

    const rows = await db
      .select()
      .from(uploadsMediaTable)
      .where(where as any)
      .orderBy(desc(uploadsMediaTable.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE);

    const ownerIds = Array.from(new Set(rows.map(r => r.ownerId).filter(Boolean))) as number[];
    const owners = ownerIds.length
      ? await db.select({ id: usersTable.id, nickname: usersTable.nickname })
          .from(usersTable).where(inArray(usersTable.id, ownerIds))
      : [];
    const ownerMap = new Map(owners.map(o => [o.id, o.nickname]));

    const mediaIdList = rows.map(r => r.id);
    const assocMap = mediaIdList.length ? await resolveMediaAssociations(mediaIdList) : new Map();

    const items = rows.map(r => ({
      id: r.id,
      mediaUrl: r.mediaUrl,
      kind: r.kind,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      width: r.width,
      height: r.height,
      ownerId: r.ownerId,
      ownerNickname: r.ownerId ? (ownerMap.get(r.ownerId) ?? `用户${r.ownerId}`) : "匿名",
      sourcePage: r.sourcePage,
      status: r.status,
      moderationStatus: r.moderationStatus,
      moderationReason: r.moderationReason,
      createdAt: r.createdAt.toISOString(),
      associations: serializeAssociations(assocMap.get(r.id) ?? []),
    }));

    res.json({ items, total, page, pageSize: PAGE_SIZE });
  } catch (e) {
    logger.error({ err: e }, "admin/media-reviews GET failed");
    res.status(500).json({ error: "查询失败" });
  }
});

// POST /api/admin/media-reviews/:id/moderate
// body: { action: "approve" | "reject", reason?: string }
router.post("/admin/media-reviews/:id/moderate", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params["id"]), 10);
  const { action, reason } = (req.body as { action?: string; reason?: string }) || {};

  if (!["approve", "reject"].includes(action ?? "")) {
    res.status(400).json({ error: "action 必须是 approve 或 reject" });
    return;
  }

  try {
    const newModStatus = action === "approve" ? "safe" : "rejected";
    await db.update(uploadsMediaTable)
      .set({
        moderationStatus: newModStatus,
        moderationReason: action === "reject" ? (reason ?? null) : null,
        moderatedAt: new Date(),
        moderatedBy: req.user?.id ?? null,
      })
      .where(eq(uploadsMediaTable.id, id));

    await logAdminAction(req, `media.${action}`, "uploads_media", id, reason ?? null);
    res.json({ ok: true });
  } catch (e) {
    logger.error({ err: e }, "admin/media-reviews moderate failed");
    res.status(500).json({ error: "操作失败" });
  }
});

export default router;
