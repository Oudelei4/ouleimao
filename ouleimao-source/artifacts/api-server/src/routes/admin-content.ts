import { Router } from "express";
import { resolveMediaAssociations, serializeAssociations } from "../lib/media-associations";
import {
  db, tasksTable, circlePostsTable, servicesTable,
  worksShowcaseTable, uploadsMediaTable, usersTable,
} from "@workspace/db";
import { eq, desc, ilike, sql } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";
import { logger } from "../lib/logger";

const VERSION = "V7.7-G";

const router = Router();

type ContentItem = {
  id: number;
  type: "task" | "post" | "service" | "work" | "media";
  title: string;
  authorId: number;
  authorName: string;
  isHidden: boolean;
  status: string;
  createdAt: string;
  frontendUrl: string;
  thumbnailUrl: string | null;
  sourcePage?: string | null;
  associations?: {
    contentType: string; contentId: number; contentTitle: string;
    contentStatus: string; isHidden: boolean; isDeleted: boolean;
    authorName: string; authorId: number; frontendUrl: string;
  }[];
};

// GET /api/admin/content-unified
// qs: type=all|task|post|service|work|media  status=all|visible|hidden  page=1  q=
router.get("/admin/content-unified", async (req, res): Promise<void> => {
  const type = String(req.query["type"] || "all");
  const statusFilter = String(req.query["status"] || "all");
  const page = Math.max(1, parseInt(String(req.query["page"] || "1"), 10));
  const q = String(req.query["q"] || "").trim();
  const PAGE_SIZE = 40;
  const offset = (page - 1) * PAGE_SIZE;

  const items: ContentItem[] = [];

  try {
    // ── AI 需求 ─────────────────────────────────────────────────────────────
    if (type === "all" || type === "task") {
      const cond = q ? ilike(tasksTable.title, `%${q}%`) : sql`1=1`;
      const rows = await db
        .select({
          id: tasksTable.id, title: tasksTable.title,
          publisherId: tasksTable.publisherId, isHidden: tasksTable.isHidden,
          status: tasksTable.status, createdAt: tasksTable.createdAt,
          nickname: usersTable.nickname,
        })
        .from(tasksTable)
        .leftJoin(usersTable, eq(tasksTable.publisherId, usersTable.id))
        .where(cond)
        .orderBy(desc(tasksTable.createdAt))
        .limit(type === "all" ? 60 : PAGE_SIZE)
        .offset(type === "all" ? 0 : offset);

      for (const r of rows) {
        if (statusFilter === "hidden" && !r.isHidden) continue;
        if (statusFilter === "visible" && r.isHidden) continue;
        items.push({
          id: r.id, type: "task", title: r.title,
          authorId: r.publisherId, authorName: r.nickname ?? "未知用户",
          isHidden: r.isHidden, status: r.status,
          createdAt: r.createdAt.toISOString(),
          frontendUrl: `/tasks/${r.id}`, thumbnailUrl: null,
        });
      }
    }

    // ── 圈子帖子 ────────────────────────────────────────────────────────────
    if (type === "all" || type === "post") {
      const cond = q ? ilike(circlePostsTable.title, `%${q}%`) : sql`1=1`;
      const rows = await db
        .select({
          id: circlePostsTable.id, title: circlePostsTable.title,
          userId: circlePostsTable.userId, isHidden: circlePostsTable.isHidden,
          createdAt: circlePostsTable.createdAt, nickname: usersTable.nickname,
        })
        .from(circlePostsTable)
        .leftJoin(usersTable, eq(circlePostsTable.userId, usersTable.id))
        .where(cond)
        .orderBy(desc(circlePostsTable.createdAt))
        .limit(type === "all" ? 60 : PAGE_SIZE)
        .offset(type === "all" ? 0 : offset);

      for (const r of rows) {
        if (statusFilter === "hidden" && !r.isHidden) continue;
        if (statusFilter === "visible" && r.isHidden) continue;
        items.push({
          id: r.id, type: "post", title: r.title || "(无标题)",
          authorId: r.userId, authorName: r.nickname ?? "未知用户",
          isHidden: r.isHidden, status: r.isHidden ? "已隐藏" : "公开",
          createdAt: r.createdAt.toISOString(),
          frontendUrl: `/circle`, thumbnailUrl: null,
        });
      }
    }

    // ── 服务包 ──────────────────────────────────────────────────────────────
    if (type === "all" || type === "service") {
      const cond = q ? ilike(servicesTable.title, `%${q}%`) : sql`1=1`;
      const rows = await db
        .select({
          id: servicesTable.id, title: servicesTable.title,
          ownerId: servicesTable.ownerId, isHidden: servicesTable.isHidden,
          status: servicesTable.status, createdAt: servicesTable.createdAt,
          nickname: usersTable.nickname,
        })
        .from(servicesTable)
        .leftJoin(usersTable, eq(servicesTable.ownerId, usersTable.id))
        .where(cond)
        .orderBy(desc(servicesTable.createdAt))
        .limit(type === "all" ? 60 : PAGE_SIZE)
        .offset(type === "all" ? 0 : offset);

      for (const r of rows) {
        if (statusFilter === "hidden" && !r.isHidden) continue;
        if (statusFilter === "visible" && r.isHidden) continue;
        items.push({
          id: r.id, type: "service", title: r.title,
          authorId: r.ownerId, authorName: r.nickname ?? "未知用户",
          isHidden: r.isHidden, status: r.status,
          createdAt: r.createdAt.toISOString(),
          frontendUrl: `/services/${r.id}`, thumbnailUrl: null,
        });
      }
    }

    // ── 作品橱窗 ────────────────────────────────────────────────────────────
    if (type === "all" || type === "work") {
      const cond = q ? ilike(worksShowcaseTable.title, `%${q}%`) : sql`1=1`;
      const rows = await db
        .select({
          id: worksShowcaseTable.id, title: worksShowcaseTable.title,
          userId: worksShowcaseTable.userId, isHidden: worksShowcaseTable.isHidden,
          createdAt: worksShowcaseTable.createdAt, nickname: usersTable.nickname,
        })
        .from(worksShowcaseTable)
        .leftJoin(usersTable, eq(worksShowcaseTable.userId, usersTable.id))
        .where(cond)
        .orderBy(desc(worksShowcaseTable.createdAt))
        .limit(type === "all" ? 60 : PAGE_SIZE)
        .offset(type === "all" ? 0 : offset);

      for (const r of rows) {
        if (statusFilter === "hidden" && !r.isHidden) continue;
        if (statusFilter === "visible" && r.isHidden) continue;
        items.push({
          id: r.id, type: "work", title: r.title,
          authorId: r.userId, authorName: r.nickname ?? "未知用户",
          isHidden: r.isHidden, status: r.isHidden ? "已隐藏" : "公开",
          createdAt: r.createdAt.toISOString(),
          frontendUrl: `/profile/${r.userId}`, thumbnailUrl: null,
        });
      }
    }

    // ── 媒体文件 ────────────────────────────────────────────────────────────
    if (type === "all" || type === "media") {
      const rows = await db
        .select({
          id: uploadsMediaTable.id,
          mediaUrl: uploadsMediaTable.mediaUrl,
          ownerId: uploadsMediaTable.ownerId,
          status: uploadsMediaTable.status,
          sourcePage: uploadsMediaTable.sourcePage,
          moderationStatus: uploadsMediaTable.moderationStatus,
          kind: uploadsMediaTable.kind,
          createdAt: uploadsMediaTable.createdAt,
          nickname: usersTable.nickname,
        })
        .from(uploadsMediaTable)
        .leftJoin(usersTable, eq(uploadsMediaTable.ownerId, usersTable.id))
        .orderBy(desc(uploadsMediaTable.createdAt))
        .limit(type === "all" ? 40 : PAGE_SIZE)
        .offset(type === "all" ? 0 : offset);

      // 批量反向查找媒体关联
      const mediaIdList = rows.map(r => r.id);
      const assocMap = mediaIdList.length ? await resolveMediaAssociations(mediaIdList) : new Map();

      for (const r of rows) {
        const hidden = r.status !== "active";
        if (statusFilter === "hidden" && !hidden) continue;
        if (statusFilter === "visible" && hidden) continue;
        const assocs = serializeAssociations(assocMap.get(r.id) ?? []);
        const src = r.sourcePage ?? "未知来源";
        const assocTitle = assocs.length === 1
          ? assocs[0]!.contentTitle
          : assocs.length > 1
            ? `${assocs.length} 个来源`
            : null;
        const displayTitle = assocTitle
          ? `[${src}→${assocTitle}] ${r.kind === "image" ? "图片" : "文件"}`
          : `[${src}] ${r.kind === "image" ? "图片" : "文件"}`;
        items.push({
          id: r.id, type: "media",
          title: displayTitle,
          authorId: r.ownerId ?? 0, authorName: r.nickname ?? "未知用户",
          isHidden: hidden,
          status: r.moderationStatus === "safe" ? "正常" : r.moderationStatus,
          createdAt: r.createdAt.toISOString(),
          frontendUrl: r.mediaUrl,
          thumbnailUrl: r.kind === "image" ? r.mediaUrl : null,
          sourcePage: r.sourcePage,
          associations: assocs,
        });
      }
    }

    // 按发布时间倒序统一排序
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = items.length;
    res.json({ items, total, page, pageSize: PAGE_SIZE, version: VERSION });
  } catch (e) {
    logger.error({ err: e }, "admin content-unified list failed");
    res.status(500).json({ error: "获取内容列表失败" });
  }
});

