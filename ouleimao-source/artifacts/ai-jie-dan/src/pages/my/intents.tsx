import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChevronRight, MessageSquare } from "lucide-react";
import { useAuth } from "@/lib/auth";

const STATUS_COLOR: Record<string, string> = {
  "待确认方案": "badge-warning", "待付款托管": "badge-info",
  "已取消": "badge-default", "已转为正式订单": "badge-success",
};

const STATUS_LABEL: Record<string, string> = {
  "待付款托管": "待支付",
};

export default function MyIntents() {
  const { user } = useAuth();
  const [loc] = useLocation();
  const initialRole = loc.includes("creator") ? "creator" : "buyer";
  const [tab, setTab] = useState<string>(initialRole);

  useEffect(() => { setTab(initialRole); }, [initialRole]);

  const { data: intents = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/order-intents/my"],
    queryFn: async () => { const r = await fetch("/api/order-intents/my", { credentials: "include" }); return r.ok ? r.json() : []; },
  });
  const { data: myProposalsRaw = [] } = useQuery<any[]>({
    queryKey: ["/api/applications/my"],
    queryFn: async () => { const r = await fetch("/api/applications/my", { credentials: "include" }); return r.ok ? r.json() : []; },
  });

  // V7.6-B8.1: 默认不展示已撤回/已删除/已取消方案；管理员后台可查历史
  const HIDDEN_APP_STATUS = new Set(["已撤回", "已删除", "已取消", "withdrawn", "deleted", "cancelled"]);
  const myProposals = myProposalsRaw.filter(p => !HIDDEN_APP_STATUS.has(p?.status));
  const HIDDEN_INTENT_STATUS = new Set(["已取消", "已删除", "已撤回", "cancelled", "deleted", "withdrawn"]);
  const visibleIntents = intents.filter(i => !HIDDEN_INTENT_STATUS.has(i?.status));
  const buyerIntents = visibleIntents.filter(i => i.buyerId === user?.id);
  const creatorIntents = visibleIntents.filter(i => i.creatorId === user?.id);

  return (
    <div className="container mx-auto px-4 py-5 max-w-3xl">
      <h1 className="text-xl font-bold mb-4">我的方案与订单意向</h1>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full">
          <TabsTrigger value="buyer" className="flex-1">买家视角（{buyerIntents.length}）</TabsTrigger>
          <TabsTrigger value="creator" className="flex-1">创作者视角（{myProposals.length}）</TabsTrigger>
        </TabsList>

        <TabsContent value="buyer" className="mt-3 space-y-2">
          <p className="text-xs text-muted-foreground mb-2">我作为买家选中的方案与生成的订单意向</p>
          {isLoading ? <Skeleton className="h-32 w-full"/> :
            buyerIntents.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">
                暂无收到的方案 / 订单意向<br/>
                <Link href="/publish"><Button className="mt-3 bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">发布需求</Button></Link>
              </CardContent></Card>
            ) : buyerIntents.map(i => <IntentRow key={i.id} i={i}/>)}
        </TabsContent>

        <TabsContent value="creator" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground mb-2">我提交的方案与被选中后生成的订单意向</p>

          <div>
            <h3 className="text-xs font-semibold text-muted-foreground mb-1.5">已被选中（订单意向）</h3>
            {creatorIntents.length === 0 ? (
              <Card><CardContent className="py-6 text-center text-xs text-muted-foreground">暂无被选中的方案</CardContent></Card>
            ) : creatorIntents.map(i => <IntentRow key={i.id} i={i}/>)}
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-semibold text-muted-foreground mb-1.5">我提交的全部方案</h3>
            {myProposals.length === 0 ? (
              <Card><CardContent className="py-6 text-center text-xs text-muted-foreground">
                暂未提交方案<br/>
                <Link href="/tasks"><Button size="sm" variant="outline" className="mt-3">去广场找单</Button></Link>
              </CardContent></Card>
            ) : myProposals.map(p => (
              <Link key={p.id} href={`/tasks/${p.taskId}`}>
                <Card className="hover:border-[#FFD21E] transition-all cursor-pointer mb-2">
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <Badge className="badge-default text-[10px] px-1.5 h-4">{p.status}</Badge>
                        <span className="text-xs text-muted-foreground">¥{p.quoteAmount} · {p.period}</span>
                      </div>
                      <div className="text-sm font-medium line-clamp-1">{p.taskTitle}</div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground"/>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function IntentRow({ i }: { i: any }) {
  return (
    <Link href={`/order-intents/${i.id}`}>
      <Card className="hover:border-[#FFD21E] transition-all cursor-pointer mb-2">
        <CardContent className="p-3">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge className={`${STATUS_COLOR[i.status] || "badge-default"} text-[10px] px-1.5 h-4`}>{STATUS_LABEL[i.status] ?? i.status}</Badge>
            <span className="text-[10px] text-muted-foreground">#{i.id} · {new Date(i.createdAt).toLocaleDateString("zh-CN")}</span>
            <span className="ml-auto text-sm text-[#FF7A00] font-bold">¥{i.amount}</span>
          </div>
          <div className="text-sm font-medium mb-1 line-clamp-1">{i.title}</div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>买家 {i.buyerNickname} · 创作者 {i.creatorNickname}</span>
            {i.conversationId && <MessageSquare className="h-3 w-3"/>}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
