import { Router, type IRouter, type Request, type Response } from "express";
import { Readable } from "stream";
import { z } from "zod";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { requireAuth, requireAdmin, attachUser, type AuthedRequest } from "../lib/auth";
import { db, uploadsMediaTable, usersTable } from "@workspace/db";
import { eq, and, inArray, desc } from "drizzle-orm";
import { limiters } from "../lib/rate-limit";
import { logAdminAction } from "../lib/audit";

// V7.6-C1.4: MEDIA_AUTO_APPROVE=true → 新上传默认 safe，后台仍可人工驳回
// 兼容旧 MEDIA_MODERATION_ENABLED=off 写法
const MEDIA_AUTO_APPROVE =
  process.env.MEDIA_AUTO_APPROVE === "true" ||
  process.env.MEDIA_MODERATION_ENABLED === "off";
// 视为"对外可见"的状态
const PUBLIC_VISIBLE_STATUSES = new Set(["safe", "approved"]);

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

const RequestUploadUrlBody = z.object({
  name: z.string().min(1).max(256),
  size: z.number().int().positive(),
  contentType: z.string().min(1).max(128),
});

router.post("/storage/uploads/request-url", requireAuth as any, limiters.uploadSign, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  const { contentType, size } = parsed.data;
  const isImage = contentType.startsWith("image/");
  const isVideo = contentType.startsWith("video/");
  if (!isImage && !isVideo) {
    res.status(400).json({ error: "仅支持图片或视频文件" });
    return;
  }
  const limit = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
  if (size > limit) {
    res.status(400).json({ error: isVideo ? "视频不能超过 100MB" : "图片不能超过 10MB" });
    return;
  }

  try {
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
    res.json({ uploadURL, objectPath });
  } catch (error) {
    req.log.error({ err: error }, "Error generating upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
});

const RegisterMediaBody = z.object({
  objectPath: z.string().startsWith("/objects/"),
  name: z.string().min(1).max(256),
  size: z.number().int().positive(),
  contentType: z.string().min(1).max(128),
  sourcePage: z.string().max(64).optional(),
});

router.post("/uploads/media", requireAuth as any, limiters.uploadRegister, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = RegisterMediaBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "参数错误", details: parsed.error.flatten() });
    return;
  }
  const { objectPath, size, contentType, sourcePage } = parsed.data;

  // 完整性校验：拒绝伪造的 size/MIME，必须与对象存储真实 metadata 一致，且大小不超限
  let realSize = 0;
  let realContentType = contentType;
  try {
    const file = await objectStorageService.getObjectEntityFile(objectPath);
    const [exists] = await file.exists();
    if (!exists) { res.status(400).json({ error: "对象不存在，请先完成上传" }); return; }
    const [metadata] = await file.getMetadata();
    realSize = typeof metadata.size === "string" ? parseInt(metadata.size, 10) : (metadata.size || 0);
    if (metadata.contentType) realContentType = String(metadata.contentType);
  } catch (e) {
    if (e instanceof ObjectNotFoundError) { res.status(400).json({ error: "对象不存在" }); return; }
    req.log.error({ err: e }, "stat object failed");
    res.status(500).json({ error: "校验对象失败" }); return;
  }

  const isImage = realContentType.startsWith("image/");
  const isVideo = realContentType.startsWith("video/");
  if (!isImage && !isVideo) { res.status(400).json({ error: "仅支持图片或视频" }); return; }
  const limit = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
  if (realSize > limit) {
    res.status(400).json({ error: isVideo ? "视频不能超过 100MB" : "图片不能超过 10MB" }); return;
  }
  // 客户端声明的 size 应与真实 size 一致（容许 0，作为兼容）；MIME 必须以同一大类开头（image/* 或 video/*）
  if (size > 0 && Math.abs(size - realSize) > 0) {
    res.status(400).json({ error: "文件大小不一致" }); return;
  }
  const declaredKind = contentType.startsWith("video/") ? "video" : "image";
  const realKind = isVideo ? "video" : "image";
  if (declaredKind !== realKind) { res.status(400).json({ error: "文件类型不一致" }); return; }

  const mediaUrl = `/api/storage${objectPath}`;
  // V7.6-B6: 新上传默认 pending（公开列表不可见；作者本人 + 管理员可见）
  const initialModeration = MEDIA_AUTO_APPROVE ? "safe" : "pending";
  const [row] = await db.insert(uploadsMediaTable).values({
    ownerId: req.user!.id,
    mediaKey: objectPath,
    mediaUrl,
    kind: realKind,
    mimeType: realContentType,
    sizeBytes: realSize,
    sourcePage: sourcePage ?? null,
    status: "active",
    moderationStatus: initialModeration,
  }).returning();
  res.json({
    id: row.id,
    mediaKey: row.mediaKey,
    mediaUrl: row.mediaUrl,
    kind: row.kind,
    moderationStatus: row.moderationStatus,
  });
});

