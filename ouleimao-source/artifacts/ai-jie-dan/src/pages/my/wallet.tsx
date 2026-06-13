import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, BarChart2, Shield, CreditCard } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

export default function MyAccount() {
  return (
    <>
    <MobileHeader title="我的账户" back="/my" />
    <div className="container mx-auto px-4 py-6 max-w-xl pb-24 md:pb-6">
      <Link href="/my" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
        <ChevronLeft className="h-4 w-4" />返回
      </Link>
      <h1 className="text-2xl font-bold mb-2">我的账户</h1>

      <div className="mb-5 p-3 rounded-xl border bg-gray-50 text-xs text-gray-600 leading-relaxed">
        <strong>资金说明</strong>：本平台订单支付通过支付宝或微信支付通道完成，支付安全由支付服务商保障。平台不设账户余额功能。订单完成后，服务方收益生成结算记录，平台按结算规则处理打款至绑定的收款账户。
        <strong className="text-[#FF4D4F] ml-1">请勿脱离平台私下交易</strong>，平台外交易将无法获得保障、仲裁和售后支持。
      </div>

      <div className="space-y-3">
        <Link href="/my/settlements">
          <Card className="cursor-pointer hover:shadow-md transition-all border-primary/20">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                <BarChart2 className="h-5 w-5 text-[#1677FF]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">我的结算</div>
                <div className="text-xs text-muted-foreground mt-0.5">查看待结算、已结算订单记录</div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/my/deposits">
          <Card className="cursor-pointer hover:shadow-md transition-all border-green-100">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                <Shield className="h-5 w-5 text-[#52C41A]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">保证金记录</div>
                <div className="text-xs text-muted-foreground mt-0.5">查看保证金缴纳与释放记录</div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/my/payout-account">
          <Card className="cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0">
                <CreditCard className="h-5 w-5 text-[#FF7A00]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">收款账户</div>
                <div className="text-xs text-muted-foreground mt-0.5">绑定支付宝或微信收款账户</div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
    </>
  );
}
