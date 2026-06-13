import { Router, type IRouter } from "express";
import { db, userFollowsTable, usersTable, notificationsTable } from "@workspace/db";
import { sql, eq, and, desc, inArray } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

// 获取关注关系状态 + 双方计数
router.get("/users/:id/follow-status", async (req: AuthedRequest, res): Promise<void> => {
  const targetId = parseInt(String(req.params.id), 10);
  if (!Number.isInteger(targetId)) { res.status(400).json({ error: "无效用户" }); return; }
  const me = req.user?.id;

  const [followerRow] = await db.select({ c: sql<number>`count(*)::int` }).from(userFollowsTable).where(eq(userFollowsTable.followingId, targetId));
  const [followingRow] = await db.select({ c: sql<number>`count(*)::int` }).from(userFollowsTable).where(eq(userFollowsTable.followerId, targetId));

  let isFollowing = false;
  if (me && me !== targetId) {
    const [row] = await db.select({ id: userFollowsTable.id }).from(userFollowsTable)
      .where(and(eq(userFollowsTable.followerId, me), eq(userFollowsTable.followingId, targetId)));
    isFollowing = !!row;
  }

  res.json({
    targetId,
    isFollowing,
    isSelf: !!me && me === targetId,
    followerCount: followerRow?.c ?? 0,
    followingCount: followingRow?.c ?? 0,
  });
});

// 关注
router.post("/users/:id/follow", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const targetId = parseInt(String(req.params.id), 10);
  const me = req.user!.id;
  if (!Number.isInteger(targetId)) { res.status(400).json({ error: "无效用户" }); return; }
  if (targetId === me) { res.status(400).json({ error: "不能关注自己" }); return; }

  const [target] = await db.select({ id: usersTable.id, nickname: usersTable.nickname }).from(usersTable).where(eq(usersTable.id, targetId));
  if (!target) { res.status(404).json({ error: "用户不存在" }); return; }

  let inserted: { id: number }[] = [];
  try {
    inserted = await db.insert(userFollowsTable).values({ followerId: me, followingId: targetId })
      .onConflictDoNothing().returning({ id: userFollowsTable.id });
  } catch (e: any) {
    res.status(500).json({ error: "关注失败" }); return;
  }

  // 关注通知（仅在真正新增关注时发送 · best-effort，失败不影响主流程）
  if (inserted.length > 0) try {
    await db.insert(notificationsTable).values({
      userId: targetId,
      type: "follow",
      title: "有人关注了你",
      content: `${req.user!.nickname} 关注了你的主页`,
      relatedId: me,
      relatedType: "user",
    });
  } catch { /* ignore */ }

  res.json({ ok: true, isFollowing: true });
});

// 取消关注
router.delete("/users/:id/follow", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const targetId = parseInt(String(req.params.id), 10);
  const me = req.user!.id;
  if (!Number.isInteger(targetId)) { res.status(400).json({ error: "无效用户" }); return; }
  await db.delete(userFollowsTable).where(and(eq(userFollowsTable.followerId, me), eq(userFollowsTable.followingId, targetId)));
  res.json({ ok: true, isFollowing: false });
});

// 我的关注 / 我的粉丝
router.get("/my/follows", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const me = req.user!.id;
  const type = String(req.query.type ?? "following");
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "50"), 10) || 50));

  let userIds: number[] = [];
  let createdAtMap = new Map<number, Date>();

  if (type === "followers") {
    const rows = await db.select({ uid: userFollowsTable.followerId, createdAt: userFollowsTable.createdAt }).from(userFollowsTable)
      .where(eq(userFollowsTable.followingId, me)).orderBy(desc(userFollowsTable.createdAt)).limit(limit);
    userIds = rows.map(r => r.uid);
    rows.forEach(r => createdAtMap.set(r.uid, r.createdAt));
  } else {
    const rows = await db.select({ uid: userFollowsTable.followingId, createdAt: userFollowsTable.createdAt }).from(userFollowsTable)
      .where(eq(userFollowsTable.followerId, me)).orderBy(desc(userFollowsTable.createdAt)).limit(limit);
    userIds = rows.map(r => r.uid);
    rows.forEach(r => createdAtMap.set(r.uid, r.createdAt));
  }

  if (userIds.length === 0) { res.json({ type, total: 0, list: [] }); return; }

  const users = await db.select({
    id: usersTable.id, nickname: usersTable.nickname, avatar: usersTable.avatar,
    handle: usersTable.handle, role: usersTable.role, bio: usersTable.bio,
  }).from(usersTable).where(inArray(usersTable.id, userIds));

  // 互关关系（我是否也关注了 follower / 是否仍关注 following）
  const reverseRows = await db.select({ uid: userFollowsTable.followingId }).from(userFollowsTable)
    .where(and(eq(userFollowsTable.followerId, me), inArray(userFollowsTable.followingId, userIds)));
  const iFollowSet = new Set(reverseRows.map(r => r.uid));

  // 保持原始顺序
  const orderMap = new Map(userIds.map((id, i) => [id, i]));
  users.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));

  res.json({
    type,
    total: userIds.length,
    list: users.map(u => ({
      id: u.id, nickname: u.nickname, avatar: u.avatar, handle: u.handle,
      role: u.role, bio: u.bio,
      isFollowing: iFollowSet.has(u.id),
      followedAt: createdAtMap.get(u.id)?.toISOString(),
    })),
  });
});

export default router;
