import { useState, useEffect } from "react";
import { Link, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { PageMeta } from "@/components/PageMeta";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Clock, Users, AlertCircle, Flame, Plus, Shield } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { TaskImageGallery } from "@/components/MediaThumb";
import { formatMoneyCents } from "@/lib/money";

const CATEGORIES = [
  { label: "全部", value: "全部" },
  { label: "AI视频/短剧", value: "AI视频" },
  { label: "做个小工具", value: "小工具" },
  { label: "学习/资料", value: "学习" },
  { label: "本地商家", value: "商家" },
  { label: "自媒体账号", value: "自媒体" },
  { label: "AI自动化", value: "自动化" },
  { label: "灵感变作品", value: "灵感" },
  { label: "基础快单", value: "快单" },
  { label: "其它", value: "其它" },
];

const SUB_TAGS: Record<string, string[]> = {
  "AI视频": ["AI短剧", "数字人口播", "梦境成片", "故事成片", "纪念视频", "小说片段", "宠物视频", "电影感", "幻想世界", "自媒体故事", "分镜脚本", "AI配音", "剪辑合成", "角色一致性"],
  "小工具": ["查询器", "网页小工具", "小游戏", "AI聊天角色", "表格工具", "App原型"],
  "学习": ["学术报告", "文献整理", "考研资料", "课程笔记", "PPT", "读书卡片", "学习计划"],
  "商家": ["门店宣传图", "探店脚本", "团购图", "短视频文案", "活动海报", "商家AI账号"],
  "自媒体": ["账号定位", "选题库", "短视频脚本", "小红书内容", "内容日历", "直播脚本"],
  "自动化": ["工具安装/排错", "OpenClaw", "Dify", "Coze", "n8n", "ComfyUI", "Stable Diffusion", "API 接入", "服务器部署", "Agent 配置", "工具报错", "客服自动回复", "表格处理", "私域自动化", "企业知识库"],
  "灵感": ["梦境成片", "故事创作", "角色设定", "漫画分镜", "音乐MV", "虚拟偶像"],
  "快单": ["AI海报", "AI图片", "AI文案", "AI PPT", "AI头像", "商品图", "简历", "表情包"],
};

