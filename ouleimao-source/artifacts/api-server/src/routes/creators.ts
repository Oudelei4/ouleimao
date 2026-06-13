import { Router, type IRouter } from "express";
import { db, providerApplicationsTable, usersTable, worksTable, applicationsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { expandMediaIds, sanitizeOwnedMediaIds } from "./storage";
import { requireAuth, requireNotMuted, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";

const router: IRouter = Router();

const ACCEPT_VALUES = new Set(["open", "limited", "busy"]);

async function enrichCreator(p: typeof providerApplicationsTable.$inferSelect) {
  // 优先使用 userId 外键；老数据回退按 nickname 匹配（仅 V5.9 之前历史数据）
  let matchedUser: typeof usersTable.$inferSelect | undefined;
  if (p.userId) {
    [matchedUser] = await db.select().from(usersTable).where(eq(usersTable.id, p.userId));
  } else {
    const fallback = await db.select().from(usersTable).where(eq(usersTable.nickname, p.nickname));
    matchedUser = fallback.length === 1 ? fallback[0] : undefined; // 仅唯一匹配才采用
  }
  const myApps = matchedUser ? await db.select().from(applicationsTable).where(eq(applicationsTable.applicantId, matchedUser.id)) : [];
  const myWorks = matchedUser ? await db.select().from(worksTable).where(eq(worksTable.userId, matchedUser.id)) : [];
  return {
    id: p.id,
    userId: matchedUser?.id ?? null,
    nickname: p.nickname,
    handle: matchedUser?.handle ?? null,
    avatar: matchedUser?.avatar ?? null,
    teamOrIndividual: p.teamOrIndividual,
    expertise: p.expertise,
    skills: p.skills,
    aiTools: p.aiTools,
    portfolioLinks: p.portfolioLinks,
    taskTypes: p.taskTypes,
    priceMin: p.priceMin,
    priceMax: p.priceMax,
    supportVideo: p.supportVideo,
    supportLongVideo: p.supportLongVideo,
    supportPhased: p.supportPhased,
    willingDeposit: p.willingDeposit,
    selfIntro: p.selfIntro,
    status: p.status,
    isHomeRecommended: p.isHomeRecommended,
    acceptStatus: ACCEPT_VALUES.has((p as any).acceptStatus) ? (p as any).acceptStatus : "open",
    hasDeposit: matchedUser?.hasDeposit ?? false,
    creditScore: matchedUser?.creditScore ?? 100,
    proposalCount: myApps.length,
    selectedCount: myApps.filter(a => a.status === "已被选择").length,
    workCount: myWorks.length,
    media: await expandMediaIds((p as any).mediaIds),
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/creators", async (req, res): Promise<void> => {
  const skill = typeof req.query.skill === "string" ? req.query.skill : null;
  const onlyRecommended = req.query.recommended === "true";
  const all = await db.select().from(providerApplicationsTable)
    .where(eq(providerApplicationsTable.status, "已通过"))
    .orderBy(desc(providerApplicationsTable.isHomeRecommended), desc(providerApplicationsTable.createdAt));
  let list = await Promise.all(all.map(enrichCreator));
  if (skill) list = list.filter(c => c.skills.includes(skill) || c.expertise.includes(skill));
  if (onlyRecommended) list = list.filter(c => c.isHomeRecommended);
  res.json(list);
});

router.get("/creators/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [p] = await db.select().from(providerApplicationsTable).where(eq(providerApplicationsTable.id, id));
  if (!p) { res.status(404).json({ error: "创作者不存在" }); return; }
  res.json(await enrichCreator(p));
});

// 接单名片 = 同一份数据但作为"卡片浏览"展示
router.get("/cards", async (_req, res): Promise<void> => {
  const all = await db.select().from(providerApplicationsTable)
    .where(eq(providerApplicationsTable.status, "已通过"))
    .orderBy(desc(providerApplicationsTable.createdAt));
  res.json(await Promise.all(all.map(enrichCreator)));
});

router.get("/cards/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const [p] = await db.select().from(providerApplicationsTable).where(eq(providerApplicationsTable.id, id));
  if (!p) { res.status(404).json({ error: "接单名片不存在" }); return; }
  res.json(await enrichCreator(p));
});

// V6.6.6: 当前登录创作者的"我的接单名片"——只允许一张
router.get("/my/card", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const rows = await db.select().from(providerApplicationsTable)
    .where(eq(providerApplicationsTable.userId, req.user!.id))
    .orderBy(desc(providerApplicationsTable.createdAt));
  if (rows.length === 0) { res.json(null); return; }
  res.json(await enrichCreator(rows[0]));
});

router.patch("/my/card", requireAuth as any, requireNotMuted as any, async (req: AuthedRequest, res): Promise<void> => {
  try {
    const [existing] = await db.select().from(providerApplicationsTable)
      .where(eq(providerApplicationsTable.userId, req.user!.id))
      .orderBy(desc(providerApplicationsTable.createdAt));
    if (!existing) { res.status(404).json({ error: "你还没有接单名片，请先创建" }); return; }
    const b = req.body ?? {};
    const patch: any = { updatedAt: new Date() };
    if (b.skills !== undefined) patch.skills = Array.isArray(b.skills) ? b.skills : [];
    if (b.expertise !== undefined) patch.expertise = Array.isArray(b.expertise) ? b.expertise : [];
    if (b.aiTools !== undefined) patch.aiTools = String(b.aiTools ?? "");
    if (b.taskTypes !== undefined) patch.taskTypes = Array.isArray(b.taskTypes) ? b.taskTypes : [];
    if (b.selfIntro !== undefined) patch.selfIntro = b.selfIntro ?? null;
    if (b.portfolioLinks !== undefined) patch.portfolioLinks = String(b.portfolioLinks ?? "");
    if (b.supportLongVideo !== undefined) patch.supportLongVideo = !!b.supportLongVideo;
    if (b.supportPhased !== undefined) patch.supportPhased = !!b.supportPhased;
    if (b.supportVideo !== undefined) patch.supportVideo = !!b.supportVideo;
    if (b.acceptStatus !== undefined && ACCEPT_VALUES.has(b.acceptStatus)) patch.acceptStatus = b.acceptStatus;
    if (b.mediaIds !== undefined) patch.mediaIds = await sanitizeOwnedMediaIds(b.mediaIds, req.user!.id);
    const [row] = await db.update(providerApplicationsTable)
      .set(patch).where(eq(providerApplicationsTable.id, existing.id)).returning();
    await logActivity({
      actorUserId: req.user!.id,
      action: "provider_application.update_self",
      targetType: "provider_application",
      targetId: row.id,
      note: `编辑接单名片${b.acceptStatus ? ` · 状态→${b.acceptStatus}` : ""}`,
    });
    res.json(await enrichCreator(row));
  } catch (e) {
    req.log.error(e);
    res.status(500).json({ error: "服务器错误" });
  }
});

export default router;
