export type QuoteMode = "negotiable" | "starting" | "fixed" | "staged";

export const QUOTE_MODE_OPTIONS: { value: QuoteMode; label: string; hint: string }[] = [
  { value: "negotiable", label: "面议", hint: "买家联系后再报价（适合定制需求）" },
  { value: "starting", label: "起步价", hint: "公开起步价，最终价沟通确认" },
  { value: "fixed", label: "固定服务价", hint: "固定一口价，所见即所得" },
  { value: "staged", label: "按阶段报价", hint: "适合视频 / 网站 / 自动化等分阶段服务" },
];

export function quoteText(
  mode: string | null | undefined,
  startingPrice?: number | null,
  fixedPrice?: number | null,
): string {
  switch (mode) {
    case "starting":
      return startingPrice && startingPrice > 0 ? `¥${startingPrice} 起` : "起步价待定";
    case "fixed":
      return fixedPrice && fixedPrice > 0 ? `¥${fixedPrice}` : "固定价待定";
    case "staged":
      return "按阶段报价";
    case "negotiable":
    default:
      return "沟通后报价";
  }
}

export function quoteModeLabel(mode: string | null | undefined): string {
  return QUOTE_MODE_OPTIONS.find((o) => o.value === mode)?.label ?? "面议";
}