function TaskCard({ task }: { task: any }) {
  const budget = formatBudget(task);

  const statusColor: Record<string, string> = {
    "招募中": "badge-success",
    "沟通中": "badge-info",
    "进行中": "badge-warning",
    "已完成": "badge-default",
    "已关闭": "badge-default",
  };

  return (
    <Link href={`/tasks/${task.id}`}>
      <Card className="hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group border h-full">
        <CardContent className="p-4">
          <div className="flex justify-between items-start mb-2.5 gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="badge-default text-xs">{task.category}</Badge>
              {task.isOfficialExample && <Badge className="text-xs text-white border-none" style={{background:"#1677FF"}}>官方示例</Badge>}
              {task.isUrgent && <Badge className="badge-danger text-xs gap-0.5"><Flame className="h-3 w-3" />急单</Badge>}
              {task.allowPhased && <Badge className="badge-info text-xs">可分阶段</Badge>}
              {(task.matchTags as string[])?.includes("低门槛体验") && (
                <Badge className="text-xs bg-green-50 text-green-700 border border-green-200">低门槛体验</Badge>
              )}
              {/* V8.1-D1: 保证金 badge */}
              {task.needDeposit && task.depositAmount && (
                <Badge className="text-xs gap-0.5 bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                  <Shield className="h-3 w-3" />需保证金 {formatMoneyCents(task.depositAmount)}
                </Badge>
              )}
            </div>
            <span className={`font-bold text-sm whitespace-nowrap shrink-0 ${task.budgetType === "negotiable" ? "text-muted-foreground" : ""}`}
              style={task.budgetType !== "negotiable" ? { color: "#FF7A00" } : {}}>
              {budget}
            </span>
          </div>
          <h3 className="font-bold text-sm mb-2 group-hover:text-primary transition-colors line-clamp-2 leading-snug">
            {task.title}
          </h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3 flex-wrap">
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{task.deadline}</span>
            <span className="flex items-center gap-1"><Users className="h-3 w-3" />{task.applicationCount}人报名</span>
            <span className="flex items-center gap-1">交付：{task.deliveryDays ? `${task.deliveryDays} 天` : "可协商"}</span>
          </div>
          {/* V8.2-A: 匹配标签 */}
          {(task.matchTags?.length > 0 || task.recommendedProviderTypes?.length > 0) && (
            <div className="flex flex-wrap gap-1 mb-2">
              {(task.matchTags as string[]).slice(0, 4).map((tag: string) => (
                <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">{tag}</span>
              ))}
              {(task.recommendedProviderTypes as string[]).slice(0, 2).map((t: string) => (
                <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100">适合·{t}</span>
              ))}
            </div>
          )}
          {task.media?.length > 0 && <TaskImageGallery items={task.media} />}
          <div className="flex items-center justify-between pt-2.5 border-t mt-3">
            <div className="flex items-center gap-1.5">
              <UserAvatar src={task.publisherAvatar} size={20} />
              <span className="text-xs text-muted-foreground">{task.publisherNickname}</span>
            </div>
            <Badge className={`text-xs ${statusColor[task.status] ?? "badge-default"}`}>{task.status}</Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function TaskCardSkeleton() {
  return (
    <Card><CardContent className="p-4 space-y-2.5">
      <div className="flex justify-between"><Skeleton className="h-5 w-20" /><Skeleton className="h-5 w-16" /></div>
      <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" />
      <div className="flex gap-3"><Skeleton className="h-3.5 w-16" /><Skeleton className="h-3.5 w-12" /></div>
    </CardContent></Card>
  );
}

export default function Tasks() {
  const searchString = useSearch();
  const initialQ = (() => {
    try { return new URLSearchParams(searchString).get("q") ?? ""; } catch { return ""; }
  })();
  const [category, setCategory] = useState("全部");
  const [subTag, setSubTag] = useState("");
  const [search, setSearch] = useState(initialQ);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("latest");
  const [depositRequired, setDepositRequired] = useState(false);
  const [lowThreshold, setLowThreshold] = useState(false);

  useEffect(() => {
    try {
      const q = new URLSearchParams(searchString).get("q") ?? "";
      setSearch(q);
      setPage(1);
    } catch { /* noop */ }
  }, [searchString]);

  const { data, isLoading } = useQuery({
    queryKey: ["/api/tasks", category, page, sort, depositRequired, lowThreshold],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category !== "全部") params.set("category", category);
      params.set("page", String(page));
      params.set("sort", sort);
      if (depositRequired) params.set("depositRequired", "true");
      if (lowThreshold) params.set("tag", "低门槛体验");
      const res = await fetch(`/api/tasks?${params}`);
      return res.json();
    },
  });

  const allTasks = data?.tasks ?? [];
  const total = data?.total ?? 0;
  const tasks = search ? allTasks.filter((t: any) => t.title?.includes(search) || t.description?.includes(search)) : allTasks;
  const currentCat = CATEGORIES.find(c => c.value === category || c.label === category);
  const subTags = currentCat ? (SUB_TAGS[currentCat.value] ?? []) : [];

  return (
    <div className="container mx-auto px-4 py-5 max-w-6xl pb-24 md:pb-6">
      <PageMeta
        title="需求大厅 — 浏览 AI 需求"
        description="浏览买家发布的真实 AI 需求：视频制作、自动化工具、本地商家宣传、学习资料等。找到合适的单子，投递方案。"
        canonicalPath="/tasks"
        noindex={!!search}
      />
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold">需求大厅</h1>
          <p className="text-xs text-muted-foreground mt-1">浏览买家发布的真实需求，找到适合你的单子</p>
        </div>
        <Link href="/publish">
          <Button size="sm" className="gap-1.5 text-white border-none font-bold hidden md:flex" style={{ background: "#FF7A00" }}>
            <Plus className="h-4 w-4" /> 发需求
          </Button>
        </Link>
      </div>

      {/* Search */}
      <form
        onSubmit={(e) => { e.preventDefault(); setPage(1); }}
        className="relative mb-4"
        role="search"
      >
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜 AI 工具、商家宣传、资料整理…" className="pl-9 rounded-xl" />
      </form>
      {search && (
        <div className="mb-3 text-xs text-muted-foreground flex items-center gap-2">
          <span>搜索：<strong className="text-foreground">{search}</strong></span>
          <button onClick={() => setSearch("")} className="text-primary hover:underline">清除</button>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
        {CATEGORIES.map(cat => (
          <button key={cat.value} onClick={() => { setCategory(cat.value); setSubTag(""); setPage(1); }}
            className={`chip ${category === cat.value ? "chip-active" : ""}`}>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Sub tags */}
      {subTags.length > 0 && (
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-hide">
          {subTags.map(t => (
            <button key={t} onClick={() => setSubTag(subTag === t ? "" : t)}
              className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
                subTag === t ? "bg-primary/10 text-primary border-primary/30 font-medium" : "bg-white border-border text-muted-foreground"
              }`}>
              {t}
            </button>
          ))}
        </div>
      )}

      {/* V8.1-D1 / V8.2-B: 特殊筛选标签 */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <button
          onClick={() => { setDepositRequired(v => !v); setPage(1); }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
            depositRequired ? "bg-amber-50 text-amber-700 border-amber-300 font-medium" : "bg-white border-border text-muted-foreground hover:border-amber-300"
          }`}>
          <Shield className="h-3 w-3" />只看需保证金
        </button>
        <button
          onClick={() => { setLowThreshold(v => !v); setPage(1); }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
            lowThreshold ? "bg-green-50 text-green-700 border-green-300 font-medium" : "bg-white border-border text-muted-foreground hover:border-green-300"
          }`}>
          ✓ 低门槛体验
        </button>
      </div>

      <div className="flex items-center justify-between mb-4 text-xs text-muted-foreground">
        <span>共 <strong className="text-foreground">{total}</strong> 个需求
          {depositRequired && <span className="ml-1 text-amber-600">（仅需保证金）</span>}
          {lowThreshold && <span className="ml-1 text-green-600">（低门槛体验）</span>}
        </span>
        <div className="flex items-center gap-1">
          {(["latest","highest","hottest","deadline"] as const).map(k => {
            const LABEL: Record<string,string> = { latest:"最新", highest:"预算最高", hottest:"最多报名", deadline:"截止最近" };
            return (
              <button key={k} onClick={() => { setSort(k); setPage(1); }}
                className={`px-2 py-1 rounded text-[11px] transition-colors ${sort === k ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"}`}>
                {LABEL[k]}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <TaskCardSkeleton key={i} />)}
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <AlertCircle className="mx-auto h-10 w-10 mb-3 opacity-30" />
          {search ? (
            <>
              <p className="font-medium mb-2">没有找到相关内容</p>
              <p className="text-sm mb-5">换个关键词试试，或浏览全部需求</p>
              <div className="flex justify-center gap-2">
                <Button variant="outline" onClick={() => setSearch("")}>查看全部</Button>
                <Link href="/publish"><Button className="border-none text-white" style={{ background: "#1677FF" }}>发布需求</Button></Link>
              </div>
            </>
          ) : (
            <>
              <p className="font-medium mb-2">这个分类暂时没有需求</p>
              <p className="text-sm mb-5">换个分类看看，或者自己发一个需求</p>
              <Link href="/publish"><Button className="border-none text-white" style={{ background: "#1677FF" }}>免费发需求</Button></Link>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tasks.map((task: any) => <TaskCard key={task.id} task={task} />)}
          </div>
          {total > 20 && (
            <div className="flex justify-center mt-6 gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>上一页</Button>
              <span className="flex items-center px-3 text-xs text-muted-foreground">第 {page} 页</span>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={tasks.length < 20}>下一页</Button>
            </div>
          )}
        </>
      )}

      {/* Mobile publish FAB */}
      <Link href="/publish" className="md:hidden">
        <button className="fixed bottom-20 right-4 z-40 w-12 h-12 rounded-full text-white shadow-lg flex items-center justify-center"
          style={{ background: "#1677FF" }}>
          <Plus className="h-5 w-5" />
        </button>
      </Link>
    </div>
  );
}
