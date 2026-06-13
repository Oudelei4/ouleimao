import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle, CheckCircle2, Clock, CreditCard,
  ArrowLeft, Info, RefreshCw,
} from "lucide-react";

const STATUS_BADGE: Record<string, { label: string; cls: string; Icon: any }> = {
  unbound:  { label: "未完成绑定", cls: "badge-default",  Icon: Info },
  pending:  { label: "审核中",     cls: "badge-warning",  Icon: Clock },
  verified: { label: "已核验",     cls: "badge-success",  Icon: CheckCircle2 },
  abnormal: { label: "账户异常",   cls: "badge-danger",   Icon: AlertTriangle },
};

export default function MyPayoutAccount() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/payout-account");
  }, [user, loading, navigate]);

  // OAuth 回调结果处理
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauth  = params.get("oauth");
    const reason = params.get("reason");
    if (oauth === "success") {
      toast({ title: "绑定成功", description: "收款账户已绑定并核验，可直接投方案和承接订单。" });
      window.history.replaceState({}, "", "/my/payout-account");
      qc.invalidateQueries({ queryKey: ["/api/my/payout-account"] });
    } else if (oauth === "error") {
      const msg =
        reason === "state_mismatch" ? "授权请求已过期，请重新点击绑定按钮" :
        reason === "user_cancelled" ? "您取消了授权操作" :
        reason === "already_bound"  ? "该账号已绑定其他欧雷猫账户" :
        "授权失败，请稍后重试";
      toast({ title: "绑定失败", description: msg, variant: "destructive" });
      window.history.replaceState({}, "", "/my/payout-account");
    }
  }, []);

  // 查询当前收款账户
  const { data: acc, isLoading } = useQuery<any | null>({
    queryKey: ["/api/my/payout-account"],
    queryFn: async () => {
      const r = await fetch("/api/my/payout-account", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });

  // 查询 OAuth 配置状态（公开接口，决定是否显示绑定按钮）
  const { data: oauthStatus } = useQuery<{ alipay: boolean; wechat: boolean }>({
    queryKey: ["/api/oauth/status"],
    queryFn: async () => {
      const r = await fetch("/api/oauth/status");
      return r.ok ? r.json() : { alipay: false, wechat: false };
    },
    staleTime: 60_000,
  });

  async function handleAlipayOAuth() {
    try {
      const r = await fetch("/api/oauth/alipay/authorize", { credentials: "include" });
      const data = await r.json();
      if (!r.ok || !data.authUrl) {
        toast({ title: "暂时无法发起绑定", description: "请稍后重试", variant: "destructive" });
        return;
      }
      window.location.href = data.authUrl;
    } catch {
      toast({ title: "网络错误", description: "请稍后重试", variant: "destructive" });
    }
  }

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-muted-foreground text-sm">加载中…</div>
      </div>
    );
  }

  const statusInfo = acc ? (STATUS_BADGE[acc.status] ?? STATUS_BADGE["unbound"]) : STATUS_BADGE["unbound"];
  const isVerified = acc?.status === "verified";
  const alipayAvailable = oauthStatus?.alipay === true;
  const wechatAvailable = oauthStatus?.wechat === true;
  const anyAvailable = alipayAvailable || wechatAvailable;
  const alipayBound = isVerified && acc?.oauthProvider === "alipay";

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      {/* 顶栏 */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => navigate("/my")}
            className="p-1.5 -ml-1.5 hover:bg-muted/40 rounded-md transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="font-semibold text-base">收款账户</span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* 副标题说明 */}
        <p className="text-xs text-muted-foreground px-0.5">
          完成收款账户绑定后，可提交方案和承接订单。
        </p>

        {/* 当前状态主卡 */}
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-xs text-muted-foreground mb-1.5">当前账户状态</div>
                <Badge className={statusInfo.cls}>
                  <statusInfo.Icon className="h-3 w-3 mr-1" />
                  {statusInfo.label}
                </Badge>
              </div>
              <CreditCard className="h-8 w-8 text-muted-foreground" />
            </div>

            {isVerified && (
              <div className="mt-2.5 space-y-0.5">
                <p className="text-xs text-[#52C41A] font-medium">
                  已绑定 · 已核验 · 可用于提交方案和承接订单
                </p>
                {acc?.verifiedAt && (
                  <p className="text-xs text-muted-foreground">
                    核验时间：{new Date(acc.verifiedAt).toLocaleDateString("zh-CN")}
                  </p>
                )}
                {acc?.oauthAuthedAt && (
                  <p className="text-xs text-muted-foreground">
                    授权时间：{new Date(acc.oauthAuthedAt).toLocaleDateString("zh-CN")}
                  </p>
                )}
                {acc?.providerOpenIdMasked && (
                  <p className="text-xs text-muted-foreground">
                    绑定账号：{acc.providerOpenIdMasked}
                  </p>
                )}
              </div>
            )}

            {acc?.status === "pending" && (
              <p className="text-xs text-muted-foreground mt-2.5">
                账户信息已提交，平台将在 1-3 个工作日内完成核验，结果将通过站内通知告知。
              </p>
            )}

            {acc?.status === "abnormal" && (
              <div className="mt-2.5">
                <p className="text-xs text-[#FF4D4F]">账户信息存在异常，请重新绑定。</p>
                {acc?.rejectedReason && (
                  <p className="text-xs text-[#FF4D4F] mt-1 bg-red-50 rounded px-2 py-1 border border-red-100">
                    原因：{acc.rejectedReason}
                  </p>
                )}
              </div>
            )}

            {acc?.reauthRequired && (
              <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                <RefreshCw className="h-3 w-3" />需要重新绑定
              </p>
            )}
          </CardContent>
        </Card>

        {/* 绑定操作区 —— 仅在渠道真实可用时显示按钮 */}
        {anyAvailable ? (
          <Card>
            <CardContent className="pt-4 pb-4 space-y-3">
              <p className="text-sm font-medium text-gray-700">
                {isVerified ? "重新绑定收款账户" : "绑定收款账户"}
              </p>

              {alipayAvailable && (
                <Button
                  className="w-full bg-[#1677FF] hover:bg-[#1677FF]/90 text-white min-h-[44px]"
                  onClick={handleAlipayOAuth}
                >
                  {alipayBound ? (
                    <><CheckCircle2 className="h-4 w-4 mr-2" />支付宝已绑定（重新绑定）</>
                  ) : (
                    "绑定支付宝"
                  )}
                </Button>
              )}

              {wechatAvailable && (
                <Button
                  variant="outline"
                  className="w-full min-h-[44px]"
                  onClick={() =>
                    (window.location.href = "/api/oauth/wechat/authorize")
                  }
                >
                  绑定微信
                </Button>
              )}

              <p className="text-xs text-muted-foreground">
                绑定仅用于核验收款账户归属，不读取余额、交易流水或支付密码。
              </p>
            </CardContent>
          </Card>
        ) : (
          !isVerified && (
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  完成收款账户绑定后，可提交方案和承接订单。当前账户状态：未完成绑定。
                </p>
              </CardContent>
            </Card>
          )
        )}

      </div>
    </div>
  );
}