export type ExpandedMedia = { id: number; mediaUrl: string; kind: string; mimeType: string | null; moderationStatus?: string };

// 把 mediaIds 数组展开成 [{id, mediaUrl, kind, mimeType}] 列表，按数组顺序保留。
// 默认行为：仅返回 moderationStatus IN (safe, approved) 的素材（即公开可见）。
// 作者/管理员需看 pending/rejected 的请使用 expandMediaIdsForViewer。
export async function expandMediaIds(rawIds: any): Promise<ExpandedMedia[]> {
  if (!Array.isArray(rawIds) || rawIds.length === 0) return [];
  const ids = rawIds.filter((n: any) => Number.isInteger(n) && n > 0) as number[];
  if (ids.length === 0) return [];
  const rows = await db.select({
    id: uploadsMediaTable.id,
    mediaUrl: uploadsMediaTable.mediaUrl,
    kind: uploadsMediaTable.kind,
    mimeType: uploadsMediaTable.mimeType,
    status: uploadsMediaTable.status,
    moderationStatus: uploadsMediaTable.moderationStatus,
  }).from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, ids));
  const map = new Map(rows
    .filter(r => r.status === "active" && PUBLIC_VISIBLE_STATUSES.has(r.moderationStatus))
    .map(r => [r.id, r]));
  return ids.map(id => map.get(id)).filter(Boolean).map(r => ({
    id: r!.id, mediaUrl: r!.mediaUrl, kind: r!.kind, mimeType: r!.mimeType,
    moderationStatus: r!.moderationStatus,
  }));
}

// V7.6-B6: 按"查看者"展开 — 作者本人 / 管理员 可见 pending/rejected（但 rejected 会带 badge）
export async function expandMediaIdsForViewer(
  rawIds: any,
  ctx: { viewerId: number | null; isAdmin: boolean; ownerId?: number | null },
): Promise<ExpandedMedia[]> {
  if (!Array.isArray(rawIds) || rawIds.length === 0) return [];
  const ids = rawIds.filter((n: any) => Number.isInteger(n) && n > 0) as number[];
  if (ids.length === 0) return [];
  const rows = await db.select({
    id: uploadsMediaTable.id,
    mediaUrl: uploadsMediaTable.mediaUrl,
    kind: uploadsMediaTable.kind,
    mimeType: uploadsMediaTable.mimeType,
    status: uploadsMediaTable.status,
    moderationStatus: uploadsMediaTable.moderationStatus,
    ownerId: uploadsMediaTable.ownerId,
  }).from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, ids));
  const canSeeAll = ctx.isAdmin || (ctx.viewerId && ctx.ownerId && ctx.viewerId === ctx.ownerId);
  const map = new Map(rows
    .filter(r => r.status === "active")
    .filter(r => canSeeAll || PUBLIC_VISIBLE_STATUSES.has(r.moderationStatus) || (ctx.viewerId && r.ownerId === ctx.viewerId))
    .map(r => [r.id, r]));
  return ids.map(id => map.get(id)).filter(Boolean).map(r => ({
    id: r!.id, mediaUrl: r!.mediaUrl, kind: r!.kind, mimeType: r!.mimeType,
    moderationStatus: r!.moderationStatus,
  }));
}

// 校验一组 mediaIds 是否全部由当前用户上传且有效，返回 sanitized id 列表
export async function sanitizeOwnedMediaIds(rawIds: any, ownerId: number, max = 12): Promise<number[]> {
  if (!Array.isArray(rawIds) || rawIds.length === 0) return [];
  const ids = Array.from(new Set(rawIds.filter((n: any) => Number.isInteger(n) && n > 0))).slice(0, max) as number[];
  if (ids.length === 0) return [];
  const { inArray } = await import("drizzle-orm");
  const rows = await db.select({ id: uploadsMediaTable.id, ownerId: uploadsMediaTable.ownerId, status: uploadsMediaTable.status })
    .from(uploadsMediaTable).where(inArray(uploadsMediaTable.id, ids));
  return rows.filter(r => r.ownerId === ownerId && r.status === "active").map(r => r.id);
}

