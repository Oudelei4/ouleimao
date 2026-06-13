import { Router, type IRouter } from "express";
import { db, circlePostsTable, circleLikesTable, circleFavoritesTable, circleCommentsTable, usersTable } from "@workspace/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { count } from "drizzle-orm";
import { attachUser, requireAuth, requireNotMuted, type AuthedRequest } from "../lib/auth";
import { checkRisk } from "../lib/profanity";
import { expandMediaIds, expandMediaIdsForViewer, sanitizeOwnedMediaIds } from "./storage";
import { publicPublishLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

router.get("/circle/posts", attachUser as any, async (req: AuthedRequest, res): Promise<void> => {
  const channel = (req.query.channel as string) || "all";
  const sortKey = (req.query.sort as string) || "latest";
  const isAdmin = req.user?.role === "admin" || req.user?.role === "super_admin";
  // includeHidden 仅管理员可用；普通/匿名用户强制只看可见帖
  const includeHidden = req.query.includeHidden === "1" && isAdmin;
  const where = channel === "all"
    ? (includeHidden ? eq(circlePostsTable.isDeleted, false) : and(eq(circlePostsTable.isDeleted, false), eq(circlePostsTable.isHidden, false)))
    : (includeHidden
        ? and(eq(circlePostsTable.isDeleted, false), eq(circlePostsTable.channel, channel))
        : and(eq(circlePostsTable.isDeleted, false), eq(circlePostsTable.isHidden, false), eq(circlePostsTable.channel, channel)));
  const posts = await db.select().from(circlePostsTable).where(where).orderBy(desc(circlePostsTable.isPinned), desc(circlePostsTable.createdAt)).limit(200);

  const userIds = Array.from(new Set(posts.map(p => p.userId)));
  const users = userIds.length
    ? await db.select({ id: usersTable.id, nickname: usersTable.nickname, avatar: usersTable.avatar }).from(usersTable).where(inArray(usersTable.id, userIds))
    : [];
  const userMap = new Map(users.map(u => [u.id, u]));

  const ids = posts.map(p => p.id);
  const countMap = new Map<number, { likes: number; favs: number; comments: number }>();
  if (ids.length) {
    for (const id of ids) countMap.set(id, { likes: 0, favs: 0, comments: 0 });
    const likeRows = await db.select({ postId: circleLikesTable.postId, c: count() }).from(circleLikesTable).where(inArray(circleLikesTable.postId, ids)).groupBy(circleLikesTable.postId);
    const favRows = await db.select({ postId: circleFavoritesTable.postId, c: count() }).from(circleFavoritesTable).where(inArray(circleFavoritesTable.postId, ids)).groupBy(circleFavoritesTable.postId);
    const cmtRows = await db.select({ postId: circleCommentsTable.postId, c: count() }).from(circleCommentsTable)
      .where(and(inArray(circleCommentsTable.postId, ids), eq(circleCommentsTable.isDeleted, false), eq(circleCommentsTable.isHidden, false)))
      .groupBy(circleCommentsTable.postId);
    for (const r of likeRows) countMap.get(r.postId)!.likes = Number(r.c);
    for (const r of favRows) countMap.get(r.postId)!.favs = Number(r.c);
    for (const r of cmtRows) countMap.get(r.postId)!.comments = Number(r.c);
  }

  // V7.6-B6: 展开 mediaIds → 缩略图列表（公开列表用 public-safe 过滤）
  const out = await Promise.all(posts.map(async p => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    author: userMap.get(p.userId)?.nickname || `用户${p.userId}`,
    avatar: userMap.get(p.userId)?.avatar || null,
    likeCount: countMap.get(p.id)?.likes ?? 0,
    favoriteCount: countMap.get(p.id)?.favs ?? 0,
    commentCount: countMap.get(p.id)?.comments ?? 0,
    likes: countMap.get(p.id)?.likes ?? 0,
    replies: countMap.get(p.id)?.comments ?? 0,
    media: await expandMediaIdsForViewer((p as any).mediaIds, { viewerId: req.user?.id ?? null, isAdmin, ownerId: p.userId }),
  })));
  // V7.6-C1.4 排序（置顶帖不参与重排）
  const pinned = out.filter(p => (p as any).isPinned);
  const normal = out.filter(p => !(p as any).isPinned);
  if (sortKey === "hot") {
    normal.sort((a, b) => (b.likeCount - a.likeCount) || (b.commentCount - a.commentCount));
  } else if (sortKey === "recent_reply") {
    normal.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  res.json([...pinned, ...normal]);
});

