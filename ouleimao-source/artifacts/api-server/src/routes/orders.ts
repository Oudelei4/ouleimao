import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ordersTable, orderStagesTable, usersTable, tasksTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

async function enrichOrder(order: typeof ordersTable.$inferSelect) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, order.taskId));
  const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, order.buyerId));
  const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, order.sellerId));
  return {
    id: order.id,
    taskId: order.taskId,
    taskTitle: task?.title ?? "",
    buyerId: order.buyerId,
    buyerNickname: buyer?.nickname ?? "买家",
    buyerAvatar: buyer?.avatar ?? null,
    sellerId: order.sellerId,
    sellerNickname: seller?.nickname ?? "卖家",
    sellerAvatar: seller?.avatar ?? null,
    amount: order.amount,
    status: order.status,
    paymentStatus: order.paymentStatus,
    isPhased: order.isPhased,
    stageCount: order.stageCount,
    deadline: order.deadline,
    createdAt: order.createdAt.toISOString(),
  };
}

router.get("/orders", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const { status } = req.query;
  const uid = req.user!.id;
  let allOrders = await db.select().from(ordersTable)
    .where(or(eq(ordersTable.buyerId, uid), eq(ordersTable.sellerId, uid)));

  if (status && typeof status === "string") {
    allOrders = allOrders.filter(o => o.status === status);
  }

  const result = await Promise.all(allOrders.map(enrichOrder));
  res.json(result);
});

router.get("/orders/:id", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  const uid = req.user!.id;
  if (order.buyerId !== uid && order.sellerId !== uid && req.user!.role !== "admin" && req.user!.role !== "super_admin") {
    res.status(403).json({ error: "无权查看此订单" }); return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, order.taskId));
  const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, order.buyerId));
  const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, order.sellerId));

  res.json({
    id: order.id,
    taskId: order.taskId,
    taskTitle: task?.title ?? "",
    taskDescription: task?.description ?? "",
    buyerId: order.buyerId,
    buyerNickname: buyer?.nickname ?? "买家",
    buyerAvatar: buyer?.avatar ?? null,
    sellerId: order.sellerId,
    sellerNickname: seller?.nickname ?? "卖家",
    sellerAvatar: seller?.avatar ?? null,
    amount: order.amount,
    platformFee: order.platformFee,
    status: order.status,
    paymentStatus: order.paymentStatus,
    isPhased: order.isPhased,
    revisionCount: order.revisionCount,
    usedRevisions: order.usedRevisions,
    deliverables: order.deliverables,
    ownershipNotes: order.ownershipNotes,
    deadline: order.deadline,
    depositAmount: order.depositAmount,
    createdAt: order.createdAt.toISOString(),
  });
});

router.get("/orders/:id/stages", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  const uid = req.user!.id;
  if (order.buyerId !== uid && order.sellerId !== uid && req.user!.role !== "admin" && req.user!.role !== "super_admin") {
    res.status(403).json({ error: "无权查看此订单阶段" }); return;
  }

  const stages = await db.select().from(orderStagesTable).where(eq(orderStagesTable.orderId, id));
  res.json(stages.map(s => ({
    id: s.id,
    orderId: s.orderId,
    stageIndex: s.stageIndex,
    name: s.name,
    amount: s.amount,
    deliverables: s.deliverables,
    deadline: s.deadline,
    status: s.status,
    allowRevision: s.allowRevision,
    acceptanceCriteria: s.acceptanceCriteria,
  })));
});

export default router;
