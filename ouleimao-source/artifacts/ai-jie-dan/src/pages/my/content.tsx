import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  FileText, BookOpen, Package, MessageCircle, Image as ImageIcon, UserSquare2,
  Plus, ExternalLink, EyeOff, Eye, Trash2, Edit2,
} from "lucide-react";

type TabKey = "tasks" | "card" | "services" | "resources" | "works" | "posts";

const TABS: { key: TabKey; name: string; icon: any; postHref?: string; emptyHint: string }[] = [
  { key: "tasks", name: "AI 需求", icon: FileText, postHref: "/publish", emptyHint: "你还没发布过 AI 需求" },
  { key: "card", name: "创作者信息", icon: UserSquare2, postHref: "/cards/post", emptyHint: "你还没创建创作者信息" },
  { key: "services", name: "服务包", icon: Package, postHref: "/my/services", emptyHint: "你还没发布过服务包" },
  { key: "resources", name: "1元内容", icon: BookOpen, postHref: "/resources/post", emptyHint: "你还没发布过 1 元内容" },
  { key: "works", name: "作品橱窗", icon: ImageIcon, postHref: "/works/post", emptyHint: "你还没上传作品" },
  { key: "posts", name: "圈子帖子", icon: MessageCircle, postHref: "/circle/post", emptyHint: "你还没发布过圈子帖子" },
];

