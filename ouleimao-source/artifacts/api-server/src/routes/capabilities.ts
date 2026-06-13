import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { providerCapabilitiesTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/my/capabilities", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const [row] = await db.select().from(providerCapabilitiesTable).where(eq(providerCapabilitiesTable.userId, uid));
  res.json(row ?? null);
});

router.post("/my/capabilities", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const { capabilityTypes, intro, priceHint, deliveryTime, caseUrl, receiveMatches } = req.body;
  const [existing] = await db.select({ id: providerCapabilitiesTable.id })
    .from(providerCapabilitiesTable).where(eq(providerCapabilitiesTable.userId, uid));

  if (existing) {
    const [updated] = await db.update(providerCapabilitiesTable).set({
      capabilityTypes: Array.isArray(capabilityTypes) ? capabilityTypes : [],
      intro: intro ? String(intro).slice(0, 300) : null,
      priceHint: priceHint ? String(priceHint).slice(0, 100) : null,
      deliveryTime: deliveryTime ? String(deliveryTime).slice(0, 50) : null,
      caseUrl: caseUrl ? String(caseUrl).slice(0, 300) : null,
      receiveMatches: receiveMatches !== false,
      updatedAt: new Date(),
    }).where(eq(providerCapabilitiesTable.userId, uid)).returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(providerCapabilitiesTable).values({
      userId: uid,
      capabilityTypes: Array.isArray(capabilityTypes) ? capabilityTypes : [],
      intro: intro ? String(intro).slice(0, 300) : null,
      priceHint: priceHint ? String(priceHint).slice(0, 100) : null,
      deliveryTime: deliveryTime ? String(deliveryTime).slice(0, 50) : null,
      caseUrl: caseUrl ? String(caseUrl).slice(0, 300) : null,
      receiveMatches: receiveMatches !== false,
    }).returning();
    res.json(created);
  }
});

router.get("/users/:id/capabilities", async (req, res): Promise<void> => {
  const uid = parseInt(req.params.id, 10);
  if (isNaN(uid)) { res.status(400).json({ error: "invalid id" }); return; }
  const [row] = await db.select().from(providerCapabilitiesTable).where(eq(providerCapabilitiesTable.userId, uid));
  res.json(row ?? null);
});

router.get("/my/matched-tasks", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const [cap] = await db.select().from(providerCapabilitiesTable).where(eq(providerCapabilitiesTable.userId, uid));
  if (!cap || !cap.receiveMatches) { res.json({ tasks: [] }); return; }

  const capTypes = (cap.capabilityTypes as string[]) ?? [];
  if (capTypes.length === 0) { res.json({ tasks: [] }); return; }

  const { tasksTable } = await import("@workspace/db");
  const { and, not } = await import("drizzle-orm");

  const allTasks = await db.select().from(tasksTable).where(
    and(
      eq(tasksTable.status, "招募中"),
      eq((tasksTable as any).isClosed, false),
      eq((tasksTable as any).isDeleted, false),
      eq((tasksTable as any).isHidden, false),
      not(eq(tasksTable.publisherId, uid)),
    )
  );

  const CAP_TAGS: Record<string, string[]> = {
    "AI视频制作":   ["AI视频", "脚本", "口播", "内容制作", "短视频"],
    "AI文案":       ["文案", "营销", "种草", "内容运营"],
    "AI设计":       ["海报", "设计", "视觉", "AI图片"],
    "AI表格工具":   ["表格", "数据整理", "库存", "报表"],
    "AI自动化流程": ["AI工具", "自动化", "工作流", "n8n"],
    "AI智能客服":   ["智能客服", "自动回复", "客服", "自动化"],
    "网站/小程序":  ["网站", "小程序", "系统", "原型"],
    "数据整理":     ["数据整理", "统计", "报表", "表格"],
    "需求拆解顾问": ["AI服务"],
  };

  const myTags = new Set<string>();
  for (const ct of capTypes) {
    (CAP_TAGS[ct] ?? []).forEach((t) => myTags.add(t));
  }

  type MatchedTask = {
    id: number; title: string; category: string; status: string;
    budgetType: string; budgetMin: number | null; budgetMax: number | null; budgetFixed: number | null;
    deadline: string; createdAt: string;
    matchReason: string; matchedCapability: string;
  };

  const matched: MatchedTask[] = [];
  for (const task of allTasks) {
    const tags = ((task as any).matchTags as string[]) ?? [];
    const recs = ((task as any).recommendedProviderTypes as string[]) ?? [];
    let matchedCap = "";
    let matchedTag = "";
    outer: for (const ct of capTypes) {
      if (recs.includes(ct)) { matchedCap = ct; break; }
      for (const tag of (CAP_TAGS[ct] ?? [])) {
        if (tags.includes(tag)) { matchedCap = ct; matchedTag = tag; break outer; }
      }
    }
    if (!matchedCap && tags.length === 0 && recs.length === 0) continue;
    if (!matchedCap) continue;
    matched.push({
      id: task.id, title: task.title, category: task.category,
      status: task.status,
      budgetType: task.budgetType, budgetMin: task.budgetMin ?? null,
      budgetMax: task.budgetMax ?? null, budgetFixed: task.budgetFixed ?? null,
      deadline: task.deadline, createdAt: task.createdAt.toISOString(),
      matchReason: `与你的「${matchedCap}」能力匹配${matchedTag ? `（标签：${matchedTag}）` : ""}`,
      matchedCapability: matchedCap,
    });
    if (matched.length >= 30) break;
  }

  res.json({ tasks: matched });
});

export default router;
