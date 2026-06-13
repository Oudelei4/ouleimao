import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/wallet", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, uid));
  if (!wallet) {
    res.json({
      userId: uid,
      available: 0,
      escrowed: 0,
      pending: 0,
      frozenDeposit: 0,
      taskDeposit: 0,
      baseDepositStatus: "未缴",
      totalEarned: 0,
      platformFeeTotal: 0,
      isMock: true,
    });
    return;
  }
  res.json({
    userId: wallet.userId,
    available: wallet.available,
    escrowed: wallet.escrowed,
    pending: wallet.pending,
    frozenDeposit: wallet.frozenDeposit,
    taskDeposit: wallet.taskDeposit,
    baseDepositStatus: wallet.baseDepositStatus,
    totalEarned: wallet.totalEarned,
    platformFeeTotal: wallet.platformFeeTotal,
    isMock: true,
  });
});

router.get("/wallet/transactions", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const uid = req.user!.id;
  const txs = await db.select().from(transactionsTable).where(eq(transactionsTable.userId, uid));
  res.json(txs.map(t => ({
    id: t.id,
    userId: t.userId,
    type: t.type,
    amount: t.amount,
    description: t.description,
    status: t.status,
    relatedOrderId: t.relatedOrderId,
    createdAt: t.createdAt.toISOString(),
  })));
});

export default router;
