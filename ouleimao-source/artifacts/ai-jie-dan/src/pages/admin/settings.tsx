import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { InfoIcon, AlertCircle } from "lucide-react";

const DEFAULT_SETTINGS = {
  platformName: "欧雷猫",
  platformSlogan: "让「有 AI 需求的人」和「会 AI 的创作者」互相找到对方",
  contactEmail: "1766058797@qq.com",
  announcementText: "",
  showAnnouncement: false,
  allowGuestSubmit: false,
  maintenanceMode: false,
  maxBudget: "99999999",
  minBudget: "0.01",
  depositPolicy: "optional",
  platformFeeRate: 10,
  settleWaitDays: 7,
  autoSettleEnabled: false,
  deliveryDays: 7,
  confirmWindowDays: 3,
};

export default function AdminSettings() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const { data: remote } = useQuery({
    queryKey: ["/api/admin/platform-settings"],
    queryFn: async () => {
      const r = await fetch("/api/admin/platform-settings", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
  });

  useEffect(() => {
    if (remote) {
      setSettings(s => ({ ...s, ...remote }));
    }
  }, [remote]);

  const set = (k: string, v: any) => setSettings(s => ({ ...s, [k]: v }));

  const saveMut = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/platform-settings", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!r.ok) throw new Error("保存失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "设置已保存", description: "配置项已写入数据库，结算参数立即生效" });
      qc.invalidateQueries({ queryKey: ["/api/admin/platform-settings"] });
    },
    onError: (e: Error) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  const feeRatePct = ((settings.platformFeeRate ?? 0) / 100).toFixed(2);

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">平台设置</h2>
          <p className="text-sm text-muted-foreground mt-1">配置平台基本信息、规则和功能开关</p>
        </div>
        <Button className="bg-[#1677FF] text-white border-none min-h-[44px] hover:bg-[#1677FF]/90" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? "保存中…" : "保存设置"}
        </Button>
      </div>

      <div className="space-y-6">
        {/* 基本信息 */}
        <Card>
          <CardHeader><CardTitle className="text-base">基本信息</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-1 block">平台名称</label>
                <Input value={settings.platformName} onChange={e => set("platformName", e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">联系邮箱</label>
                <Input value={settings.contactEmail} onChange={e => set("contactEmail", e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">平台简介/口号</label>
              <Input value={settings.platformSlogan} onChange={e => set("platformSlogan", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {/* 公告设置 */}
        <Card>
          <CardHeader><CardTitle className="text-base">公告设置</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">显示顶部公告</div>
                <div className="text-xs text-muted-foreground">在前台显示横幅公告</div>
              </div>
              <Switch checked={settings.showAnnouncement} onCheckedChange={v => set("showAnnouncement", v)} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">公告内容</label>
              <Textarea value={settings.announcementText} onChange={e => set("announcementText", e.target.value)} rows={2}
                placeholder="留空则不显示公告" />
            </div>
          </CardContent>
        </Card>

        {/* 结算配置（真实生效） */}
        <Card className="border-[#1677FF]/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              结算参数配置
              <Badge className="badge-success text-xs">真实生效</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-700">
              <InfoIcon className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>
                以下参数在管理员通过「<strong>为订单创建结算单</strong>」接口操作时真实参与计算。
                <br />
                <strong className="text-[#FF4D4F]">paid（已结算）状态只能由真实打款成功后系统写入，管理员不可手动设置。</strong>
              </span>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                平台服务费率（万分之）
                <span className="ml-2 text-muted-foreground font-normal">当前 = {settings.platformFeeRate}/10000 = <strong>{feeRatePct}%</strong></span>
              </label>
              <Input
                type="number"
                min={0}
                max={3000}
                value={settings.platformFeeRate}
                onChange={e => set("platformFeeRate", parseInt(e.target.value, 10) || 0)}
                className="max-w-[200px]"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                0 = 免服务费；1000 = 10%；填写万分之整数。计算：结算金额 = 订单金额 × (1 - 费率/10000)
              </p>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">结算等待期（天）</label>
              <Input
                type="number"
                min={0}
                max={90}
                value={settings.settleWaitDays}
                onChange={e => set("settleWaitDays", parseInt(e.target.value, 10) || 0)}
                className="max-w-[200px]"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                订单付款后需等待 N 天才能进入「等待结算」状态。0 = 立即可结算。用于买家维权冷却期。
              </p>
            </div>

            <div className="flex items-center justify-between py-2">
              <div>
                <div className="text-sm font-medium">自动推进结算</div>
                <div className="text-xs text-muted-foreground">
                  开启后：创建结算单时，如果等待期已满，自动将状态设为「等待结算」。
                  <br />
                  关闭后：始终设为「不满足结算条件」，需管理员手动推进。
                  <br />
                  <span className="text-[#FF4D4F]">无论是否开启，均不会自动打款。</span>
                </div>
              </div>
              <Switch
                checked={settings.autoSettleEnabled}
                onCheckedChange={v => set("autoSettleEnabled", v)}
                className="shrink-0 ml-4"
              />
            </div>
          </CardContent>
        </Card>

        {/* 履约周期配置（真实生效） */}
        <Card className="border-[#FF7A00]/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              履约周期配置
              <Badge className="badge-success text-xs">真实生效</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs text-orange-700">
              <InfoIcon className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>
                以下参数在付款成功、服务方交付、系统自动确认时真实参与计算。
                修改后仅对<strong>新订单</strong>生效，已有订单的截止时间不受影响。
              </span>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                默认制作周期（天）
                <span className="ml-2 text-muted-foreground font-normal">付款成功时起算</span>
              </label>
              <Input
                type="number"
                min={1}
                max={180}
                value={settings.deliveryDays}
                onChange={e => set("deliveryDays", parseInt(e.target.value, 10) || 7)}
                className="max-w-[200px]"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                付款成功时计算 deliveryDeadlineAt = paidAt + N 天。服务方「开始制作」时若已有值则不重置。
              </p>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                买家确认期（天）
                <span className="ml-2 text-muted-foreground font-normal">服务方交付后起算</span>
              </label>
              <Input
                type="number"
                min={1}
                max={30}
                value={settings.confirmWindowDays}
                onChange={e => set("confirmWindowDays", parseInt(e.target.value, 10) || 3)}
                className="max-w-[200px]"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                服务方提交交付后，买家有 N 天确认。超时系统自动确认完成。最小 1 天，最大 30 天。
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 预算限制 */}
        <Card>
          <CardHeader><CardTitle className="text-base">预算限制</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-1 block">最低预算（元）</label>
                <Input type="number" value={settings.minBudget} onChange={e => set("minBudget", e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">最高预算（元）</label>
                <Input type="number" value={settings.maxBudget} onChange={e => set("maxBudget", e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">保证金政策</label>
              <div className="flex gap-3 flex-wrap">
                {[
                  { v: "optional", l: "不要求（推荐）" },
                  { v: "suggested", l: "建议提供" },
                  { v: "required", l: "必须提供" },
                ].map(o => (
                  <button key={o.v} type="button" onClick={() => set("depositPolicy", o.v)}
                    className={`flex-1 min-w-[100px] p-2.5 rounded-lg border text-xs transition-colors min-h-[44px] ${settings.depositPolicy === o.v ? "border-[#1677FF] bg-blue-50 text-[#1677FF] font-medium" : "border-border"}`}>
                    {o.l}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 功能开关 */}
        <Card>
          <CardHeader><CardTitle className="text-base">功能开关</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[
              { key: "maintenanceMode", label: "维护模式", desc: "开启后前台显示维护公告，无法提交" },
            ].map(item => (
              <div key={item.key} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-muted-foreground">{item.desc}</div>
                </div>
                <Switch checked={(settings as any)[item.key]} onCheckedChange={v => set(item.key, v)} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
