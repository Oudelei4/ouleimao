import { Router, type IRouter } from "express";
import { db, servicesTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";

const router: IRouter = Router();

router.get("/admin/services", async (req, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  let items;
  if (status && ["pending", "approved", "hidden"].includes(status)) {
    items = await db.select().from(servicesTable)
      .where(eq(servicesTable.status, status))
      .orderBy(desc(servicesTable.createdAt));
  } else {
    items = await db.select().from(servicesTable).orderBy(desc(servicesTable.createdAt));
  }
  const result = await Promise.all(items.map(async (s) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, s.ownerId));
    return {
      ...s,
      ownerNickname: u?.nickname ?? "未知",
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }));
  res.json(result);
});

router.patch("/admin/services/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [s] = await db.select().from(servicesTable).where(eq(servicesTable.id, id));
  if (!s) { res.status(404).json({ error: "不存在" }); return; }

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

  const [next] = await db.update(servicesTable).set(update).where(eq(servicesTable.id, id)).returning();
  await logAdminAction(req, `service.${b.action || "update"}`, "service", id, noteParts.join(" / ") + (b.auditNote ? ` · 备注：${b.auditNote}` : ""));
  res.json({ ...next, createdAt: next.createdAt.toISOString(), updatedAt: next.updatedAt.toISOString() });
});

export default router;
