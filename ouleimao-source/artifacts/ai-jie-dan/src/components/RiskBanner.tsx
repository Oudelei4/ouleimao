import { ShieldAlert } from "lucide-react";

export function RiskBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-start gap-2 px-3 py-2 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-xs ${className}`}>
      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold">请勿私下交易：</span>
        脱离平台交易将无法获得资金保障、仲裁和售后支持。检测到微信、QQ、手机号、加我、二维码等风险词时会自动拦截。
      </div>
    </div>
  );
}

export function RiskMatchedHint({ matched }: { matched: string[] }) {
  if (!matched || matched.length === 0) return null;
  return (
    <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs mt-2">
      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold">检测到风险词：</span>
        {matched.join("、")}。请改用平台内沟通，否则无法获得资金保障与仲裁支持。
      </div>
    </div>
  );
}
