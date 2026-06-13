import { Router, type IRouter } from "express";
import { db, worksShowcaseTable, userFollowsTable, usersTable } from "@workspace/db";
import { desc, eq, and, ne } from "drizzle-orm";
import { requireAuth, requireNotMuted, attachUser, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { sanitizeOwnedMediaIds, expandMediaIdsForViewer } from "./storage";

async function getVisibilityFilter(viewerId: number | null) {
  if (!viewerId) return { followingSet: new Set<number>(), mutualSet: new Set<number>() };
  const myFollowing = await db.select({ followingId: userFollowsTable.followingId })
    .from(userFollowsTable).where(eq(userFollowsTable.followerId, viewerId));
  const followingSet = new Set(myFollowing.map(f => f.followingId));
  const theyFollowMe = await db.select({ followerId: userFollowsTable.followerId })
    .from(userFollowsTable).where(eq(userFollowsTable.followingId, viewerId));
  const theyFollowMeSet = new Set(theyFollowMe.map(f => f.followerId));
  const mutualSet = new Set<number>();
  followingSet.forEach(id => { if (theyFollowMeSet.has(id)) mutualSet.add(id); });
  return { followingSet, mutualSet };
}

function canViewWork(r: { userId: number; visibility: string | null; isHidden: boolean }, viewerId: number | null, isAdmin: boolean, followingSet: Set<number>, mutualSet: Set<number>): boolean {
  if (r.isHidden && !isAdmin && r.userId !== viewerId) return false;
  if (isAdmin) return true;
  if (r.userId === viewerId) return true;
  const vis = r.visibility ?? "public";
  if (vis === "public") return true;
  if (vis === "fans") return viewerId !== null && followingSet.has(r.userId);
  if (vis === "mutual") return viewerId !== null && mutualSet.has(r.userId);
  return false; // private
}

const router: IRouter = Router();

router.get("/works-showcase", attachUser as any, async (req, res): Promise<void> => {
  const u = (req as AuthedRequest).user;
  const isAdmin = !!u && (u.role === "admin" || u.role === "super_admin");
  const sortKey = (req.query.sort as string) || "latest";
  // Fetch all non-private works; apply visibility filter after loading follow relationships
  const rows = await db.select().from(worksShowcaseTable)
    .where(and(eq(worksShowcaseTable.isHidden, false), ne(worksShowcaseTable.visibility, "private")))
    .orderBy(desc(worksShowcaseTable.createdAt)).limit(500);
  const { followingSet, mutualSet } = await getVisibilityFilter(u?.id ?? null);
  const visible = rows.filter(r => canViewWork(r, u?.id ?? null, isAdmin, followingSet, mutualSet));
  let result = await Promise.all(visible.map(async (r) => {
    const media = await expandMediaIdsForViewer((r as any).mediaIds, {
      viewerId: u?.id ?? null,
      isAdmin,
      ownerId: r.userId,
    });
    const [owner] = await db.select({ nickname: usersTable.nickname, avatar: usersTable.avatar }).from(usersTable).where(eq(usersTable.id, r.userId));
    return { ...r, media, ownerNickname: owner?.nickname ?? "创作者", ownerAvatar: owner?.avatar ?? null, createdAt: r.createdAt.toISOString() };
  }));
  if (sortKey === "hot") result.sort((a, b) => ((b as any).likeCount ?? 0) - ((a as any).likeCount ?? 0));
  else if (sortKey === "updated") result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(result.slice(0, 200));
});

// mine 必须在 /:id 之前注册，否则会被当成 id="mine" 匹配
router.get("/works-showcase/mine", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(worksShowcaseTable)
    .where(eq(worksShowcaseTable.userId, req.user!.id))
    .orderBy(desc(worksShowcaseTable.createdAt));
  const result = await Promise.all(rows.map(async (r) => {
    const media = await expandMediaIdsForViewer((r as any).mediaIds, {
      viewerId: req.user!.id,
      isAdmin: false,
      ownerId: r.userId,
    });
    return { ...r, media, createdAt: r.createdAt.toISOString() };
  }));
  res.json(result);
});

router.get("/works-showcase/:id", attachUser as any, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [r] = await db.select().from(worksShowcaseTable).where(eq(worksShowcaseTable.id, id));
  if (!r) { res.status(404).json({ error: "作品不存在" }); return; }
  const u = (req as AuthedRequest).user;
  const isOwner = !!u && u.id === r.userId;
  const isAdmin = !!u && (u.role === "admin" || u.role === "super_admin");
  const { followingSet, mutualSet } = await getVisibilityFilter(u?.id ?? null);
  if (!canViewWork(r, u?.id ?? null, isAdmin, followingSet, mutualSet)) { res.status(404).json({ error: "作品不存在" }); return; }
  const media = await expandMediaIdsForViewer((r as any).mediaIds, {
    viewerId: u?.id ?? null,
    isAdmin,
    ownerId: r.userId,
  });
  const [owner] = await db.select({ nickname: usersTable.nickname, avatar: usersTable.avatar }).from(usersTable).where(eq(usersTable.id, r.userId));
  res.json({ ...r, media, ownerNickname: owner?.nickname ?? "创作者", ownerAvatar: owner?.avatar ?? null, createdAt: r.createdAt.toISOString() });
});

router.post("/works-showcase", requireAuth as any, requireNotMuted as any, async (req: AuthedRequest, res): Promise<void> => {
  const { title, workType, aiTools, description, workUrl, isOriginal, hasAuthorization, visibility, mediaIds } = req.body || {};
  if (!title || !workType || !description) {
    res.status(400).json({ error: "标题、类型、说明为必填项" });
    return;
  }
  const [row] = await db.insert(worksShowcaseTable).values({
    userId: req.user!.id,
    title: String(title).slice(0, 100),
    workType: String(workType),
    aiTools: aiTools ? String(aiTools).slice(0, 200) : null,
    description: String(description).slice(0, 2000),
    workUrl: workUrl ? String(workUrl).slice(0, 500) : null,
    isOriginal: !!isOriginal,
    hasAuthorization: !!hasAuthorization,
    visibility: ["public", "fans", "mutual", "private"].includes(visibility) ? visibility : "public",
    mediaIds: await sanitizeOwnedMediaIds(mediaIds, req.user!.id),
  }).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "works_showcase.publish",
    targetType: "works_showcase",
    targetId: row.id,
    note: `发布作品《${row.title}》`,
  });
  res.json(row);
});

export default router;