// ─── V7.6-B6 后台媒体审核 ─────────────────────────────────────────────────
const ALLOWED_MOD_STATUS = ["pending", "safe", "rejected", "review"] as const;
type ModStatus = typeof ALLOWED_MOD_STATUS[number];

router.get("/admin/media-reviews", attachUser as any, requireAdmin as any, async (req: AuthedRequest, res: Response): Promise<void> => {
  const statusFilter = typeof req.query.status === "string" && (ALLOWED_MOD_STATUS as readonly string[]).includes(req.query.status)
    ? (req.query.status as ModStatus)
    : "pending";
  const limit = Math.min(parseInt(String(req.query.limit || "100"), 10) || 100, 200);
  const rows = await db.select().from(uploadsMediaTable)
    .where(and(eq(uploadsMediaTable.status, "active"), eq(uploadsMediaTable.moderationStatus, statusFilter)))
    .orderBy(desc(uploadsMediaTable.createdAt))
    .limit(limit);
  const ownerIds = Array.from(new Set(rows.map(r => r.ownerId).filter(Boolean) as number[]));
  const owners = ownerIds.length
    ? await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(inArray(usersTable.id, ownerIds))
    : [];
  const ownerMap = new Map(owners.map(u => [u.id, u]));
  res.json({
    status: statusFilter,
    total: rows.length,
    items: rows.map(r => ({
      id: r.id,
      mediaUrl: r.mediaUrl,
      kind: r.kind,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      sourcePage: r.sourcePage,
      moderationStatus: r.moderationStatus,
      moderationReason: r.moderationReason,
      moderatedAt: r.moderatedAt?.toISOString() ?? null,
      moderatedBy: r.moderatedBy,
      ownerId: r.ownerId,
      ownerNickname: r.ownerId ? ownerMap.get(r.ownerId)?.nickname ?? `用户${r.ownerId}` : "匿名",
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

const ReviewActionBody = z.object({
  action: z.enum(["approve", "reject", "review"]),
  reason: z.string().max(500).optional(),
});

router.post("/admin/media-reviews/:id/review", attachUser as any, requireAdmin as any, async (req: AuthedRequest, res: Response): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "无效的素材 ID" }); return; }
  const parsed = ReviewActionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "参数错误", details: parsed.error.flatten() }); return; }
  const [row] = await db.select().from(uploadsMediaTable).where(eq(uploadsMediaTable.id, id));
  if (!row) { res.status(404).json({ error: "素材不存在" }); return; }
  const newStatus = parsed.data.action === "approve" ? "safe" : parsed.data.action === "reject" ? "rejected" : "review";
  const [updated] = await db.update(uploadsMediaTable).set({
    moderationStatus: newStatus,
    moderationReason: parsed.data.reason ?? null,
    moderatedAt: new Date(),
    moderatedBy: req.user!.id,
  }).where(eq(uploadsMediaTable.id, id)).returning();
  await logAdminAction(req, `media.${parsed.data.action}`, "uploads_media", id,
    `${row.moderationStatus} → ${newStatus}${parsed.data.reason ? ` · ${parsed.data.reason}` : ""}`);
  res.json({ ok: true, id: updated.id, moderationStatus: updated.moderationStatus });
});

router.get("/uploads/media/:id", attachUser as any, async (req: AuthedRequest, res: Response): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [row] = await db.select().from(uploadsMediaTable).where(eq(uploadsMediaTable.id, id));
  if (!row || row.status !== "active") { res.status(404).json({ error: "not found" }); return; }
  // V7.6-B6: 媒体单查接口按审核状态收口 — 非 safe/approved 仅作者/管理员可见
  const isAdmin = req.user?.role === "admin" || req.user?.role === "super_admin";
  const isOwner = req.user?.id && req.user.id === row.ownerId;
  if (!PUBLIC_VISIBLE_STATUSES.has(row.moderationStatus) && !isOwner && !isAdmin) {
    res.status(404).json({ error: "not found" }); return;
  }
  res.json({
    id: row.id, mediaKey: row.mediaKey, mediaUrl: row.mediaUrl, kind: row.kind, mimeType: row.mimeType,
    moderationStatus: row.moderationStatus,
  });
});

// 公开服务对象（内测期所有上传都视为公开素材，便于浏览；后续可按 ACL 收口）
router.get("/storage/objects/*path", async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join("/") : raw;
    const objectPath = `/objects/${wildcardPath}`;
    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Object not found" });
      return;
    }
    req.log.error({ err: error }, "Error serving object");
    res.status(500).json({ error: "Failed to serve object" });
  }
});

export default router;
