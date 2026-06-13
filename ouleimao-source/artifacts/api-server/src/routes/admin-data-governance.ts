import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  tasksTable, taskSubmissionsTable, resourcesTable, servicesTable,
  circlePostsTable, providerApplicationsTable, worksShowcaseTable,
  applicationsTable, orderIntentsTable, ordersTable,
} from "@workspace/db";
import { sql, and, eq } from "drizzle-orm";
import { logAdminAction } from "../lib/audit";
import { type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

const DEMO_TITLE_PREFIX = sql`'[内测演示]%'`;

async function gatherStats() {
  const tasksOfficial = await db.select({ c: sql<number>`count(*)::int` }).from(tasksTable).where(eq(tasksTable.isOfficialExample, true));
  const tasksDemo = await db.select({ c: sql<number>`count(*)::int` }).from(tasksTable).where(sql`${tasksTable.title} LIKE ${DEMO_TITLE_PREFIX}`);
  const tasksHidden = await db.select({ c: sql<number>`count(*)::int` }).from(tasksTable).where(eq(tasksTable.status, "已隐藏"));
  const tasksReal = await db.select({ c: sql<number>`count(*)::int` }).from(tasksTable).where(and(eq(tasksTable.isOfficialExample, false), sql`${tasksTable.title} NOT LIKE ${DEMO_TITLE_PREFIX}`));

  const subOfficial = await db.select({ c: sql<number>`count(*)::int` }).from(taskSubmissionsTable).where(eq(taskSubmissionsTable.isOfficialExample, true));
  const subHidden = await db.select({ c: sql<number>`count(*)::int` }).from(taskSubmissionsTable).where(eq(taskSubmissionsTable.isHidden, true));
  const subReal = await db.select({ c: sql<number>`count(*)::int` }).from(taskSubmissionsTable).where(eq(taskSubmissionsTable.isOfficialExample, false));

  const resOfficial = await db.select({ c: sql<number>`count(*)::int` }).from(resourcesTable).where(eq(resourcesTable.isOfficialExample, true));
  const resReal = await db.select({ c: sql<number>`count(*)::int` }).from(resourcesTable).where(eq(resourcesTable.isOfficialExample, false));

  const svcOfficial = await db.select({ c: sql<number>`count(*)::int` }).from(servicesTable).where(eq(servicesTable.isOfficialExample, true));
  const svcReal = await db.select({ c: sql<number>`count(*)::int` }).from(servicesTable).where(eq(servicesTable.isOfficialExample, false));

  const cpOfficial = await db.select({ c: sql<number>`count(*)::int` }).from(circlePostsTable).where(eq(circlePostsTable.isOfficial, true));
  const cpHidden = await db.select({ c: sql<number>`count(*)::int` }).from(circlePostsTable).where(eq(circlePostsTable.isHidden, true));
  const cpReal = await db.select({ c: sql<number>`count(*)::int` }).from(circlePostsTable).where(eq(circlePostsTable.isOfficial, false));

  const cardRec = await db.select({ c: sql<number>`count(*)::int` }).from(providerApplicationsTable).where(eq(providerApplicationsTable.isHomeRecommended, true));
  const cardTotal = await db.select({ c: sql<number>`count(*)::int` }).from(providerApplicationsTable);

  const wsTotal = await db.select({ c: sql<number>`count(*)::int` }).from(worksShowcaseTable);
  const wsHidden = await db.select({ c: sql<number>`count(*)::int` }).from(worksShowcaseTable).where(eq(worksShowcaseTable.isHidden, true));

  const appTotal = await db.select({ c: sql<number>`count(*)::int` }).from(applicationsTable);
  const intTotal = await db.select({ c: sql<number>`count(*)::int` }).from(orderIntentsTable);
  const ordTotal = await db.select({ c: sql<number>`count(*)::int` }).from(ordersTable);

  return {
    tasks: { real: tasksReal[0].c, official: tasksOfficial[0].c, demo: tasksDemo[0].c, hidden: tasksHidden[0].c },
    submissions: { real: subReal[0].c, official: subOfficial[0].c, hidden: subHidden[0].c },
    resources: { real: resReal[0].c, official: resOfficial[0].c },
    services: { real: svcReal[0].c, official: svcOfficial[0].c },
    circlePosts: { real: cpReal[0].c, official: cpOfficial[0].c, hidden: cpHidden[0].c },
    providerApplications: { total: cardTotal[0].c, recommended: cardRec[0].c },
    worksShowcase: { total: wsTotal[0].c, hidden: wsHidden[0].c },
    applications: { total: appTotal[0].c },
    orderIntents: { total: intTotal[0].c },
    orders: { total: ordTotal[0].c },
  };
}

router.get("/admin/data-governance/stats", async (_req, res): Promise<void> => {
  try {
    res.json(await gatherStats());
  } catch (e) {
    console.error("[data-governance]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// 一键隐藏：仅影响 tasks (招募中→已隐藏) + circle_posts.isHidden + works_showcase.isHidden
// 仅作用于 [内测演示]% 前缀；不动 is_official_example=true（保留官方示例）
router.post("/admin/data-governance/hide-mock", async (req: AuthedRequest, res): Promise<void> => {
  try {
    const tasksHidden = await db.update(tasksTable)
      .set({ status: "已隐藏" })
      .where(and(sql`${tasksTable.title} LIKE ${DEMO_TITLE_PREFIX}`, sql`${tasksTable.status} <> '已隐藏'`))
      .returning({ id: tasksTable.id });
    const subsHidden = await db.update(taskSubmissionsTable)
      .set({ isHidden: true })
      .where(and(sql`${taskSubmissionsTable.title} LIKE ${DEMO_TITLE_PREFIX}`, eq(taskSubmissionsTable.isHidden, false)))
      .returning({ id: taskSubmissionsTable.id });
    await logAdminAction(req, "data_governance.hide_mock", "system", 0,
      `隐藏 tasks ${tasksHidden.length} · submissions ${subsHidden.length}`);
    res.json({ ok: true, tasksHidden: tasksHidden.length, submissionsHidden: subsHidden.length });
  } catch (e) {
    console.error("[hide-mock]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

router.post("/admin/data-governance/restore-mock", async (req: AuthedRequest, res): Promise<void> => {
  try {
    const tasksRestored = await db.update(tasksTable)
      .set({ status: "招募中" })
      .where(and(sql`${tasksTable.title} LIKE ${DEMO_TITLE_PREFIX}`, eq(tasksTable.status, "已隐藏")))
      .returning({ id: tasksTable.id });
    const subsRestored = await db.update(taskSubmissionsTable)
      .set({ isHidden: false })
      .where(and(sql`${taskSubmissionsTable.title} LIKE ${DEMO_TITLE_PREFIX}`, eq(taskSubmissionsTable.isHidden, true)))
      .returning({ id: taskSubmissionsTable.id });
    await logAdminAction(req, "data_governance.restore_mock", "system", 0,
      `恢复 tasks ${tasksRestored.length} · submissions ${subsRestored.length}`);
    res.json({ ok: true, tasksRestored: tasksRestored.length, submissionsRestored: subsRestored.length });
  } catch (e) {
    console.error("[restore-mock]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// 危险：彻底删除 [内测演示] 前缀的 mock 数据。需二次确认 confirm: "DELETE MOCK DATA"
// 严格不删 is_official_example=true 的官方示例
router.post("/admin/data-governance/delete-mock", async (req: AuthedRequest, res): Promise<void> => {
  try {
    if (req.body?.confirm !== "DELETE MOCK DATA") {
      res.status(400).json({ error: "二次确认文字错误，必须为 DELETE MOCK DATA" });
      return;
    }
    const tasksDel = await db.delete(tasksTable)
      .where(and(sql`${tasksTable.title} LIKE ${DEMO_TITLE_PREFIX}`, eq(tasksTable.isOfficialExample, false)))
      .returning({ id: tasksTable.id });
    const subsDel = await db.delete(taskSubmissionsTable)
      .where(and(sql`${taskSubmissionsTable.title} LIKE ${DEMO_TITLE_PREFIX}`, eq(taskSubmissionsTable.isOfficialExample, false)))
      .returning({ id: taskSubmissionsTable.id });
    await logAdminAction(req, "data_governance.delete_mock", "system", 0,
      `物理删除 tasks ${tasksDel.length} · submissions ${subsDel.length}`);
    res.json({ ok: true, tasksDeleted: tasksDel.length, submissionsDeleted: subsDel.length });
  } catch (e) {
    console.error("[delete-mock]", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

export default router;
