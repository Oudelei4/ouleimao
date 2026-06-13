import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Settings, Lock, Check, X, ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2, ClipboardList } from "lucide-react";

type FieldStatus = { key: string; label?: string; configured: boolean };
type ChannelStatus = {
  label: string;
  configured: boolean;
  fields: FieldStatus[];
  notifyUrl: string;
  notifyUrlFull?: string;
  notifyUrlHttpsOk?: boolean;
  notifyUrlIsReplit?: boolean;
  note?: string;
  missingCount?: number;
};
type ChecklistItem = { label: string; ok: boolean; hint?: string };
type SettingsResp = {
  paymentMode: "disabled" | "sandbox" | "production";
  paymentEnabled: boolean;
  anyReady: boolean;
  notice: string;
  wechat: ChannelStatus;
  alipay: ChannelStatus;
  smallTransfer: { label: string; configured: boolean; note?: string };
  settlement: { label: string; configured: boolean; note?: string };
  readinessChecklist?: ChecklistItem[];
  paymentSafety?: string;
};

function FieldRow({ f }: { f: FieldStatus }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b last:border-0">
      <div>
        <code className="text-xs text-muted-foreground">{f.key}</code>
        {f.label && <p className="text-[11px] text-muted-foreground/70 mt-0.5">{f.label}</p>}
      </div>
      {f.configured
        ? <span className="flex items-center gap-1 text-[#52C41A] text-xs shrink-0 ml-3"><Check className="h-3.5 w-3.5" />已设置</span>
        : <span className="flex items-center gap-1 text-[#FF4D4F] text-xs shrink-0 ml-3"><X className="h-3.5 w-3.5" />未设置</span>}
    </div>
  );
}

