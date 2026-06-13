import { Router, type IRouter } from "express";
import { db, resourcesTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { sanitizeOwnedMediaIds, expandMediaIds, expandMediaIdsForViewer } from "./storage";
import { attachUser } from "../lib/auth";
import { publicPublishLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

const RESOURCE_TYPES = [
  "教程", "需求模板", "分镜模板", "提示词包", "选题包",
  "避坑清单", "工具清单", "接单手册", "工作流模板", "案例拆解",
];

router.get("/resources", async (req, res): Promise<void> => {
  const sortKey = (req.query.sort as string) || "latest";
  let items = (await db.select().from(resourcesTable)
    .where(eq(resourcesTable.status, "approved"))
    .orderBy(desc(resourcesTable.isHomeRecommended), desc(resourcesTable.createdAt))
    .limit(400))
    .filter((r: any) => !r.isHidden && !r.isDeleted)
    .slice(0, 200);
  if (sortKey === "updated") items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  else if (sortKey === "hot") items.sort((a, b) => ((b as any).viewCount ?? 0) - ((a as any).viewCount ?? 0));
  const result = await Promise.all(items.map(async (r) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.ownerId));
    return {
      ...r,
      ownerNickname: u?.nickname ?? "创作者",
      ownerAvatar: u?.avatar ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }));
  res.json(result);
});

router.get("/resources/mine/all", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const items = await db.select().from(resourcesTable)
    .where(eq(resourcesTable.ownerId, req.user!.id))
    .orderBy(desc(resourcesTable.createdAt));
  res.json(items.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() })));
});

router.get("/resources/:id", attachUser as any, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [r] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id));
  if (!r) { res.status(404).json({ error: "资源不存在" }); return; }
  const me = (req as AuthedRequest).user;
  const isOwner = !!me && me.id === r.ownerId;
  const isAdmin = !!me && (me.role === "admin" || me.role === "super_admin");
  if (r.status !== "approved" && !isOwner && !isAdmin) {
    res.status(404).json({ error: "资源不存在或未通过审核" }); return;
  }
  if (((r as any).isHidden || (r as any).isDeleted) && !isOwner && !isAdmin) {
    res.status(404).json({ error: "资源不存在或未通过审核" }); return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.ownerId));
  res.json({
    ...r,
    ownerNickname: u?.nickname ?? "创作者",
    ownerAvatar: u?.avatar ?? null,
    media: await expandMediaIdsForViewer(r.mediaIds, {
      viewerId: me?.id ?? null,
      isAdmin,
      ownerId: r.ownerId,
    }),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  });
});

router.post("/resources", requireAuth as any, publicPublishLimiter, async (req: AuthedRequest, res): Promise<void> => {
  const b = req.body || {};
  if (!b.title || !b.resourceType || !b.summary) { res.status(400).json({ error: "请填写标题、类型、简介" }); return; }
  if (!RESOURCE_TYPES.includes(b.resourceType)) { res.status(400).json({ error: "资源类型不支持" }); return; }
  const risk = checkPublishTexts(b.title, b.summary, b.content, b.suitableFor);
  if (!risk.ok) { res.status(400).json({ error: risk.reason }); return; }
  const tags = Array.isArray(b.tags) ? b.tags.slice(0, 20).map((s: any) => String(s).slice(0, 12)).filter(Boolean) : [];
  const links = Array.isArray(b.resourceLinks) ? b.resourceLinks.slice(0, 5).map((s: any) => String(s).slice(0, 500)).filter(Boolean) : [];
  const [r] = await db.insert(resourcesTable).values({
    ownerId: req.user!.id,
    title: String(b.title).slice(0, 80),
    resourceType: b.resourceType,
    summary: String(b.summary).slice(0, 200),
    content: String(b.content || "").slice(0, 5000),
    suitableFor: String(b.suitableFor || "").slice(0, 200),
    tags, resourceLinks: links,
    isFree: !!b.isFree,
    isOneYuan: !!b.isOneYuan,
    // V7.8-D1: 资源库价格校验（isOneYuan 字段：低门槛体验内容强制 ¥1）
    priceInYuan: !!b.isOneYuan ? 1 : (b.priceInYuan ? parseInt(String(b.priceInYuan), 10) : null),
    allowDm: b.allowDm !== false,
    status: "approved",
    mediaIds: await sanitizeOwnedMediaIds(b.mediaIds, req.user!.id),
  }).returning();
  res.json({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() });
});

router.patch("/resources/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [existing] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id));
  if (!existing) { res.status(404).json({ error: "不存在" }); return; }
  if (existing.ownerId !== req.user!.id) { res.status(403).json({ error: "无权限" }); return; }
  const b = req.body || {};
  const upd: any = { updatedAt: new Date() };
  if (b.title !== undefined) upd.title = String(b.title).slice(0, 80);
  if (b.resourceType !== undefined && RESOURCE_TYPES.includes(b.resourceType)) upd.resourceType = b.resourceType;
  if (b.summary !== undefined) upd.summary = String(b.summary).slice(0, 200);
  if (b.content !== undefined) upd.content = String(b.content).slice(0, 5000);
  if (b.suitableFor !== undefined) upd.suitableFor = String(b.suitableFor).slice(0, 200);
  if (Array.isArray(b.tags)) upd.tags = b.tags.slice(0, 20).map((s: any) => String(s).slice(0, 12)).filter(Boolean);
  if (Array.isArray(b.resourceLinks)) upd.resourceLinks = b.resourceLinks.slice(0, 5).map((s: any) => String(s).slice(0, 500)).filter(Boolean);
  if (b.isFree !== undefined) upd.isFree = !!b.isFree;
  if (b.isOneYuan !== undefined) {
    upd.isOneYuan = !!b.isOneYuan;
    if (!!b.isOneYuan) upd.priceInYuan = 1; // 强制 ¥1
  }
  if (b.priceInYuan !== undefined && !upd.isOneYuan) upd.priceInYuan = b.priceInYuan ? parseInt(String(b.priceInYuan), 10) : null;
  if (b.allowDm !== undefined) upd.allowDm = !!b.allowDm;
  // V7.3 隐藏/恢复时不重新审核
  if (b.action === "hide") { upd.isHidden = true; delete upd.status; }
  else if (b.action === "unhide") { upd.isHidden = false; delete upd.status; }
  const [next] = await db.update(resourcesTable).set(upd).where(eq(resourcesTable.id, id)).returning();
  res.json({ ...next, createdAt: next.createdAt.toISOString(), updatedAt: next.updatedAt.toISOString() });
});

router.delete("/resources/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [existing] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id));
  if (!existing) { res.status(404).json({ error: "不存在" }); return; }
  if (existing.ownerId !== req.user!.id) { res.status(403).json({ error: "无权限" }); return; }
  if ((existing as any).isOfficialExample) { res.status(403).json({ error: "官方示例不可删除" }); return; }
  await db.update(resourcesTable).set({ isDeleted: true, isHidden: true } as any).where(eq(resourcesTable.id, id));
  res.json({ ok: true, soft: true });
});

export default router;
