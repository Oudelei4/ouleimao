import { useState } from "react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Smartphone } from "lucide-react";

type Item = { id: string; text: string; path?: string };
type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    title: "首页 / 导航",
    items: [
      { id: "home-1", text: "首页 banner 不被顶部导航遮挡，搜索可见", path: "/" },
      { id: "home-2", text: "底部导航条 5 个按钮可点，「发布」按钮居中且不挡内容", path: "/" },
      { id: "home-3", text: "页面滚动到底，不会被底部导航完全遮挡（需有 pb-safe）" },
    ],
  },
  {
    title: "需求大厅 / 任务详情",
    items: [
      { id: "tasks-1", text: "广场列表卡片显示「官方示例」徽 (蓝色)", path: "/tasks" },
      { id: "tasks-2", text: "点击任务详情，能看到完整描述和申请按钮", path: "/tasks/1" },
      { id: "tasks-3", text: "「申请接单」按钮在底部不被导航条遮挡，弹窗打开正常" },
      { id: "tasks-4", text: "买家本人查看自己任务时显示申请列表", path: "/tasks/1" },
    ],
  },
  {
    title: "发布 / 提交",
    items: [
      { id: "pub-1", text: "/publish 页面表单完整，提交按钮可见", path: "/publish" },
      { id: "pub-2", text: "/feedback 页面提交后显示成功状态", path: "/feedback" },
      { id: "pub-3", text: "/circle/post 输入区不被键盘遮挡" },
      { id: "pub-4", text: "/cards/post 上传/提交按钮不被遮挡", path: "/cards/post" },
    ],
  },
  {
    title: "私信 / 风控",
    items: [
      { id: "msg-1", text: "/messages 列表正常加载", path: "/messages" },
      { id: "msg-2", text: "私信详情页，发送框在底部不被导航遮挡（应有 padding-bottom）" },
      { id: "msg-3", text: "发送含「加我微信」等字样会被风险拦截提示" },
    ],
  },
  {
    title: "我的账户",
    items: [
      { id: "my-1", text: "/my 各个入口可点击，不与底部导航重叠", path: "/my" },
      { id: "my-2", text: "/my/wallet 顶部 banner 显示「内测演示数据」（黄）", path: "/my/wallet" },
      { id: "my-3", text: "/my/intents 列表卡片完整可见", path: "/my/intents" },
      { id: "my-4", text: "/order-intents/:id 顶部显示内测说明 banner" },
    ],
  },
  {
    title: "规则 / 帮助",
    items: [
      { id: "rules-1", text: "/beta /rules /terms /privacy 全部可访问", path: "/beta" },
      { id: "rules-2", text: "/rules 6+ 子页跳转正常", path: "/rules" },
      { id: "rules-3", text: "/guide 4 个角色卡显示完整", path: "/guide" },
      { id: "rules-4", text: "/support 至少 5 个问答可展开", path: "/support" },
    ],
  },
  {
    title: "全站标识",
    items: [
      { id: "tag-1", text: "页脚显示当前版本号（非硬编码）" },
      { id: "tag-2", text: "页脚「用户协议 / 隐私政策」链接到 /terms /privacy 而不是 /rules" },
      { id: "tag-3", text: "页面里没有写死「销量 / 好评率」等假数字" },
    ],
  },
];

export default function QaMobileChecklist() {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const allItems = GROUPS.flatMap(g => g.items);
  const doneCount = allItems.filter(i => done[i.id]).length;
  const pct = Math.round((doneCount / allItems.length) * 100);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
      <div className="text-center mb-6">
        <Badge style={{ background: "#FFD21E", color: "#1F1F1F" }} className="mb-3">QA 工具 · 内测</Badge>
        <h1 className="text-2xl font-bold mb-1 flex items-center justify-center gap-2">
          <Smartphone className="h-6 w-6" />移动端手测清单
        </h1>
        <p className="text-muted-foreground text-sm">用手机依次过一遍，勾选完即可上线内测</p>
      </div>

      <Card className="mb-5 border-primary/30 bg-primary/5">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">完成进度</div>
            <div className="text-xs text-muted-foreground">{doneCount} / {allItems.length} 项</div>
          </div>
          <div className="text-3xl font-bold" style={{ color: "#FF7A00" }}>{pct}%</div>
        </CardContent>
      </Card>

      <div className="space-y-5">
        {GROUPS.map(g => (
          <Card key={g.title}>
            <CardContent className="p-5">
              <h2 className="font-bold text-sm mb-3 text-muted-foreground uppercase tracking-wide">{g.title}</h2>
              <div className="space-y-2">
                {g.items.map(it => {
                  const ok = !!done[it.id];
                  return (
                    <button key={it.id}
                      onClick={() => setDone(d => ({ ...d, [it.id]: !d[it.id] }))}
                      className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-muted/40 transition-colors">
                      {ok ? <CheckCircle2 className="h-5 w-5 text-[#52C41A] shrink-0 mt-0.5" />
                          : <Circle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />}
                      <span className={`text-sm leading-relaxed flex-1 ${ok ? "line-through text-muted-foreground" : ""}`}>
                        {it.text}
                      </span>
                      {it.path && <Link href={it.path} className="text-xs text-primary shrink-0 px-2 py-0.5 rounded border border-primary/40 hover:bg-primary/5" onClick={e => e.stopPropagation()}>打开</Link>}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 text-xs text-muted-foreground text-center">
        发现问题？请到 <Link href="/feedback" className="text-primary">/feedback</Link> 提交，描述时附上页面路径
      </div>
    </div>
  );
}
