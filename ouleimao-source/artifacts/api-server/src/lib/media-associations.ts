import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

export type MediaAssociation = {
  contentType: "task" | "post" | "service" | "resource" | "work";
  contentId: number;
  contentTitle: string;
  contentStatus: string;
  isHidden: boolean;
  isDeleted: boolean;
  authorName: string;
  authorId: number;
  frontendUrl: string;
};

/** mediaId → 引用该媒体的所有内容条目（最多 5 种来源）*/
export type MediaAssociationMap = Map<number, MediaAssociation[]>;

/**
 * 给定一批媒体 ID，反向查询哪些内容（task/post/service/resource/work）
 * 引用了它们（通过 media_ids 整型数组字段）。
 * 每个表只做一次 UNION 查询，无 N+1 问题。
 */
export async function resolveMediaAssociations(
  mediaIds: number[],
): Promise<MediaAssociationMap> {
  const result: MediaAssociationMap = new Map(mediaIds.map(id => [id, []]));
  if (!mediaIds.length) return result;

  // PostgreSQL array literal: ARRAY[1,2,3]::integer[]
  const arrLiteral = `ARRAY[${mediaIds.map(Number).filter(n => !isNaN(n) && n > 0).join(",")}]::integer[]`;

  try {
    // ── tasks ───────────────────────────────────────────────────────────────
    const taskRows = await db.execute(sql.raw(`
      SELECT t.id, t.title, t.publisher_id AS user_id, t.is_hidden,
             t.is_deleted, t.status, unnest(t.media_ids) AS media_id,
             u.nickname
      FROM tasks t
      LEFT JOIN users u ON u.id = t.publisher_id
      WHERE t.media_ids && ${arrLiteral}
    `));
    for (const r of (taskRows as any).rows ?? []) {
      const mid = Number(r.media_id);
      if (!result.has(mid)) continue;
      result.get(mid)!.push({
        contentType: "task", contentId: Number(r.id),
        contentTitle: String(r.title || "(无标题)"),
        contentStatus: String(r.status || ""),
        isHidden: Boolean(r.is_hidden),
        isDeleted: Boolean(r.is_deleted),
        authorName: r.nickname ? String(r.nickname) : `用户${r.user_id}`,
        authorId: Number(r.user_id),
        frontendUrl: `/tasks/${r.id}`,
      });
    }

    // ── circle_posts ────────────────────────────────────────────────────────
    const postRows = await db.execute(sql.raw(`
      SELECT cp.id, cp.title, cp.user_id, cp.is_hidden,
             cp.is_deleted, unnest(cp.media_ids) AS media_id, u.nickname
      FROM circle_posts cp
      LEFT JOIN users u ON u.id = cp.user_id
      WHERE cp.media_ids && ${arrLiteral}
    `));
    for (const r of (postRows as any).rows ?? []) {
      const mid = Number(r.media_id);
      if (!result.has(mid)) continue;
      result.get(mid)!.push({
        contentType: "post", contentId: Number(r.id),
        contentTitle: String(r.title || "(无标题)"),
        contentStatus: r.is_hidden ? "已隐藏" : "公开",
        isHidden: Boolean(r.is_hidden),
        isDeleted: Boolean(r.is_deleted),
        authorName: r.nickname ? String(r.nickname) : `用户${r.user_id}`,
        authorId: Number(r.user_id),
        frontendUrl: `/circle/${r.id}`,
      });
    }

    // ── services ────────────────────────────────────────────────────────────
    const svcRows = await db.execute(sql.raw(`
      SELECT s.id, s.title, s.owner_id AS user_id, s.is_hidden,
             s.is_deleted, s.status, unnest(s.media_ids) AS media_id, u.nickname
      FROM services s
      LEFT JOIN users u ON u.id = s.owner_id
      WHERE s.media_ids && ${arrLiteral}
    `));
    for (const r of (svcRows as any).rows ?? []) {
      const mid = Number(r.media_id);
      if (!result.has(mid)) continue;
      result.get(mid)!.push({
        contentType: "service", contentId: Number(r.id),
        contentTitle: String(r.title || "(无标题)"),
        contentStatus: String(r.status || ""),
        isHidden: Boolean(r.is_hidden),
        isDeleted: Boolean(r.is_deleted),
        authorName: r.nickname ? String(r.nickname) : `用户${r.user_id}`,
        authorId: Number(r.user_id),
        frontendUrl: `/services/${r.id}`,
      });
    }

    // ── resources ───────────────────────────────────────────────────────────
    const resRows = await db.execute(sql.raw(`
      SELECT r.id, r.title, r.owner_id AS user_id, r.is_hidden,
             r.is_deleted, r.status, unnest(r.media_ids) AS media_id, u.nickname
      FROM resources r
      LEFT JOIN users u ON u.id = r.owner_id
      WHERE r.media_ids && ${arrLiteral}
    `));
    for (const r of (resRows as any).rows ?? []) {
      const mid = Number(r.media_id);
      if (!result.has(mid)) continue;
      result.get(mid)!.push({
        contentType: "resource", contentId: Number(r.id),
        contentTitle: String(r.title || "(无标题)"),
        contentStatus: String(r.status || ""),
        isHidden: Boolean(r.is_hidden),
        isDeleted: Boolean(r.is_deleted),
        authorName: r.nickname ? String(r.nickname) : `用户${r.user_id}`,
        authorId: Number(r.user_id),
        frontendUrl: `/resources/${r.id}`,
      });
    }

    // ── works_showcase ──────────────────────────────────────────────────────
    const workRows = await db.execute(sql.raw(`
      SELECT ws.id, ws.title, ws.user_id, ws.is_hidden,
             false AS is_deleted, unnest(ws.media_ids) AS media_id, u.nickname
      FROM works_showcase ws
      LEFT JOIN users u ON u.id = ws.user_id
      WHERE ws.media_ids && ${arrLiteral}
    `));
    for (const r of (workRows as any).rows ?? []) {
      const mid = Number(r.media_id);
      if (!result.has(mid)) continue;
      result.get(mid)!.push({
        contentType: "work", contentId: Number(r.id),
        contentTitle: String(r.title || "(无标题)"),
        contentStatus: r.is_hidden ? "已隐藏" : "公开",
        isHidden: Boolean(r.is_hidden),
        isDeleted: false,
        authorName: r.nickname ? String(r.nickname) : `用户${r.user_id}`,
        authorId: Number(r.user_id),
        frontendUrl: `/profile/${r.user_id}`,
      });
    }
  } catch (e) {
    logger.error({ err: e }, "resolveMediaAssociations failed");
  }

  return result;
}

/** 把关联数组序列化为 JSON-safe 对象 */
export function serializeAssociations(assocs: MediaAssociation[]) {
  return assocs.map(a => ({
    contentType: a.contentType,
    contentId: a.contentId,
    contentTitle: a.contentTitle,
    contentStatus: a.contentStatus,
    isHidden: a.isHidden,
    isDeleted: a.isDeleted,
    authorName: a.authorName,
    authorId: a.authorId,
    frontendUrl: a.frontendUrl,
  }));
}
