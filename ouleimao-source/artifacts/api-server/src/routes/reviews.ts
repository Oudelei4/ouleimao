import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  reviewsTable,
  paymentOrdersTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { createNotification } from "../lib/notify";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/payment-orders/:id/review", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const orderId = parseInt(String(req.params.id), 10);
  if (isNaN(orderId)) { res.status(400).json({ error: "Invalid order id" }); return; }

  const [review] = await db.select().from(reviewsTable).where(
    and(eq(reviewsTable.orderId, orderId), eq(reviewsTable.reviewerId, req.user!.id))
  );

  if (!review) { res.json({ hasReview: false }); return; }

  res.json({
    hasReview: true,
    reviewId: review.id,
    rating: review.rating,
    content: review.content,
    tags: review.tags,
    createdAt: review.createdAt.toISOString(),
  });
});

router.post("/payment-orders/:id/review", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const orderId = parseInt(String(req.params.id), 10);
  if (isNaN(orderId)) { res.status(400).json({ error: "Invalid order id" }); return; }

  const buyerId = req.user!.id;

  const [order] = await db.select().from(paymentOrdersTable).where(eq(paymentOrdersTable.id, orderId));
  if (!order) { res.status(404).json({ error: "订单不存在" }); return; }

  if (order.buyerId !== buyerId) {
    res.status(403).json({ error: "只有买家才能评价" }); return;
  }
  if (order.escrowStatus !== "released") {
    res.status(400).json({ error: "只有已完成的订单才能评价" }); return;
  }

  const [existing] = await db.select({ id: reviewsTable.id }).from(reviewsTable).where(
    and(eq(reviewsTable.orderId, orderId), eq(reviewsTable.reviewerId, buyerId))
  );
  if (existing) { res.status(409).json({ error: "该订单已评价过" }); return; }

  const { rating, content, tags } = req.body ?? {};

  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: "评分必须是 1-5 的整数" }); return;
  }
  if (typeof content !== "string" || content.trim().length < 5) {
    res.status(400).json({ error: "评价内容不能少于 5 字" }); return;
  }
  if (content.trim().length > 500) {
    res.status(400).json({ error: "评价内容不能超过 500 字" }); return;
  }

  const [review] = await db.insert(reviewsTable).values({
    orderId,
    reviewerId: buyerId,
    targetId: order.providerId,
    rating,
    content: content.trim(),
    tags: Array.isArray(tags) ? tags.filter((t: any) => typeof t === "string").slice(0, 10) : [],
  }).returning();

  try {
    await createNotification({
      userId: order.providerId,
      type: "review",
      title: "买家给你留下了评价",
      content: `${rating} 星好评：${content.trim().slice(0, 50)}${content.trim().length > 50 ? "…" : ""}`,
      relatedId: orderId,
      relatedType: "payment_order",
    });
  } catch (e) {
    logger.error({ err: e }, "review notification failed");
  }

  res.json({ ok: true, reviewId: review.id });
});

export default router;
