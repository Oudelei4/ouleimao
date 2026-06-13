import { Card } from "@/components/ui/card";
import { Wallet } from "lucide-react";

export default function AdminWithdrawals() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">提现审核</h1>
        <p className="text-muted-foreground text-sm">资金/提现功能未在内测开放</p>
      </div>

      <Card className="p-12 flex flex-col items-center justify-center text-center bg-amber-50/40 border-amber-200">
        <Wallet className="h-12 w-12 text-amber-500 mb-4" />
        <div className="text-base font-semibold text-amber-900 mb-2">功能建设中</div>
        <div className="text-sm text-muted-foreground max-w-md leading-relaxed">
          内测期暂不开放真实资金流转、托管与提现。后台不会展示任何模拟提现单据，所有相关数据将在功能正式上线时接入真实资金链路与风控审核流程。
        </div>
        <div className="mt-4 text-xs text-muted-foreground">如需了解上线节奏，请关注「内测说明」。</div>
      </Card>
    </div>
  );
}
