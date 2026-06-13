/**
 * V8.3-C5 统一金额格式化（存储单位为「分」）。
 * 全站保证金 / 金额展示必须经过本函数，禁止页面各自 / 100。
 *   300 → ¥3
 *   500 → ¥5
 *   350 → ¥3.50
 *   0 / null / undefined → ""（调用方据此不渲染）
 */
export function formatMoneyCents(amountCents?: number | null): string {
  if (amountCents == null || isNaN(amountCents) || amountCents === 0) return "";
  const yuan = amountCents / 100;
  const str = Number.isInteger(yuan)
    ? yuan.toLocaleString("zh-CN")
    : yuan.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `¥${str}`;
}

/**
 * V8.3-G1 防御性预算展示。
 * 规则：
 *   fixed + budgetFixed 有值  → ¥n
 *   fixed + budgetFixed 缺失  → 面议
 *   range + min/max 均有值    → ¥min-¥max
 *   range + 任一缺失          → 面议
 *   negotiable / 其他         → 面议
 * 绝不输出 ¥undefined / ¥null / ¥NaN。
 */
export function formatBudget(task: {
  budgetType?: string | null;
  budgetFixed?: number | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
}): string {
  if (task.budgetType === "fixed") {
    return task.budgetFixed != null && !isNaN(task.budgetFixed)
      ? `¥${task.budgetFixed.toLocaleString()}`
      : "面议";
  }
  if (task.budgetType === "range") {
    return task.budgetMin != null && task.budgetMax != null &&
      !isNaN(task.budgetMin) && !isNaN(task.budgetMax)
      ? `¥${task.budgetMin.toLocaleString()}-${task.budgetMax.toLocaleString()}`
      : "面议";
  }
  return "面议";
}
