import { Badge } from "@/components/ui/badge";

export const ACCEPT_STATUS_OPTIONS = [
  { v: "open", label: "接单中", bg: "#F6FFED", color: "#52C41A", border: "#B7EB8F" },
  { v: "limited", label: "只接合适需求", bg: "#FFFBE6", color: "#D48806", border: "#FFE58F" },
  { v: "busy", label: "暂停接单", bg: "#F5F5F5", color: "#666", border: "#D9D9D9" },
] as const;

export function getAcceptStatusInfo(v?: string | null) {
  return ACCEPT_STATUS_OPTIONS.find(o => o.v === v) ?? ACCEPT_STATUS_OPTIONS[0];
}

export function AcceptStatusBadge({ value, size = "sm" }: { value?: string | null; size?: "sm" | "md" }) {
  const info = getAcceptStatusInfo(value);
  const cls = size === "md" ? "text-xs px-2 h-5" : "text-[10px] px-1.5 h-4";
  return (
    <Badge
      className={`${cls} border`}
      style={{ background: info.bg, color: info.color, borderColor: info.border }}
    >
      {info.label}
    </Badge>
  );
}