function NotifyUrlRow({ sec }: { sec: ChannelStatus }) {
  if (!sec.notifyUrlFull) return null;
  const isSet = sec.notifyUrlFull !== "(未设置)";
  const httpsOk = sec.notifyUrlHttpsOk ?? false;
  const isReplit = sec.notifyUrlIsReplit ?? false;
  return (
    <div className="pt-3 border-t mt-1 space-y-1.5">
      <div className="flex items-start gap-2">
        <span className="text-xs text-muted-foreground shrink-0 mt-0.5">回调地址：</span>
        <code className="text-[11px] break-all text-muted-foreground">{sec.notifyUrlFull}</code>
      </div>
      {isSet && (
        <div className="flex flex-wrap gap-1.5">
          {httpsOk
            ? <span className="inline-flex items-center gap-1 text-[10px] text-[#52C41A] border border-[#52C41A]/30 bg-[#F6FFED] rounded px-1.5 py-0.5"><ShieldCheck className="h-3 w-3" />HTTPS ✓</span>
            : <span className="inline-flex items-center gap-1 text-[10px] text-[#FF4D4F] border border-[#FF4D4F]/30 bg-[#FFF2F0] rounded px-1.5 py-0.5"><ShieldAlert className="h-3 w-3" />非 HTTPS — 支付回调必须用 HTTPS</span>}
          {isReplit && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 border border-amber-300 bg-amber-50 rounded px-1.5 py-0.5">
              <AlertTriangle className="h-3 w-3" />临时回调地址，正式上线前改为 ouleimao.top
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ChannelCard({ sec }: { sec: ChannelStatus }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2"><Lock className="h-4 w-4 text-muted-foreground" />{sec.label}</span>
          {sec.configured
            ? <Badge className="badge-success text-xs">已配置</Badge>
            : <Badge className="badge-default text-xs">未配置</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-0.5 text-sm">
        {sec.fields?.map(f => <FieldRow key={f.key} f={f} />)}
        <NotifyUrlRow sec={sec} />
        {sec.note && (
          <div className={`pt-2 text-xs mt-2 ${sec.configured ? "text-[#52C41A]" : "text-[#FF7A00]"}`}>
            {sec.configured ? <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" /> : <AlertTriangle className="inline h-3.5 w-3.5 mr-1" />}
            {sec.note}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SimpleCard({ sec }: { sec: { label: string; configured: boolean; note?: string } }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2"><Lock className="h-4 w-4 text-muted-foreground" />{sec.label}</span>
          <Badge className="badge-default text-xs">未配置</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{sec.note}</CardContent>
    </Card>
  );
}

const modeColor = (m?: string) =>
  m === "production" ? "badge-success" : m === "sandbox" ? "badge-info" : "badge-warning";

export default function AdminPaymentSettings() {
  const { data, isLoading } = useQuery<SettingsResp>({
    queryKey: ["/api/admin/payment-settings"],
    queryFn: async () => (await fetch("/api/admin/payment-settings", { credentials: "include" })).json(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="h-6 w-6" />支付通道配置</h1>
        <p className="text-sm text-muted-foreground mt-1">仅显示是否已配置环境变量。<b>密钥值不会以任何形式返回到前端或日志</b>。</p>
      </div>

      {/* 安全状态横幅 */}
      {data?.paymentSafety && (
        <Card className="border-[#52C41A] bg-[#F6FFED]">
          <CardContent className="p-4 flex items-start gap-3 text-sm">
            <ShieldCheck className="h-5 w-5 text-[#52C41A] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[#52C41A] mb-0.5">真实支付已禁用 · 安全</div>
              <div className="text-xs text-muted-foreground">{data.paymentSafety}</div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 全局开关 */}
      {data && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">全局支付开关</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center justify-between p-3 border rounded">
              <div>
                <div className="text-muted-foreground text-xs mb-1">PAYMENT_MODE</div>
                <code className="text-xs">{data.paymentMode}</code>
              </div>
              <Badge className={`${modeColor(data.paymentMode)} text-xs`}>{data.paymentMode}</Badge>
            </div>
            <div className="flex items-center justify-between p-3 border rounded">
              <div>
                <div className="text-muted-foreground text-xs mb-1">PAYMENT_ENABLED</div>
                <code className="text-xs">{String(data.paymentEnabled)}</code>
              </div>
              {data.paymentEnabled
                ? <Badge className="badge-success text-xs">已启用</Badge>
                : <Badge className="badge-default text-xs">未启用</Badge>}
            </div>
            <div className="flex items-center justify-between p-3 border rounded">
              <div>
                <div className="text-muted-foreground text-xs mb-1">至少一个通道就绪</div>
                <code className="text-xs">{String(data.anyReady)}</code>
              </div>
              {data.anyReady
                ? <Badge className="badge-success text-xs">就绪</Badge>
                : <Badge className="badge-warning text-xs">未就绪</Badge>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 当前平台状态 */}
      <Card className="border-[#FFD21E] bg-[#FFFBE6]">
        <CardContent className="p-4 text-sm space-y-1">
          <div className="font-semibold">⚠ 当前平台状态</div>
          <div className="text-muted-foreground text-xs">
            {data?.notice ?? "支付通道状态未知"}
            <div className="mt-1">真实支付接入将在后续版本完成；本轮（V7.7-A）只做配置体检，不发起真实付款，不生成真实二维码，不修改订单为已付款。</div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-48 w-full" />)}</div>
      ) : data ? (
        <>
          {/* 支付通道详情 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ChannelCard sec={data.alipay} />
            <ChannelCard sec={data.wechat} />
            <SimpleCard sec={data.smallTransfer} />
            <SimpleCard sec={data.settlement} />
          </div>

          {/* 接入准备清单 */}
          {data.readinessChecklist && data.readinessChecklist.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />支付接入准备清单
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    （{data.readinessChecklist.filter(c => c.ok).length}/{data.readinessChecklist.length} 项就绪）
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.readinessChecklist.map((item, i) => (
                  <div key={i} className="flex items-start gap-3 py-2 border-b last:border-0">
                    {item.ok
                      ? <CheckCircle2 className="h-4 w-4 text-[#52C41A] shrink-0 mt-0.5" />
                      : <X className="h-4 w-4 text-[#FF4D4F] shrink-0 mt-0.5" />}
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm ${item.ok ? "text-foreground" : "text-foreground"}`}>{item.label}</div>
                      {!item.ok && item.hint && (
                        <div className="text-xs text-muted-foreground mt-0.5">{item.hint}</div>
                      )}
                    </div>
                    <Badge className={`text-[10px] shrink-0 ${item.ok ? "badge-success" : "badge-default"}`}>
                      {item.ok ? "✓" : "待完成"}
                    </Badge>
                  </div>
                ))}
                <p className="text-[11px] text-muted-foreground pt-1">
                  所有项目就绪后，需额外向支付宝 / 微信完成商户资质审核，方可上线收款。
                </p>
              </CardContent>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}
