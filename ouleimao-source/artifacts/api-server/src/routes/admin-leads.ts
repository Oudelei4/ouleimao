import { Router, type IRouter } from "express";
import { db, orderIntentsTable, applicationsTable, tasksTable, usersTable, conversationsTable, auditLogsTable, messageRiskLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import type { AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

// 后台交易线索：所有订单意向 + 关联需求/方案/会话/风险记录
router.get("/admin/leads", async (_req, res): Promise<void> => {
  const intents = await db.select().from(orderIntentsTable).orderBy(desc(orderIntentsTable.createdAt));
  const result = await Promise.all(intents.map(async (i) => {
    const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, i.buyerId));
    const [creator] = await db.select().from(usersTable).where(eq(usersTable.id, i.creatorId));
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, i.taskId));
    const [proposal] = await db.select().from(applicationsTable).where(eq(applicationsTable.id, i.proposalId));
    const [conv] = i.conversationId ? await db.select().from(conversationsTable).where(eq(conversationsTable.id, i.conversationId)) : [];
    const riskLogs = i.conversationId ? await db.select().from(messageRiskLogsTable).where(eq(messageRiskLogsTable.conversationId, i.conversationId)) : [];
    return {
      id: i.id,
      title: i.title,
      amount: i.amount,
      period: i.period,
      status: i.status,
      followStatus: i.followStatus,
      adminNote: i.adminNote,
      buyerNickname: buyer?.nickname ?? "买家",
      buyerCreditScore: buyer?.creditScore ?? 100,
      creatorNickname: creator?.nickname ?? "创作者",
      creatorCreditScore: creator?.creditScore ?? 100,
      taskId: i.taskId,
      taskTitle: task?.title ?? "",
      taskStatus: task?.status ?? "",
      proposalId: i.proposalId,
      proposalDescription: proposal?.description ?? "",
      conversationId: i.conversationId,
      conversationStatus: conv?.conversationStatus ?? null,
      riskLogCount: riskLogs.length,
      highRiskCount: riskLogs.filter(r => r.riskLevel === "high").length,
      createdAt: i.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

router.patch("/admin/leads/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "invalid id" }); return; }
  const { followStatus, adminNote, status } = req.body;
  const update: any = { updatedAt: new Date() };
  if (followStatus) update.followStatus = followStatus;
  if (adminNote !== undefined) update.adminNote = adminNote;
  if (status) update.status = status;

  const [updated] = await db.update(orderIntentsTable).set(update).where(eq(orderIntentsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "意向不存在" }); return; }

  await db.insert(auditLogsTable).values({
    adminId: req.user!.id,
    action: "lead.update",
    targetType: "order_intent",
    targetId: id,
    note: `跟进状态→${followStatus ?? "未变"} 状态→${status ?? "未变"} 备注：${adminNote ?? ""}`.slice(0, 500),
  });

  res.json(updated);
});

// 后台方案管理
router.get("/admin/proposals", async (_req, res): Promise<void> => {
  const items = await db.select().from(applicationsTable).orderBy(desc(applicationsTable.createdAt));
  const result = await Promise.all(items.map(async (a) => {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, a.applicantId));
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, a.taskId));
    return {
      id: a.id,
      taskId: a.taskId,
      taskTitle: task?.title ?? "",
      applicantId: a.applicantId,
      applicantNickname: user?.nickname ?? "用户",
      quoteAmount: a.quoteAmount,
      period: a.period,
      status: a.status,
      isOfficialExample: a.isOfficialExample,
      createdAt: a.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

export default router;
