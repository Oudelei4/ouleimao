-- V8.0-G: 每个订单只能评价一次，防重复
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_order_reviewer
  ON reviews (order_id, reviewer_id);