// V7.6-B6: 我的圈子帖子（含被自己隐藏 / 已隐藏的；不含已软删除）
router.get("/circle/posts/mine", attachUser as any, requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(circlePostsTable)
    .where(and(eq(circlePostsTable.userId, req.user!.id), eq(circlePostsTable.isDeleted, false)))
    .orderBy(desc(circlePostsTable.createdAt));
  const ids = rows.map(p => p.id);
  const countMap = new Map<number, { likes: number; favs: number; comments: number }>();
  for (const id of ids) countMap.set(id, { likes: 0, favs: 0, comments: 0 });
  if (ids.length) {
    const likeRows = await db.select({ postId: circleLikesTable.postId, c: count() }).from(circleLikesTable).where(inArray(circleLikesTable.postId, ids)).groupBy(circleLikesTable.postId);
    const favRows = await db.select({ postId: circleFavoritesTable.postId, c: count() }).from(circleFavoritesTable).where(inArray(circleFavoritesTable.postId, ids)).groupBy(circleFavoritesTable.postId);
    const cmtRows = await db.select({ postId: circleCommentsTable.postId, c: count() }).from(circleCommentsTable)
      .where(and(inArray(circleCommentsTable.postId, ids), eq(circleCommentsTable.isDeleted, false)))
      .groupBy(circleCommentsTable.postId);
    for (const r of likeRows) countMap.get(r.postId)!.likes = Number(r.c);
    for (const r of favRows) countMap.get(r.postId)!.favs = Number(r.c);
    for (const r of cmtRows) countMap.get(r.postId)!.comments = Number(r.c);
  }
  const out = await Promise.all(rows.map(async p => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    likeCount: countMap.get(p.id)?.likes ?? 0,
    favoriteCount: countMap.get(p.id)?.favs ?? 0,
    commentCount: countMap.get(p.id)?.comments ?? 0,
    likes: countMap.get(p.id)?.likes ?? 0,
    replies: countMap.get(p.id)?.comments ?? 0,
    media: await expandMediaIds((p as any).mediaIds),
  })));
  res.json(out);
});

router.post(
  "/circle/posts",
  attachUser as any,
  requireAuth as any,
  requireNotMuted as any,
  publicPublishLimiter,
  async (req: AuthedRequest, res): Promise<void> => {
    const { channel, title, content, tags, mediaIds } = req.body || {};
    if (!channel || !title || !content) {
      res.status(400).json({ error: "频道、标题、正文不能为空" });
      return;
    }
    const textRisk = checkPublishTexts(title, content);
    if (!textRisk.ok) { res.status(400).json({ error: textRisk.reason }); return; }
    const risk = await checkRisk(`${title}\n${content}`);
    if (risk.riskLevel === "high") {
      res.status(400).json({ error: "内容包含禁止引流词", risk });
      return;
    }
    const cleanMediaIds = await sanitizeOwnedMediaIds(mediaIds, req.user!.id, 9);
    const [post] = await db.insert(circlePostsTable).values({
      userId: req.user!.id,
      channel: String(channel),
      title: String(title).slice(0, 200),
      content: String(content).slice(0, 5000),
      tags: Array.isArray(tags) ? tags.slice(0, 8).map(String) : [],
      mediaIds: cleanMediaIds,
      riskLevel: risk.riskLevel,
    }).returning();
    res.json({ ...post, risk });
  },
);

// V7.6-B6: 圈子帖子 PATCH — 发布者可编辑标题/正文/标签/媒体；或 action=hide/unhide
router.patch(
  "/circle/posts/:id",
  attachUser as any,
  requireAuth as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
    const [post] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, id));
    if (!post || post.isDeleted) { res.status(404).json({ error: "帖子不存在" }); return; }
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    if (post.userId !== req.user!.id && !isAdmin) { res.status(403).json({ error: "无权操作" }); return; }
    // 平台隐藏的帖子作者本人不能 unhide / 编辑（仅 admin 可恢复）
    if (post.hiddenByAdmin && !isAdmin) { res.status(403).json({ error: "该帖子已被平台隐藏，请联系客服" }); return; }

    const body = req.body || {};
    const action = String(body.action || "");
    const patch: any = {};

    if (action === "hide") {
      patch.isHidden = true;
    } else if (action === "unhide") {
      patch.isHidden = false;
    } else if (action === "delete") {
      patch.isDeleted = true;
    } else {
      // 编辑模式
      if (typeof body.title === "string") {
        const t = body.title.trim();
        if (!t) { res.status(400).json({ error: "标题不能为空" }); return; }
        patch.title = t.slice(0, 200);
      }
      if (typeof body.content === "string") {
        const c = body.content.trim();
        if (!c) { res.status(400).json({ error: "正文不能为空" }); return; }
        patch.content = c.slice(0, 5000);
      }
      if (Array.isArray(body.tags)) patch.tags = body.tags.slice(0, 8).map((s: any) => String(s).slice(0, 20));
      if (Array.isArray(body.mediaIds)) patch.mediaIds = await sanitizeOwnedMediaIds(body.mediaIds, post.userId, 9);
      // 编辑文本时再次做一遍文本风险检查
      const t = (patch.title ?? post.title) as string;
      const c = (patch.content ?? post.content) as string;
      const r = checkPublishTexts(t, c);
      if (!r.ok) { res.status(400).json({ error: r.reason }); return; }
    }

    const [updated] = await db.update(circlePostsTable).set(patch).where(eq(circlePostsTable.id, id)).returning();
    res.json({ ok: true, post: { ...updated, createdAt: updated.createdAt.toISOString() } });
  },
);

// V7.6-B6: 圈子帖子 DELETE — 软删（保留所有评论/点赞数据）
router.delete(
  "/circle/posts/:id",
  attachUser as any,
  requireAuth as any,
  async (req: AuthedRequest, res): Promise<void> => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
    const [post] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, id));
    if (!post || post.isDeleted) { res.status(404).json({ error: "帖子不存在" }); return; }
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    if (post.userId !== req.user!.id && !isAdmin) { res.status(403).json({ error: "无权操作" }); return; }
    if (post.hiddenByAdmin && !isAdmin) { res.status(403).json({ error: "该帖子已被平台隐藏，请联系客服" }); return; }
    await db.update(circlePostsTable).set({ isDeleted: true }).where(eq(circlePostsTable.id, id));
    res.json({ ok: true });
  },
);

router.post("/circle/check", async (req, res): Promise<void> => {
  const text = String(req.body?.text || "");
  const risk = await checkRisk(text);
  res.json(risk);
});

export default router;
