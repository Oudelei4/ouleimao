import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle, RotateCcw, ShieldCheck } from "lucide-react";

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  unbound:  { label: "未绑定",   cls: "badge-default" },
  pending:  { label: "待核验",   cls: "badge-warning" },
  verified: { label: "已核验",   cls: "badge-success" },
  abnormal: { label: "账户异常", cls: "badge-danger" },
};

const FILTER_TABS = [
  { key: "pending",  label: "待核验" },
  { key: "all",      label: "全部" },
  { key: "verified", label: "已核验" },
  { key: "abnormal", label: "已拒绝" },
];

export default function AdminPayoutAccounts() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState("pending");
  const [target, setTarget] = useState<any>(null);
  const [actionType, setActionType] = useState<"verified" | "abnormal" | "pending" | "reset_oauth" | null>(null);
  const [reason, setReason] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/payout-accounts", filter],
    queryFn: async () => {
      const url =
        filter === "all"
          ? "/api/admin/payout-accounts?limit=200"
          : `/api/admin/payout-accounts?status=${filter}&limit=200`;
      const r = await fetch(url, { credentials: "include" });
      return r.json();
    },
  });

  const mut = useMutation({
    mutationFn: async ({ id, action, note }: { id: number; action: string; note: string }) => {
      const r = await fetch(`/api/admin/payout-accounts/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, note }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "操作失败");
      return d;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["/api/admin/payout-accounts"] });
      const msg =
        vars.action === "verified"     ? "已标记为核验通过" :
        vars.action === "abnormal"     ? "已标记为账户异常并通知用户" :
        vars.action === "reset_oauth"  ? "已重置授权，用户需重新授权" :
        "已重置为待核验";
      toast({ title: msg });
      setTarget(null);
      setReason("");
    },
    onError: (e: Error) =>
      toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  const items: any[] = data?.items ?? [];

  function openDialog(row: any, type: "verified" | "abnormal" | "pending" | "reset_oauth") {
    setTarget(row);
    setActionType(type);
    setReason("");
  }

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-xl font-bold">收款账户审核</h2>
        <p className="text-sm text-muted-foreground mt-1">
          审核服务方提交的收款账户绑定申请，核验通过后方可参与结算
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {FILTER_TABS.map(tab => (
          <Button
            key={tab.key}
            size="sm"
            variant={filter === tab.key ? "default" : "outline"}
            onClick={() => setFilter(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-muted-foreground text-sm">加载中…</div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center text-muted-foreground text-sm">
            暂无{filter === "pending" ? "待核验" : ""}记录
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    {["ID","用户","类型","账号（脱敏）","真实姓名","手机","核验方式","授权账号","状态","提交时间","操作"].map(h => (
                      <th key={h} className="text-left px-3 py-3 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((row: any) => (
                    <tr key={row.id} className="hover:bg-muted/20">
                      <td className="px-3 py-3 text-muted-foreground text-xs">{row.id}</td>
                      <td className="px-3 py-3 font-medium">{row.userNickname ?? `用户${row.userId}`}</td>
                      <td className="px-3 py-3">{row.payoutType === "alipay" ? "支付宝" : "微信"}</td>
                      <td className="px-3 py-3 font-mono text-xs">{row.accountMasked}</td>
                      <td className="px-3 py-3">{row.realName}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.phone ?? "-"}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                          row.oauthProvider === "alipay" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                          row.oauthProvider === "wechat" ? "bg-green-50 text-green-700 border border-green-200" :
                          "bg-gray-100 text-gray-600"
                        }`}>
                          {row.oauthProvider !== "manual" && <ShieldCheck className="h-3 w-3" />}
                          {row.oauthProviderLabel ?? "人工核验"}
                        </span>
                        {row.reauthRequired && (
                          <span className="ml-1 text-xs text-amber-600">需重新授权</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-muted-foreground">
                        {row.providerOpenIdMasked ?? "-"}
                        {row.oauthAuthedAt && (
                          <div className="text-[10px]">{new Date(row.oauthAuthedAt).toLocaleDateString("zh-CN")}</div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Badge className={STATUS_MAP[row.status]?.cls ?? "badge-default"}>
                          {row.statusLabel}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground text-xs whitespace-nowrap">
                        {new Date(row.createdAt).toLocaleDateString("zh-CN")}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1.5 flex-wrap">
                          {row.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                className="bg-[#52C41A] hover:bg-[#52C41A]/90 text-white h-7 px-2.5 text-xs"
                                onClick={() => openDialog(row, "verified")}
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" />通过
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-[#FF4D4F] text-[#FF4D4F] hover:bg-red-50 h-7 px-2.5 text-xs"
                                onClick={() => openDialog(row, "abnormal")}
                              >
                                <XCircle className="h-3 w-3 mr-1" />拒绝
                              </Button>
                            </>
                          )}
                          {row.status !== "pending" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-muted-foreground"
                              onClick={() => openDialog(row, "pending")}
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />重置
                            </Button>
                          )}
                          {row.oauthProvider !== "manual" && row.status === "verified" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-amber-600 hover:bg-amber-50"
                              onClick={() => openDialog(row, "reset_oauth")}
                            >
                              重置授权
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y">
              {items.map((row: any) => (
                <div key={row.id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">{row.userNickname ?? `用户${row.userId}`}</span>
                    <Badge className={STATUS_MAP[row.status]?.cls ?? "badge-default"}>
                      {row.statusLabel}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    <div>{row.payoutType === "alipay" ? "支付宝" : "微信"} · {row.accountMasked}</div>
                    <div>实名：{row.realName}{row.phone ? ` · ${row.phone}` : ""}</div>
                    <div className="flex items-center gap-1">
                      <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full font-medium ${
                        row.oauthProvider === "alipay" ? "bg-blue-50 text-blue-700" :
                        row.oauthProvider === "wechat" ? "bg-green-50 text-green-700" :
                        "bg-gray-100 text-gray-600"
                      }`}>
                        {row.oauthProvider !== "manual" && <ShieldCheck className="h-3 w-3" />}
                        {row.oauthProviderLabel ?? "人工核验"}
                      </span>
                      {row.providerOpenIdMasked && (
                        <span className="font-mono">{row.providerOpenIdMasked}</span>
                      )}
                    </div>
                    <div>{new Date(row.createdAt).toLocaleDateString("zh-CN")} 提交</div>
                  </div>
                  {row.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-[#52C41A] hover:bg-[#52C41A]/90 text-white flex-1 min-h-[44px] text-xs"
                        onClick={() => openDialog(row, "verified")}
                      >
                        标记核验通过
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-[#FF4D4F] text-[#FF4D4F] flex-1 min-h-[44px] text-xs"
                        onClick={() => openDialog(row, "abnormal")}
                      >
                        拒绝
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 text-xs text-muted-foreground flex-1"
                        onClick={() => openDialog(row, "pending")}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />重置为待核验
                      </Button>
                      {row.oauthProvider !== "manual" && row.status === "verified" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 text-xs text-amber-600 flex-1"
                          onClick={() => openDialog(row, "reset_oauth")}
                        >
                          重置授权
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Dialog */}
      <Dialog open={!!target} onOpenChange={o => !o && setTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {actionType === "verified"    ? "确认核验通过" :
               actionType === "abnormal"    ? "拒绝 / 标记账户异常" :
               actionType === "reset_oauth" ? "重置 OAuth 授权" :
               "重置为待核验"}
            </DialogTitle>
          </DialogHeader>
          {target && (
            <div className="text-sm text-muted-foreground space-y-1 my-1 bg-muted/40 rounded-lg p-3">
              <div>用户：{target.userNickname ?? `用户${target.userId}`}</div>
              <div>账号：{target.accountMasked}（{target.realName}）</div>
              <div>类型：{target.payoutType === "alipay" ? "支付宝" : "微信"}</div>
              <div>核验方式：{target.oauthProviderLabel ?? "人工核验"}</div>
            </div>
          )}
          {actionType === "reset_oauth" && (
            <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800 space-y-1">
              <p className="font-medium">重置授权说明</p>
              <p>将清空该账户的 OAuth token，并要求用户重新授权。状态重置为待核验。</p>
            </div>
          )}
          {actionType === "abnormal" && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">拒绝原因（将展示给用户，建议填写）</p>
              <Textarea
                placeholder="例如：账号与实名不符，请重新填写正确信息后提交"
                value={reason}
                onChange={e => setReason(e.target.value)}
                rows={3}
                className="text-sm"
              />
            </div>
          )}
          {(actionType === "verified" || actionType === "pending") && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">管理备注（可选，仅内部可见）</p>
              <Input
                placeholder="备注…"
                value={reason}
                onChange={e => setReason(e.target.value)}
                className="text-sm"
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTarget(null)}>
              取消
            </Button>
            <Button
              size="sm"
              disabled={mut.isPending}
              className={
                actionType === "abnormal"
                  ? "bg-[#FF4D4F] hover:bg-[#FF4D4F]/90 text-white"
                  : actionType === "verified"
                  ? "bg-[#52C41A] hover:bg-[#52C41A]/90 text-white"
                  : actionType === "reset_oauth"
                  ? "bg-amber-500 hover:bg-amber-500/90 text-white"
                  : ""
              }
              onClick={() => {
                if (!target || !actionType) return;
                mut.mutate({ id: target.id, action: actionType, note: reason });
              }}
            >
              {mut.isPending ? "处理中…" : "确认"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