// POST /api/admin/content-unified/:type/:id/action
// body: { action: "hide" | "restore" | "flag_violation", reason?: string }
router.post("/admin/content-unified/:type/:id/action", async (req: AuthedRequest, res): Promise<void> => {
  const { type, id: idStr } = req.params;
  const id = parseInt(String(idStr), 10);
  const { action, reason } = (req.body as { action?: string; reason?: string }) || {};

  if (!["hide", "restore", "flag_violation"].includes(action ?? "")) {
    res.status(400).json({ error: "无效操作，允许：hide / restore / flag_violation" });
    return;
  }

  const toHide = action === "hide" || action === "flag_violation";

  try {
    switch (type) {
      case "task":
        await db.update(tasksTable).set({ isHidden: toHide }).where(eq(tasksTable.id, id));
        break;
      case "post":
        await db.update(circlePostsTable).set({ isHidden: toHide }).where(eq(circlePostsTable.id, id));
        break;
      case "service":
        await db.update(servicesTable).set({ isHidden: toHide }).where(eq(servicesTable.id, id));
        break;
      case "work":
        await db.update(worksShowcaseTable).set({ isHidden: toHide }).where(eq(worksShowcaseTable.id, id));
        break;
      case "media":
        await db.update(uploadsMediaTable)
          .set({ status: toHide ? "hidden" : "active" })
          .where(eq(uploadsMediaTable.id, id));
        break;
      default:
        res.status(400).json({ error: "未知内容类型" });
        return;
    }

    const actionKey = action === "flag_violation"
      ? "content.flag_violation"
      : action === "hide" ? "content.hide" : "content.restore";

    await logAdminAction(req, actionKey, type, id, reason ?? null);
    res.json({ ok: true });
  } catch (e) {
    logger.error({ err: e }, "admin content action failed");
    res.status(500).json({ error: "操作失败" });
  }
});

export default router;