export default function MyContent() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<TabKey>("tasks");
  const { toast } = useToast();
  const qc = useQueryClient();

  if (!loading && !user) { navigate("/login?next=/my/content"); return null; }

  // ─── Queries (one per tab, only enabled for active tab) ────────────────────
  const tasksQ = useQuery<any[]>({
    queryKey: ["/api/tasks/my"], enabled: tab === "tasks",
    queryFn: async () => { const r = await fetch("/api/tasks/my", { credentials: "include" }); if (!r.ok) throw new Error(); return r.json(); },
  });
  const cardQ = useQuery<any>({
    queryKey: ["/api/my/card"], enabled: tab === "card",
    queryFn: async () => { const r = await fetch("/api/my/card", { credentials: "include" }); if (r.status === 404) return null; if (!r.ok) throw new Error(); return r.json(); },
  });
  const servicesQ = useQuery<any[]>({
    queryKey: ["/api/services/mine/all"], enabled: tab === "services",
    queryFn: async () => { const r = await fetch("/api/services/mine/all", { credentials: "include" }); if (!r.ok) throw new Error(); return r.json(); },
  });
  const resourcesQ = useQuery<any[]>({
    queryKey: ["/api/resources/mine/all"], enabled: tab === "resources",
    queryFn: async () => { const r = await fetch("/api/resources/mine/all", { credentials: "include" }); if (!r.ok) throw new Error(); return r.json(); },
  });
  const worksQ = useQuery<any[]>({
    queryKey: ["/api/works-showcase/mine"], enabled: tab === "works",
    queryFn: async () => { const r = await fetch("/api/works-showcase/mine", { credentials: "include" }); if (!r.ok) throw new Error(); return r.json(); },
  });
  const postsQ = useQuery<any[]>({
    queryKey: ["/api/circle/posts/mine"], enabled: tab === "posts",
    queryFn: async () => { const r = await fetch("/api/circle/posts/mine", { credentials: "include" }); if (!r.ok) throw new Error(); return r.json(); },
  });

  // ─── Mutations ─────────────────────────────────────────────────────────────
  const postPatch = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "delete" | "hide" | "unhide" }) => {
      const r = await fetch(`/api/circle/posts/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/circle/posts/mine"] }); toast({ title: "已更新" }); },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  // V7.3: tasks/services/resources 通用 PATCH/DELETE
  const itemAction = useMutation({
    mutationFn: async ({ kind, id, method, body }: { kind: "tasks" | "services" | "resources"; id: number; method: "PATCH" | "DELETE"; body?: any }) => {
      const r = await fetch(`/api/${kind}/${id}`, {
        method, credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? "操作失败");
      return data;
    },
    onSuccess: (_d, v) => {
      const key = v.kind === "tasks" ? "/api/tasks/my" : v.kind === "services" ? "/api/services/mine/all" : "/api/resources/mine/all";
      qc.invalidateQueries({ queryKey: [key] });
      toast({ title: "已更新" });
    },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  const meta = TABS.find(t => t.key === tab)!;
  const isLoading = (
    tab === "tasks" ? tasksQ.isLoading
    : tab === "card" ? cardQ.isLoading
    : tab === "services" ? servicesQ.isLoading
    : tab === "resources" ? resourcesQ.isLoading
    : tab === "works" ? worksQ.isLoading
    : postsQ.isLoading
  );

  return (
    <div className="space-y-4 px-4 py-4 md:px-6 md:max-w-4xl md:mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2"><Edit2 className="h-5 w-5 text-primary" />我的内容</h1>
          <p className="text-xs text-muted-foreground mt-1">在这里集中管理你发布的所有内容（删除/隐藏后前台立即生效）</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 transition-colors ${active ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="h-3.5 w-3.5" />{t.name}
            </button>
          );
        })}
      </div>

      {meta.postHref && (
        <Link href={meta.postHref}>
          <Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90 w-full md:w-auto"><Plus className="h-3.5 w-3.5 mr-1" />新发布 {meta.name}</Button>
        </Link>
      )}

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : (
        <>
          {tab === "tasks" && <TasksList items={tasksQ.data ?? []} emptyHint={meta.emptyHint} onAction={(id, action) => itemAction.mutate({ kind: "tasks", id, method: action === "delete" ? "DELETE" : "PATCH", body: action === "delete" ? undefined : { action } })} pending={itemAction.isPending} />}
          {tab === "card" && <CardSection card={cardQ.data} />}
          {tab === "services" && <ManageList kind="services" items={servicesQ.data ?? []} hrefBase="/services" emptyHint={meta.emptyHint} onAction={(id, action) => itemAction.mutate({ kind: "services", id, method: action === "delete" ? "DELETE" : "PATCH", body: action === "delete" ? undefined : { action } })} pending={itemAction.isPending} />}
          {tab === "resources" && <ManageList kind="resources" items={resourcesQ.data ?? []} hrefBase="/resources" emptyHint={meta.emptyHint} onAction={(id, action) => itemAction.mutate({ kind: "resources", id, method: action === "delete" ? "DELETE" : "PATCH", body: action === "delete" ? undefined : { action } })} pending={itemAction.isPending} />}
          {tab === "works" && <SimpleList items={(worksQ.data ?? []).map((w: any) => ({ id: w.id, title: w.title, status: w.status ?? "已发布", sub: w.coverUrl ? "含封面" : "", href: `/profile/${user?.id ?? ""}` }))} editHrefBuilder={null} emptyHint={meta.emptyHint} />}
          {tab === "posts" && <PostsList items={postsQ.data ?? []} onAction={(id, action) => postPatch.mutate({ id, action })} pending={postPatch.isPending} />}
        </>
      )}
    </div>
  );
}

type ItemAct = "hide" | "unhide" | "close" | "reopen" | "delete";

function TasksList({ items, emptyHint, onAction, pending }: { items: any[]; emptyHint: string; onAction: (id: number, action: ItemAct) => void; pending: boolean }) {
  if (items.length === 0) return <Empty hint={emptyHint} />;
  const onDel = (t: any) => {
    if (t.isOfficialExample) { alert("官方示例不可删除"); return; }
    if (confirm("删除这条 AI 需求？\n\n如已有方案/订单意向，无法硬删，建议改为关闭或隐藏。")) onAction(t.id, "delete");
  };
  return (
    <div className="space-y-2">
      {items.map((t: any) => (
        <Card key={t.id}><CardContent className="p-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge className="badge-info text-[10px]">{t.category}</Badge>
              <StatusBadge status={t.status} />
              {t.isOfficialExample && <Badge className="badge-warning text-[10px]">官方示例</Badge>}
              {t.isHidden && <Badge className="badge-warning text-[10px]">已隐藏</Badge>}
              {t.isClosed && <Badge className="badge-default text-[10px]">已关闭</Badge>}
            </div>
            <Link href={`/tasks/${t.id}`} className="text-sm font-medium hover:text-primary line-clamp-1 inline-flex items-center gap-1">{t.title}<ExternalLink className="h-3 w-3" /></Link>
            <p className="text-[11px] text-muted-foreground mt-0.5">¥{t.budgetMin ?? t.budgetFixed ?? "面议"}{t.budgetMax ? `-${t.budgetMax}` : ""} · 申请 {t.applicantCount ?? 0} 人 · 交付 {t.deliveryDays ? `${t.deliveryDays} 天` : "可协商"}</p>
          </div>
          {!t.isOfficialExample && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Link href={`/tasks/${t.id}/edit`}><Button size="sm" variant="outline"><Edit2 className="h-3.5 w-3.5 mr-1" />编辑</Button></Link>
              {t.isClosed
                ? <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(t.id, "reopen")}>重新开放</Button>
                : <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(t.id, "close")}>关闭</Button>}
              {t.isHidden
                ? <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(t.id, "unhide")}><Eye className="h-3.5 w-3.5 mr-1" />恢复</Button>
                : <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(t.id, "hide")}><EyeOff className="h-3.5 w-3.5 mr-1" />隐藏</Button>}
              <Button size="sm" variant="outline" disabled={pending} className="text-[#FF4D4F] border-[#FF4D4F]/40" onClick={() => onDel(t)}><Trash2 className="h-3.5 w-3.5 mr-1" />删除</Button>
            </div>
          )}
        </CardContent></Card>
      ))}
    </div>
  );
}

function ManageList({ kind, items, hrefBase, emptyHint, onAction, pending }: { kind: "services" | "resources"; items: any[]; hrefBase: string; emptyHint: string; onAction: (id: number, action: ItemAct) => void; pending: boolean }) {
  if (items.length === 0) return <Empty hint={emptyHint} />;
  return (
    <div className="space-y-2">
      {items.map((it: any) => (
        <Card key={it.id}><CardContent className="p-3">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <StatusBadge status={it.status} />
            {it.isOfficialExample && <Badge className="badge-warning text-[10px]">官方示例</Badge>}
            {it.isHidden && <Badge className="badge-warning text-[10px]">已隐藏</Badge>}
          </div>
          <Link href={`${hrefBase}/${it.id}`} className="text-sm font-medium line-clamp-1 inline-flex items-center gap-1 hover:text-primary">{it.title}<ExternalLink className="h-3 w-3" /></Link>
          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{kind === "services" ? `服务包 · ${it.category ?? ""} · 沟通后报价` : `1 元内容 · ${it.category ?? ""}`}</p>
          {!it.isOfficialExample && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Link href={`${hrefBase}/${it.id}/edit`}><Button size="sm" variant="outline"><Edit2 className="h-3.5 w-3.5 mr-1" />编辑</Button></Link>
              {it.isHidden
                ? <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(it.id, "unhide")}><Eye className="h-3.5 w-3.5 mr-1" />恢复</Button>
                : <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(it.id, "hide")}><EyeOff className="h-3.5 w-3.5 mr-1" />隐藏</Button>}
              <Button size="sm" variant="outline" disabled={pending} className="text-[#FF4D4F] border-[#FF4D4F]/40" onClick={() => { if (confirm(`删除该${kind === "services" ? "服务包" : "1 元内容"}？`)) onAction(it.id, "delete"); }}><Trash2 className="h-3.5 w-3.5 mr-1" />删除</Button>
            </div>
          )}
        </CardContent></Card>
      ))}
    </div>
  );
}

function CardSection({ card }: { card: any }) {
  if (!card) return (
    <Card><CardContent className="p-6 text-center">
      <UserSquare2 className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
      <p className="text-sm text-muted-foreground mb-3">你还没创建创作者信息</p>
      <Link href="/cards/post"><Button size="sm" className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90">立即创建</Button></Link>
    </CardContent></Card>
  );
  return (
    <Card><CardContent className="p-3">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge className="badge-success text-[10px]">{card.status ?? "已发布"}</Badge>
            <Badge className="badge-default text-[10px]">{card.acceptStatus === "open" ? "接单中" : card.acceptStatus === "limited" ? "只接合适需求" : "暂停接单"}</Badge>
            {card.isHomeRecommended && <Badge className="badge-warning text-[10px]">首页推荐</Badge>}
          </div>
          <p className="font-semibold text-sm">{card.nickname}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{card.selfIntro || "未填写自我介绍"}</p>
          {card.skills?.length > 0 && <div className="flex flex-wrap gap-1 mt-2">{card.skills.slice(0, 6).map((s: string) => <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-muted">{s}</span>)}</div>}
        </div>
        <Link href="/my/card"><Button size="sm" variant="outline"><Edit2 className="h-3.5 w-3.5 mr-1" />编辑</Button></Link>
      </div>
    </CardContent></Card>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function SimpleList({ items, editHrefBuilder, emptyHint }: { items: any[]; editHrefBuilder: ((id: number) => string) | null; emptyHint: string }) {
  if (items.length === 0) return <Empty hint={emptyHint} />;
  return (
    <div className="space-y-2">
      {items.map(it => (
        <Card key={it.id}><CardContent className="p-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge status={it.status} />
            </div>
            <Link href={it.href} className="text-sm font-medium line-clamp-1 inline-flex items-center gap-1 hover:text-primary">{it.title}<ExternalLink className="h-3 w-3" /></Link>
            {it.sub && <p className="text-[11px] text-muted-foreground mt-0.5">{it.sub}</p>}
          </div>
          {editHrefBuilder && (
            <Link href={editHrefBuilder(it.id)}><Button size="sm" variant="outline"><Edit2 className="h-3.5 w-3.5 mr-1" />编辑</Button></Link>
          )}
        </CardContent></Card>
      ))}
    </div>
  );
}

function PostsList({ items, onAction, pending }: { items: any[]; onAction: (id: number, action: "delete" | "hide" | "unhide") => void; pending: boolean }) {
  if (items.length === 0) return <Empty hint="你还没发布过圈子帖子" />;
  return (
    <div className="space-y-2">
      {items.map((p: any) => (
        <Card key={p.id}><CardContent className="p-3">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge className="badge-default text-[10px]">{p.channel}</Badge>
            {p.isHidden && !p.hiddenByAdmin && <Badge className="badge-warning text-[10px]">已隐藏</Badge>}
            {p.hiddenByAdmin && <Badge className="badge-danger text-[10px]">平台隐藏</Badge>}
            {p.isPinned && <Badge className="badge-info text-[10px]">置顶</Badge>}
            {p.isOfficial && <Badge className="badge-success text-[10px]">官方</Badge>}
            <span className="ml-auto text-[10px] text-muted-foreground">{new Date(p.createdAt).toLocaleString("zh-CN")}</span>
          </div>
          <Link href={`/circle/${p.id}`} className="text-sm font-medium line-clamp-1 inline-flex items-center gap-1 hover:text-primary">{p.title}<ExternalLink className="h-3 w-3" /></Link>
          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{p.content}</p>
          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
            <span>👍 {p.likeCount}</span><span>★ {p.favoriteCount}</span><span>💬 {p.commentCount}</span>
            <div className="ml-auto flex gap-1">
              {p.isHidden ? (
                p.hiddenByAdmin ? (
                  <span className="text-[10px] px-2 py-1 rounded border bg-muted text-muted-foreground" title="平台隐藏的帖子，作者无法自行恢复或删除">平台隐藏</span>
                ) : (
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(p.id, "unhide")}><Eye className="h-3.5 w-3.5 mr-1" />恢复</Button>
                )
              ) : (
                <Button size="sm" variant="outline" disabled={pending} onClick={() => onAction(p.id, "hide")}><EyeOff className="h-3.5 w-3.5 mr-1" />隐藏</Button>
              )}
              {!p.hiddenByAdmin && (
                <Button size="sm" variant="outline" disabled={pending} className="text-[#FF4D4F] border-[#FF4D4F]/40 hover:bg-[#FFF1F0]" onClick={() => { if (confirm("删除这条帖子？删除后无法恢复。")) onAction(p.id, "delete"); }}><Trash2 className="h-3.5 w-3.5 mr-1" />删除</Button>
              )}
            </div>
          </div>
        </CardContent></Card>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  const cls = status.includes("待") ? "badge-warning" : status.includes("拒") || status.includes("驳") ? "badge-danger" : status.includes("已") ? "badge-success" : "badge-default";
  return <Badge className={`${cls} text-[10px]`}>{status}</Badge>;
}

function Empty({ hint }: { hint: string }) {
  return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">{hint}</CardContent></Card>;
}
