import { Router, type IRouter } from "express";
import { db, servicesTable, usersTable } from "@workspace/db";
import { eq, and, desc, or } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { sanitizeOwnedMediaIds, expandMediaIds, expandMediaIdsForViewer } from "./storage";
import { attachUser } from "../lib/auth";
import { publicPublishLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

// 公开列出已审核的服务包（创作者侧）
router.get("/services", async (req, res): Promise<void> => {
  const sortKey = (req.query.sort as string) || "latest";
  let items = (await db.select().from(servicesTable)
    .where(eq(servicesTable.status, "approved"))
    .orderBy(desc(servicesTable.isHomeRecommended), desc(servicesTable.createdAt))
    .limit(400))
    .filter((s: any) => !s.isHidden && !s.isDeleted)
    .slice(0, 200);
  if (sortKey === "updated") items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  else if (sortKey === "hot") items.sort((a, b) => ((b as any).viewCount ?? 0) - ((a as any).viewCount ?? 0));
  const result = await Promise.all(items.map(async (s) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, s.ownerId));
    return {
      ...s,
      ownerNickname: u?.nickname ?? "创作者",
      ownerAvatar: u?.avatar ?? null,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }));
  res.json(result);
});

router.get("/services/:id", attachUser as any, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, id));
  if (!s) { res.status(404).json({ error: "服务包不存在" }); return; }
  const u2 = (req as AuthedRequest).user;
  const isOwner = !!u2 && u2.id === s.ownerId;
  const isAdmin = !!u2 && (u2.role === "admin" || u2.role === "super_admin");
  if (s.status !== "approved" && !isOwner && !isAdmin) {
    res.status(404).json({ error: "服务包不存在或未通过审核" }); return;
  }
  if ((((s as any).isHidden || (s as any).isDeleted)) && !isOwner && !isAdmin) {
    res.status(404).json({ error: "服务包不存在或未通过审核" }); return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, s.ownerId));
  res.json({
    ...s,
    ownerNickname: u?.nickname ?? "创作者",
    ownerAvatar: u?.avatar ?? null,
    media: await expandMediaIdsForViewer(s.mediaIds, {
      viewerId: u2?.id ?? null,
      isAdmin,
      ownerId: s.ownerId,
    }),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  });
});

// 我的服务包（创作者侧）
router.get("/services/mine/all", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const items = await db.select().from(servicesTable)
    .where(eq(servicesTable.ownerId, req.user!.id))
    .orderBy(desc(servicesTable.createdAt));
  res.json(items.map(s => ({ ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() })));
});

router.post("/services", requireAuth as any, publicPublishLimiter, async (req: AuthedRequest, res): Promise<void> => {
  const b = req.body || {};
  const required = ["title", "category", "summary", "period", "deliverables"];
  for (const k of required) {
    if (!b[k] || String(b[k]).trim().length === 0) {
      res.status(400).json({ error: `请填写：${k}` }); return;
    }
  }
  const risk = checkPublishTexts(b.title, b.summary, b.deliverables, b.needBuyerProvide, b.quoteNote);
  if (!risk.ok) { res.status(400).json({ error: risk.reason }); return; }
  const allowedQuoteModes = ["negotiable", "starting", "fixed", "staged"] as const;
  const quoteMode = allowedQuoteModes.includes(b.quoteMode) ? b.quoteMode : "negotiable";
  const [s] = await db.insert(servicesTable).values({
    ownerId: req.user!.id,
    title: String(b.title).slice(0, 80),
    category: String(b.category).slice(0, 30),
    summary: String(b.summary).slice(0, 200),
    priceMin: b.priceMin ? parseInt(b.priceMin, 10) : null,
    priceMax: b.priceMax ? parseInt(b.priceMax, 10) : null,
    quoteMode,
    startingPrice: quoteMode === "starting" && b.startingPrice ? parseInt(b.startingPrice, 10) : null,
    fixedPrice: quoteMode === "fixed" && b.fixedPrice ? parseInt(b.fixedPrice, 10) : null,
    quoteNote: b.quoteNote ? String(b.quoteNote).slice(0, 200) : null,
    period: String(b.period).slice(0, 50),
    deliverables: String(b.deliverables).slice(0, 500),
    needBuyerProvide: String(b.needBuyerProvide || "").slice(0, 500),
    revisionCount: b.revisionCount ?? 2,
    notIncluded: b.notIncluded ? String(b.notIncluded).slice(0, 500) : null,
    commercialAllowed: b.commercialAllowed === null || b.commercialAllowed === undefined ? null : !!b.commercialAllowed,
    afterSaleNote: b.afterSaleNote ? String(b.afterSaleNote).slice(0, 500) : null,
    supportPhased: !!b.supportPhased,
    skills: Array.isArray(b.skills) ? b.skills.slice(0, 10) : [],
    workLinks: Array.isArray(b.workLinks) ? b.workLinks.slice(0, 5) : [],
    mediaIds: await sanitizeOwnedMediaIds(b.mediaIds, req.user!.id),
    publishTpl: b.publishTpl ?? null,
    status: "approved",
  }).returning();
  await logActivity({
    actorUserId: req.user!.id,
    action: "service.create",
    targetType: "service",
    targetId: s.id,
    note: `提交服务包：${s.title}`,
  });
  res.status(201).json({ ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() });
});

