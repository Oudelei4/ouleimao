import { Router, type IRouter } from "express";
import { db, resourcesTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

router.get("/admin/resources", async (req, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  let items;
  if (status && ["pending", "approved", "hidden"].includes(status)) {
    items = await db.select().from(resourcesTable)
      .where(eq(resourcesTable.status, status))
      .orderBy(desc(resourcesTable.createdAt));
  } else {
    items = await db.select().from(resourcesTable).orderBy(desc(resourcesTable.createdAt));
  }
  const result = await Promise.all(items.map(async (r) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, r.ownerId));
    return {
      ...r,
      ownerNickname: u?.nickname ?? "未知",
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }));
  res.json(result);
});

router.patch("/admin/resources/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [r] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id));
  if (!r) { res.status(404).json({ error: "不存在" }); return; }

  const b = req.body || {};
  const update: any = { updatedAt: new Date() };
  const noteParts: string[] = [];

  if (b.action === "approve") { update.status = "approved"; noteParts.push("通过审核"); }
  if (b.action === "hide") { update.status = "hidden"; noteParts.push("已隐藏"); }
  if (b.action === "pending") { update.status = "pending"; noteParts.push("打回待审核"); }
  if (b.isOfficialExample !== undefined) {
    update.isOfficialExample = !!b.isOfficialExample;
    noteParts.push(b.isOfficialExample ? "标记官方示例" : "取消官方示例");
  }
  if (b.isHomeRecommended !== undefined) {
    update.isHomeRecommended = !!b.isHomeRecommended;
    noteParts.push(b.isHomeRecommended ? "首页推荐" : "取消首页推荐");
  }
  if (b.auditNote !== undefined) update.auditNote = b.auditNote || null;

  const [next] = await db.update(resourcesTable).set(update).where(eq(resourcesTable.id, id)).returning();
  await logAdminAction(req, `resource.${b.action || "update"}`, "resource", id, noteParts.join(" / ") + (b.auditNote ? ` · 备注：${b.auditNote}` : ""));
  res.json({ ...next, createdAt: next.createdAt.toISOString(), updatedAt: next.updatedAt.toISOString() });
});

export default router;
