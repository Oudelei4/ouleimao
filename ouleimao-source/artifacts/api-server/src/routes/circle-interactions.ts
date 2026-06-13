import { Router, type IRouter } from "express";
import {
  db, circlePostsTable, circleLikesTable, circleFavoritesTable, circleCommentsTable, usersTable,
  notificationsTable,
} from "@workspace/db";
import { and, desc, eq, sql, inArray, count } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { expandMediaIdsForViewer } from "./storage";

const router: IRouter = Router();

async function loadVisiblePost(postId: number, userId: number | null, isAdmin: boolean) {
  const [post] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, postId));
  if (!post || post.isDeleted) return null;
  if (post.isHidden && !isAdmin && post.userId !== userId) return null;
  return post;
}

async function getEnrichedPost(postId: number, userId: number | null, isAdmin: boolean) {
  const [post] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, postId));
  if (!post || post.isDeleted) return null;
  if (post.isHidden && !isAdmin && post.userId !== userId) return null;
  // V7.6-B9: 详情页透出 media，使用 viewer-aware 过滤（作者/管理员可见 pending）
  const media = await expandMediaIdsForViewer((post as any).mediaIds, { viewerId: userId, isAdmin, ownerId: post.userId });
  const [author] = await db.select({
    id: usersTable.id, nickname: usersTable.nickname, avatar: usersTable.avatar,
  }).from(usersTable).where(eq(usersTable.id, post.userId));
  const [likeCount] = await db.select({ c: sql<number>`count(*)::int` }).from(circleLikesTable).where(eq(circleLikesTable.postId, postId));
  const [favCount] = await db.select({ c: sql<number>`count(*)::int` }).from(circleFavoritesTable).where(eq(circleFavoritesTable.postId, postId));
  const [commentCount] = await db.select({ c: sql<number>`count(*)::int` }).from(circleCommentsTable)
    .where(and(eq(circleCommentsTable.postId, postId), eq(circleCommentsTable.isDeleted, false), eq(circleCommentsTable.isHidden, false)));
  let liked = false, favorited = false;
  if (userId) {
    const [l] = await db.select({ id: circleLikesTable.id }).from(circleLikesTable)
      .where(and(eq(circleLikesTable.postId, postId), eq(circleLikesTable.userId, userId)));
    liked = !!l;
    const [f] = await db.select({ id: circleFavoritesTable.id }).from(circleFavoritesTable)
      .where(and(eq(circleFavoritesTable.postId, postId), eq(circleFavoritesTable.userId, userId)));
    favorited = !!f;
  }
  return {
    ...post,
    createdAt: post.createdAt.toISOString(),
    author: author?.nickname ?? `用户${post.userId}`,
    avatar: author?.avatar ?? null,
    likeCount: likeCount?.c ?? 0,
    favoriteCount: favCount?.c ?? 0,
    commentCount: commentCount?.c ?? 0,
    liked, favorited,
    media,
  };
}