router.patch("/services/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, id));
  if (!s) { res.status(404).json({ error: "不存在" }); return; }
  if (s.ownerId !== req.user!.id) { res.status(403).json({ error: "无权限" }); return; }
  const b = req.body || {};
  const update: any = { updatedAt: new Date() };
  for (const k of ["title", "category", "summary", "period", "deliverables", "needBuyerProvide", "publishTpl"]) {
    if (b[k] !== undefined) update[k] = b[k];
  }
  if (b.priceMin !== undefined) update.priceMin = b.priceMin === null ? null : parseInt(b.priceMin, 10);
  if (b.priceMax !== undefined) update.priceMax = b.priceMax === null ? null : parseInt(b.priceMax, 10);
  if (b.quoteMode !== undefined) {
    const allowed = ["negotiable", "starting", "fixed", "staged"];
    update.quoteMode = allowed.includes(b.quoteMode) ? b.quoteMode : "negotiable";
    // 切换报价方式时，清掉与新方式无关的字段
    if (update.quoteMode !== "starting") update.startingPrice = null;
    if (update.quoteMode !== "fixed") update.fixedPrice = null;
  }
  if (b.startingPrice !== undefined) update.startingPrice = b.startingPrice === null || b.startingPrice === "" ? null : parseInt(b.startingPrice, 10);
  if (b.fixedPrice !== undefined) update.fixedPrice = b.fixedPrice === null || b.fixedPrice === "" ? null : parseInt(b.fixedPrice, 10);
  if (b.quoteNote !== undefined) update.quoteNote = b.quoteNote ? String(b.quoteNote).slice(0, 200) : null;
  if (b.revisionCount !== undefined) update.revisionCount = parseInt(b.revisionCount, 10);
  if (b.notIncluded !== undefined) update.notIncluded = b.notIncluded ? String(b.notIncluded).slice(0, 500) : null;
  if (b.commercialAllowed !== undefined) update.commercialAllowed = b.commercialAllowed === null ? null : !!b.commercialAllowed;
  if (b.afterSaleNote !== undefined) update.afterSaleNote = b.afterSaleNote ? String(b.afterSaleNote).slice(0, 500) : null;
  if (b.supportPhased !== undefined) update.supportPhased = !!b.supportPhased;
  if (Array.isArray(b.skills)) update.skills = b.skills.slice(0, 10);
  if (Array.isArray(b.workLinks)) update.workLinks = b.workLinks.slice(0, 5);
  if (b.mediaIds !== undefined) update.mediaIds = await sanitizeOwnedMediaIds(b.mediaIds, req.user!.id);
  // V7.6-C1.4: 内测期默认自动发布，编辑不重置状态
  if (b.action === "hide") { update.isHidden = true; }
  else if (b.action === "unhide") { update.isHidden = false; }
  const [next] = await db.update(servicesTable).set(update).where(eq(servicesTable.id, id)).returning();
  res.json({ ...next, createdAt: next.createdAt.toISOString(), updatedAt: next.updatedAt.toISOString() });
});

router.delete("/services/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, id));
  if (!s) { res.status(404).json({ error: "不存在" }); return; }
  if (s.ownerId !== req.user!.id) { res.status(403).json({ error: "无权限" }); return; }
  if ((s as any).isOfficialExample) { res.status(403).json({ error: "官方示例不可删除" }); return; }
  // V7.3 软删
  await db.update(servicesTable).set({ isDeleted: true, isHidden: true } as any).where(eq(servicesTable.id, id));
  res.json({ ok: true, soft: true });
});

// 首页热门服务包（已审核 + 推荐 / 官方示例 优先）
router.get("/services-home/featured", async (_req, res): Promise<void> => {
  const rows = await db.select().from(servicesTable)
    .where(and(eq(servicesTable.status, "approved"),
      or(eq(servicesTable.isHomeRecommended, true), eq(servicesTable.isOfficialExample, true)) as any))
    .orderBy(desc(servicesTable.isHomeRecommended), desc(servicesTable.createdAt))
    .limit(16);
  // V7.3: 排除已隐藏 / 已软删，对齐 /services 列表口径
  const items = rows.filter((s: any) => !s.isHidden && !s.isDeleted).slice(0, 8);
  const result = await Promise.all(items.map(async (s) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, s.ownerId));
    return {
      ...s,
      ownerNickname: u?.nickname ?? "创作者",
      ownerAvatar: u?.avatar ?? null,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }));
  res.json(result);
});

export default router;
