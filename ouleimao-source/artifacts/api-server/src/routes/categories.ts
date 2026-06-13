import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

/**
 * GET /api/categories
 * 公开接口：返回前台可用分类（isHidden=false）
 * 后台禁用的分类不返回，普通用户不可见。
 * 后台管理请用 GET /api/admin/categories（返回全部含禁用）。
 */
router.get("/categories", async (_req, res): Promise<void> => {
  const cats = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.isHidden, false))
    .orderBy(categoriesTable.sortOrder);

  res.json(cats.map(c => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    icon: c.icon,
    sortOrder: c.sortOrder,
  })));
});

export default router;
