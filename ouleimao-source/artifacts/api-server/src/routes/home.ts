import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { taskSubmissionsTable, providerApplicationsTable, circlePostsTable, usersTable } from "@workspace/db";
import { eq, desc, and, or, sql } from "drizzle-orm";

const router: IRouter = Router();

// V5.8: 首页推荐聚合接口
// 真实数据优先，不足时用 isOfficialExample 兜底
router.get("/home/recommended", async (_req, res): Promise<void> => {
  try {
    // 通用：可见 + 未关闭
    const visible = and(
      eq(taskSubmissionsTable.isHidden, false),
      sql`${taskSubmissionsTable.status} <> '已关闭'`,
    );

    const pickFields = {
      id: taskSubmissionsTable.id,
      title: taskSubmissionsTable.title,
      description: taskSubmissionsTable.description,
      category: taskSubmissionsTable.category,
      budgetType: taskSubmissionsTable.budgetType,
      budgetMin: taskSubmissionsTable.budgetMin,
      budgetMax: taskSubmissionsTable.budgetMax,
      budgetFixed: taskSubmissionsTable.budgetFixed,
      deadline: taskSubmissionsTable.deadline,
      status: taskSubmissionsTable.status,
      audienceTag: taskSubmissionsTable.audienceTag,
      isOfficialExample: taskSubmissionsTable.isOfficialExample,
      isToolRescue: taskSubmissionsTable.isToolRescue,
      isHotDirection: taskSubmissionsTable.isHotDirection,
      isHomeRecommended: taskSubmissionsTable.isHomeRecommended,
      isFeatured: taskSubmissionsTable.isFeatured,
      createdAt: taskSubmissionsTable.createdAt,
    };

    const limit = (n: number) => Math.max(1, Math.min(20, n));

    // 1) 工具急救（isToolRescue 优先；不足用官方示例 + tool 关键词兜底）
    let toolRescue = await db.select(pickFields).from(taskSubmissionsTable)
      .where(and(visible, eq(taskSubmissionsTable.isToolRescue, true)))
      .orderBy(desc(taskSubmissionsTable.createdAt)).limit(limit(6));
    if (toolRescue.length < 4) {
      const fallback = await db.select(pickFields).from(taskSubmissionsTable)
        .where(and(visible, eq(taskSubmissionsTable.isOfficialExample, true), eq(taskSubmissionsTable.isToolRescue, true)))
        .limit(6);
      const seen = new Set(toolRescue.map(t => t.id));
      for (const f of fallback) if (!seen.has(f.id)) toolRescue.push(f);
    }

    // 2) 热门方向
    let hotDirections = await db.select(pickFields).from(taskSubmissionsTable)
      .where(and(visible, eq(taskSubmissionsTable.isHotDirection, true)))
      .orderBy(desc(taskSubmissionsTable.createdAt)).limit(limit(6));
    if (hotDirections.length < 4) {
      const fallback = await db.select(pickFields).from(taskSubmissionsTable)
        .where(and(visible, eq(taskSubmissionsTable.isOfficialExample, true)))
        .orderBy(desc(taskSubmissionsTable.createdAt)).limit(6);
      const seen = new Set(hotDirections.map(t => t.id));
      for (const f of fallback) if (!seen.has(f.id) && hotDirections.length < 6) hotDirections.push(f);
    }

    // 3) 首页推荐 + 大家正在找人解决（合并：isHomeRecommended 或最近真实需求 或官方示例兜底）
    let homeRecommended = await db.select(pickFields).from(taskSubmissionsTable)
      .where(and(visible, or(eq(taskSubmissionsTable.isHomeRecommended, true), eq(taskSubmissionsTable.isFeatured, true))!))
      .orderBy(desc(taskSubmissionsTable.createdAt)).limit(limit(8));
    if (homeRecommended.length < 6) {
      // 用最近真实需求补
      const real = await db.select(pickFields).from(taskSubmissionsTable)
        .where(and(visible, eq(taskSubmissionsTable.isOfficialExample, false)))
        .orderBy(desc(taskSubmissionsTable.createdAt)).limit(8);
      const seen = new Set(homeRecommended.map(t => t.id));
      for (const r of real) if (!seen.has(r.id) && homeRecommended.length < 6) { homeRecommended.push(r); seen.add(r.id); }
      if (homeRecommended.length < 6) {
        const examples = await db.select(pickFields).from(taskSubmissionsTable)
          .where(and(visible, eq(taskSubmissionsTable.isOfficialExample, true)))
          .orderBy(desc(taskSubmissionsTable.createdAt)).limit(8);
        for (const e of examples) if (!seen.has(e.id) && homeRecommended.length < 6) homeRecommended.push(e);
      }
    }

    // 4) 官方示例（明确给前端区分）
    const officialExamples = await db.select(pickFields).from(taskSubmissionsTable)
      .where(and(visible, eq(taskSubmissionsTable.isOfficialExample, true)))
      .orderBy(desc(taskSubmissionsTable.createdAt)).limit(8);

    // 5) 圈子精选（用 isFeatured / isOfficial 字段；不存在则取最热）
    let featuredCirclePosts: any[] = [];
    try {
      featuredCirclePosts = await db.select().from(circlePostsTable)
        .orderBy(desc(circlePostsTable.createdAt)).limit(6);
    } catch { featuredCirclePosts = []; }

    // 6) 推荐创作者（已通过的 + isHomeRecommended 优先）
    let recommendedCreators = await db.select().from(providerApplicationsTable)
      .where(and(eq(providerApplicationsTable.status, "已通过"), eq(providerApplicationsTable.isHomeRecommended, true)))
      .orderBy(desc(providerApplicationsTable.createdAt)).limit(6);
    if (recommendedCreators.length < 3) {
      const more = await db.select().from(providerApplicationsTable)
        .where(eq(providerApplicationsTable.status, "已通过"))
        .orderBy(desc(providerApplicationsTable.createdAt)).limit(6);
      const seen = new Set(recommendedCreators.map(c => c.id));
      for (const c of more) if (!seen.has(c.id) && recommendedCreators.length < 6) recommendedCreators.push(c);
    }

    res.json({
      toolRescue,
      hotDirections,
      homeRecommended,
      officialExamples,
      featuredCirclePosts,
      recommendedCreators,
      meta: {
        version: "v5.8",
        hasRealData: {
          toolRescue: toolRescue.some(t => !t.isOfficialExample),
          homeRecommended: homeRecommended.some(t => !t.isOfficialExample),
        },
      },
    });
  } catch (e) {
    (_req as any).log?.error?.(e);
    res.status(500).json({ error: "服务器错误" });
  }
});

export default router;