// 我的帖子列表（必须放 /:id 之前）
router.get("/circle/posts/mine", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const rows = await db.select().from(circlePostsTable)
      .where(and(eq(circlePostsTable.userId, uid), eq(circlePostsTable.isDeleted, false)))
      .orderBy(desc(circlePostsTable.createdAt)).limit(200);
    const ids = rows.map(r => r.id);
    let countMap = new Map<number, { likes: number; favs: number; comments: number }>();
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
    res.json(rows.map(p => ({
      ...p, createdAt: p.createdAt.toISOString(),
      likeCount: countMap.get(p.id)?.likes ?? 0,
      favoriteCount: countMap.get(p.id)?.favs ?? 0,
      commentCount: countMap.get(p.id)?.comments ?? 0,
    })));
  } catch (e) { console.error("[circle/posts/mine]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 详情
router.get("/circle/posts/:id", async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const isAdmin = req.user?.role === "admin" || req.user?.role === "super_admin";
    const post = await getEnrichedPost(id, req.user?.id ?? null, isAdmin);
    if (!post) { res.status(404).json({ error: "帖子不存在或已下架" }); return; }
    res.json(post);
  } catch (e) { console.error("[circle/posts/:id]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 评论列表
router.get("/circle/posts/:id/comments", async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const isAdmin = req.user?.role === "admin" || req.user?.role === "super_admin";
    const post = await loadVisiblePost(id, req.user?.id ?? null, isAdmin);
    if (!post) { res.status(404).json({ error: "帖子不存在或已下架" }); return; }
    const comments = await db.select().from(circleCommentsTable)
      .where(and(eq(circleCommentsTable.postId, id), eq(circleCommentsTable.isDeleted, false), eq(circleCommentsTable.isHidden, false)))
      .orderBy(circleCommentsTable.createdAt)
      .limit(200);
    const userIds = Array.from(new Set([
      ...comments.map(c => c.userId),
      ...comments.map(c => c.replyToUserId).filter((x): x is number => typeof x === "number"),
    ]));
    const users = userIds.length
      ? await db.select({ id: usersTable.id, nickname: usersTable.nickname, avatar: usersTable.avatar }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const uMap = new Map(users.map(u => [u.id, u]));
    res.json(comments.map(c => ({
      ...c, createdAt: c.createdAt.toISOString(),
      author: uMap.get(c.userId)?.nickname ?? `用户${c.userId}`,
      avatar: uMap.get(c.userId)?.avatar ?? null,
      replyToNickname: c.replyToUserId ? (uMap.get(c.replyToUserId)?.nickname ?? `用户${c.replyToUserId}`) : null,
    })));
  } catch (e) { console.error("[circle comments list]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 发评论（可选 parentId / replyToUserId 一层回复）
router.post("/circle/posts/:id/comments", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const content = String(req.body?.content ?? "").trim();
    if (content.length < 1 || content.length > 500) { res.status(400).json({ error: "评论 1-500 字" }); return; }
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    const post = await loadVisiblePost(id, req.user!.id, isAdmin);
    if (!post) { res.status(404).json({ error: "帖子不存在或已下架" }); return; }
    // 一层回复支持：parentId 必须指向同一帖子下的可见（未删除/未隐藏）评论
    let parentId: number | null = null;
    let replyToUserId: number | null = null;
    const rawParent = req.body?.parentId;
    if (rawParent != null) {
      const pid = Number(rawParent);
      if (!Number.isInteger(pid)) { res.status(400).json({ error: "无效的回复目标" }); return; }
      const [parent] = await db.select().from(circleCommentsTable).where(eq(circleCommentsTable.id, pid));
      if (!parent || parent.isDeleted || parent.isHidden || parent.postId !== id) { res.status(400).json({ error: "回复目标不存在或已不可见" }); return; }
      // 只支持一层：parent 不能再是 reply
      parentId = parent.parentId ?? parent.id;
      replyToUserId = parent.userId;
    }
    const [c] = await db.insert(circleCommentsTable).values({
      postId: id, userId: req.user!.id, content, parentId, replyToUserId,
    }).returning();
    await db.update(circlePostsTable).set({ replies: sql`${circlePostsTable.replies} + 1` }).where(eq(circlePostsTable.id, id));
    await logActivity({ actorUserId: req.user!.id, action: "circle.comment", targetType: "circle_post", targetId: id, note: `comment ${c.id}` });
    if (post.userId !== req.user!.id) {
      await db.insert(notificationsTable).values({
        userId: post.userId, type: "circle_comment",
        title: "你的帖子收到新评论", content: `${req.user!.nickname ?? "有人"} 评论：${content.slice(0, 50)}`,
        relatedType: "circle_post", relatedId: id,
      });
    }
    res.status(201).json({ ok: true, id: c.id });
  } catch (e) { console.error("[circle comment]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 点赞 / 取消（toggle）
router.post("/circle/posts/:id/like", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const uid = req.user!.id;
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    const post = await loadVisiblePost(id, uid, isAdmin);
    if (!post) { res.status(404).json({ error: "帖子不存在或已下架" }); return; }
    const liked = await db.transaction(async (tx) => {
      const inserted = await tx.insert(circleLikesTable).values({ postId: id, userId: uid }).onConflictDoNothing().returning({ id: circleLikesTable.id });
      if (inserted.length > 0) {
        await tx.update(circlePostsTable).set({ likes: sql`${circlePostsTable.likes} + 1` }).where(eq(circlePostsTable.id, id));
        return true;
      }
      const deleted = await tx.delete(circleLikesTable)
        .where(and(eq(circleLikesTable.postId, id), eq(circleLikesTable.userId, uid)))
        .returning({ id: circleLikesTable.id });
      if (deleted.length > 0) {
        await tx.update(circlePostsTable).set({ likes: sql`GREATEST(${circlePostsTable.likes} - 1, 0)` }).where(eq(circlePostsTable.id, id));
      }
      return false;
    });
    if (liked) {
      await logActivity({ actorUserId: uid, action: "circle.like", targetType: "circle_post", targetId: id });
      if (post.userId !== uid) {
        await db.insert(notificationsTable).values({
          userId: post.userId, type: "circle_like",
          title: "你的帖子被点赞", content: `${req.user!.nickname ?? "有人"} 点赞了你的帖子《${post.title.slice(0, 30)}》`,
          relatedType: "circle_post", relatedId: id,
        });
      }
    }
    res.json({ ok: true, liked });
  } catch (e) { console.error("[circle like]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 收藏 / 取消（toggle）
router.post("/circle/posts/:id/favorite", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const uid = req.user!.id;
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    const post = await loadVisiblePost(id, uid, isAdmin);
    if (!post) { res.status(404).json({ error: "帖子不存在或已下架" }); return; }
    const favorited = await db.transaction(async (tx) => {
      const inserted = await tx.insert(circleFavoritesTable).values({ postId: id, userId: uid }).onConflictDoNothing().returning({ id: circleFavoritesTable.id });
      if (inserted.length > 0) return true;
      await tx.delete(circleFavoritesTable)
        .where(and(eq(circleFavoritesTable.postId, id), eq(circleFavoritesTable.userId, uid)));
      return false;
    });
    if (favorited) await logActivity({ actorUserId: uid, action: "circle.favorite", targetType: "circle_post", targetId: id });
    res.json({ ok: true, favorited });
  } catch (e) { console.error("[circle favorite]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 作者/管理员 删除（软删）或 隐藏 自己的帖子
router.patch("/circle/posts/:id", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const action = String(req.body?.action ?? "");
    if (!["delete", "hide", "unhide"].includes(action)) { res.status(400).json({ error: "action 必须是 delete / hide / unhide" }); return; }
    const [post] = await db.select().from(circlePostsTable).where(eq(circlePostsTable.id, id));
    if (!post || post.isDeleted) { res.status(404).json({ error: "帖子不存在" }); return; }
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    const isOwner = post.userId === req.user!.id;
    if (!isAdmin && !isOwner) { res.status(403).json({ error: "只有作者本人或管理员可操作" }); return; }

    // 关键权限：作者对管理员强制隐藏的帖子，禁止任何状态变更（hide/unhide/delete）
    // 否则作者可先 hide 覆盖 hiddenByAdmin=false，再 unhide 绕过平台隐藏
    if (!isAdmin && post.hiddenByAdmin) {
      res.status(403).json({ error: "该内容已被平台隐藏，如有疑问请联系客服" });
      return;
    }

    const patch: any = {};
    if (action === "delete") patch.isDeleted = true;
    if (action === "hide") {
      patch.isHidden = true;
      patch.hiddenByAdmin = isAdmin && !isOwner ? true : false;
      patch.hiddenBy = req.user!.id;
      patch.hiddenAt = new Date();
      if (isAdmin && req.body?.reason) patch.hiddenReason = String(req.body.reason).slice(0, 500);
    }
    if (action === "unhide") {
      patch.isHidden = false;
      patch.hiddenByAdmin = false;
      patch.hiddenBy = null;
      patch.hiddenAt = null;
      patch.hiddenReason = null;
    }
    // 原子条件更新防并发：非管理员仅当 hiddenByAdmin=false 时才允许写入，杜绝 TOCTOU 竞态
    const guard = isAdmin
      ? eq(circlePostsTable.id, id)
      : and(eq(circlePostsTable.id, id), eq(circlePostsTable.hiddenByAdmin, false));
    const updated = await db.update(circlePostsTable).set(patch).where(guard).returning({ id: circlePostsTable.id });
    if (updated.length === 0) {
      res.status(403).json({ error: "该内容已被平台隐藏，如有疑问请联系客服" });
      return;
    }
    await logActivity({
      actorUserId: req.user!.id,
      actorRole: isAdmin ? (req.user!.role ?? "admin") : "user",
      action: `circle.${action}`,
      targetType: "circle_post",
      targetId: id,
      note: isOwner && !isAdmin ? "by_owner" : (isAdmin && !isOwner ? "by_admin" : "by_owner_admin"),
    });
    res.json({ ok: true });
  } catch (e) { console.error("[circle patch]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 删除自己的评论（软删 + 同步 post.replies-1）
router.delete("/circle/comments/:id", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) { res.status(400).json({ error: "无效id" }); return; }
    const [c] = await db.select().from(circleCommentsTable).where(eq(circleCommentsTable.id, id));
    if (!c || c.isDeleted) { res.status(404).json({ error: "评论不存在" }); return; }
    const isAdmin = req.user!.role === "admin" || req.user!.role === "super_admin";
    if (!isAdmin && c.userId !== req.user!.id) { res.status(403).json({ error: "只能删除自己的评论" }); return; }
    await db.transaction(async (tx) => {
      await tx.update(circleCommentsTable).set({ isDeleted: true }).where(eq(circleCommentsTable.id, id));
      await tx.update(circlePostsTable).set({ replies: sql`GREATEST(${circlePostsTable.replies} - 1, 0)` }).where(eq(circlePostsTable.id, c.postId));
    });
    await logActivity({ actorUserId: req.user!.id, action: "circle.comment_delete", targetType: "circle_comment", targetId: id });
    res.json({ ok: true });
  } catch (e) { console.error("[circle comment delete]", e); res.status(500).json({ error: "服务器错误" }); }
});

// 我的互动汇总
router.get("/my/interactions", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const [likedRows, favRows, commentRows] = await Promise.all([
      db.select({ postId: circleLikesTable.postId, at: circleLikesTable.createdAt })
        .from(circleLikesTable).where(eq(circleLikesTable.userId, uid))
        .orderBy(desc(circleLikesTable.createdAt)).limit(100),
      db.select({ postId: circleFavoritesTable.postId, at: circleFavoritesTable.createdAt })
        .from(circleFavoritesTable).where(eq(circleFavoritesTable.userId, uid))
        .orderBy(desc(circleFavoritesTable.createdAt)).limit(100),
      db.select({ postId: circleCommentsTable.postId, at: circleCommentsTable.createdAt, content: circleCommentsTable.content })
        .from(circleCommentsTable).where(and(eq(circleCommentsTable.userId, uid), eq(circleCommentsTable.isDeleted, false)))
        .orderBy(desc(circleCommentsTable.createdAt)).limit(100),
    ]);
    const allIds = Array.from(new Set([...likedRows.map(r => r.postId), ...favRows.map(r => r.postId), ...commentRows.map(r => r.postId)]));
    const posts = allIds.length
      ? await db.select().from(circlePostsTable).where(and(inArray(circlePostsTable.id, allIds), eq(circlePostsTable.isDeleted, false)))
      : [];
    const pMap = new Map(posts.map(p => [p.id, { id: p.id, title: p.title, channel: p.channel, isHidden: p.isHidden, isOfficial: p.isOfficial }]));
    const enrich = (r: any) => ({ ...r, post: pMap.get(r.postId) ?? null, at: r.at.toISOString() });
    res.json({
      liked: likedRows.map(enrich).filter(r => r.post),
      favorited: favRows.map(enrich).filter(r => r.post),
      commented: commentRows.map(enrich).filter(r => r.post),
    });
  } catch (e) { console.error("[my/interactions]", e); res.status(500).json({ error: "服务器错误" }); }
});

export default router;
