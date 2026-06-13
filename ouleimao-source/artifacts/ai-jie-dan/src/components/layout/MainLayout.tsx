import { ReactNode, Suspense, useState, FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Search, Home, Grid3X3, Plus, User, Bell, MessageSquare, X, LogIn,
  IdCard, Image as ImageIcon, BookOpen, Sparkles, FileText, Headphones,
  ChevronDown, Package, Users, ChevronRight, HelpCircle, MapPin, Star,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth, useLoginGate } from "@/lib/auth";
import { APP_VERSION_LABEL } from "@/lib/version";
import { AddToHomeScreen } from "@/components/AddToHomeScreen";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ─── Logo (img → text fallback) ───────────────────────────────────────────────
function Logo() {
  const [imgError, setImgError] = useState(false);
  if (imgError) {
    return (
      <span className="font-extrabold text-base shrink-0" style={{ color: "#FF7A00" }}>
        欧雷猫
      </span>
    );
  }
  return (
    <img
      src="/brand/ouleimao-logo.png"
      alt="欧雷猫"
      className="w-8 h-8 rounded-xl shrink-0 object-cover"
      onError={() => setImgError(true)}
    />
  );
}

// ─── Unread hooks ─────────────────────────────────────────────────────────────
function useUnreadCount() {
  const { user } = useAuth();
  const { data } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread-count"],
    queryFn: async () => {
      const r = await fetch("/api/notifications/unread-count");
      if (!r.ok) return { count: 0 };
      return r.json();
    },
    enabled: !!user,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
  });
  return user ? (data?.count ?? 0) : 0;
}

function useNotificationPreview() {
  const { user } = useAuth();
  const { data } = useQuery<any[]>({
    queryKey: ["/api/notifications", "preview"],
    queryFn: async () => {
      const r = await fetch("/api/notifications?page=1&pageSize=5", { credentials: "include" });
      if (!r.ok) return [];
      const json = await r.json();
      return Array.isArray(json) ? json : (json.items ?? json.data ?? []);
    },
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  return user ? (data ?? []) : [];
}

function useMessageUnread() {
  const { user } = useAuth();
  const { data } = useQuery<{ count: number }>({
    queryKey: ["/api/conversations/unread-count"],
    queryFn: async () => {
      const r = await fetch("/api/conversations/unread-count");
      if (!r.ok) return { count: 0 };
      return r.json();
    },
    enabled: !!user,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    staleTime: 10_000,
  });
  return user ? (data?.count ?? 0) : 0;
}

function UnreadDot({ count, withNumber = false }: { count: number; withNumber?: boolean }) {
  if (count <= 0) return null;
  if (!withNumber) {
    return <span className="absolute -top-1 -right-1 w-2 h-2 bg-destructive rounded-full animate-pulse" aria-label={`${count} 条未读`} />;
  }
  const text = count > 99 ? "99+" : String(count);
  return (
    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 bg-destructive text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
      {text}
    </span>
  );
}

// ─── Publish modal ────────────────────────────────────────────────────────────
function PublishModal({ onClose }: { onClose: () => void }) {
  const [, navigate] = useLocation();
  const gate = useLoginGate();
  const go = (href: string) => { if (!gate(href)) { onClose(); return; } navigate(href); onClose(); };
  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full max-w-md rounded-t-2xl md:rounded-2xl p-5 shadow-2xl pb-safe-bottom" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="font-bold text-base">你想发什么？</div>
            <div className="text-xs text-muted-foreground mt-0.5">挑一个最匹配你的入口</div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-muted transition-colors"><X className="h-5 w-5" /></button>
        </div>
        <button onClick={() => go("/publish")}
          className="w-full text-left p-5 rounded-2xl transition-all hover:-translate-y-0.5 hover:shadow-md mb-2.5"
          style={{ background: "#1677FF", color: "#fff" }}>
          <div className="text-[10px] font-medium mb-1.5 opacity-90">买家</div>
          <div className="font-bold text-lg mb-1">发 AI 需求</div>
          <div className="text-xs opacity-90 leading-snug">找人帮你做 AI 创作 · 视频 / 资料 / 商家宣传 / 小工具 / 自动化…</div>
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => go("/works/post")}
            className="text-left p-4 rounded-2xl transition-all hover:-translate-y-0.5 hover:shadow-md"
            style={{ background: "#fff", border: "1px solid #f1ddc8" }}>
            <div className="text-[10px] font-medium mb-1.5 text-muted-foreground">创作者</div>
            <div className="font-semibold text-sm mb-0.5">发布作品</div>
            <div className="text-[11px] text-muted-foreground leading-snug">让买家看到你的水平</div>
          </button>
          <button onClick={() => go("/resources")}
            className="text-left p-4 rounded-2xl transition-all hover:-translate-y-0.5 hover:shadow-md"
            style={{ background: "#fff", border: "1px solid #f1ddc8" }}>
            <div className="text-[10px] font-medium mb-1.5 text-muted-foreground">创作者</div>
            <div className="font-semibold text-sm mb-0.5">AI 资源库</div>
            <div className="text-[11px] text-muted-foreground leading-snug">模板 / 脚本 / 工具</div>
          </button>
        </div>
        <div className="mt-4 pt-3 border-t text-[11px] text-muted-foreground text-center">
          所有发布都需登录 · 平台会做风险词检测
        </div>
      </div>
    </div>
  );
}

// ─── Search ───────────────────────────────────────────────────────────────────
function SearchForm({ className = "", placeholder = "搜需求、创作者、服务包…" }: {
  className?: string; placeholder?: string;
}) {
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    navigate(term ? `/tasks?q=${encodeURIComponent(term)}` : "/tasks");
  };
  return (
    <form onSubmit={onSubmit} role="search" className={className}>
      <div className="relative">
        <button type="submit" aria-label="搜索"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
          <Search className="h-4 w-4" />
        </button>
        <input
          type="search" name="q" value={q} onChange={e => setQ(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-muted border-none rounded-full pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
        />
      </div>
    </form>
  );
}

// ─── Nav config ───────────────────────────────────────────────────────────────
const NAV_CHANNELS = [
  { href: "/", label: "首页" },
  { href: "/tasks", label: "需求大厅" },
  { href: "/resources", label: "资源库" },
  { href: "/circle", label: "讨论圈" },
  { href: "/local-business", label: "本地商家" },
];

// 频道栏显示页面（4 个主频道）
function useShowChannelBar() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  return path === "/" || path === "/tasks" || path === "/resources" || path === "/circle" || path === "/local-business";
}

// 搜索框显示页面（只在首页和需求大厅）
function useShowSearch() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  return path === "/" || path === "/tasks";
}

// 更多分组入口（全部跳真实页面）
const MORE_GROUPS: { title: string; items: { href: string; label: string; icon: any }[] }[] = [
  {
    title: "发布与交易",
    items: [
      { href: "/publish", label: "发需求", icon: FileText },
      { href: "/tasks", label: "需求大厅", icon: Grid3X3 },
      { href: "/services", label: "服务包", icon: Package },
      { href: "/creators", label: "找创作者", icon: Users },
    ],
  },
  {
    title: "内容与资料",
    items: [
      { href: "/resources", label: "AI资源库", icon: BookOpen },
      { href: "/imagination", label: "想象成片", icon: Sparkles },
      { href: "/works/post", label: "作品橱窗", icon: ImageIcon },
    ],
  },
  {
    title: "运营与活动",
    items: [
      { href: "/creator-boost", label: "开服共创", icon: Star },
      { href: "/local-business", label: "本地商家", icon: MapPin },
      { href: "/circle", label: "讨论圈", icon: Users },
    ],
  },
  {
    title: "帮助与规则",
    items: [
      { href: "/support/contact", label: "客服", icon: Headphones },
      { href: "/rules", label: "平台规则", icon: FileText },
      { href: "/guide", label: "新手指南", icon: HelpCircle },
      { href: "/support", label: "常见问题", icon: HelpCircle },
    ],
  },
];

// ─── Mobile "更多" bottom sheet ───────────────────────────────────────────────
function MoreSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 z-[80] flex items-end" onClick={onClose}>
      <div className="bg-white w-full rounded-t-2xl pt-4 pb-safe-bottom shadow-2xl max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 mb-2 sticky top-0 bg-white pb-2">
          <span className="font-semibold text-base">更多入口</span>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-muted transition-colors"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-3 pb-4 space-y-4">
          {MORE_GROUPS.map(group => (
            <div key={group.title}>
              <div className="px-2 mb-1.5 text-[11px] font-medium text-muted-foreground">{group.title}</div>
              <div className="grid grid-cols-4 gap-1">
                {group.items.map(item => (
                  <Link key={item.href + item.label} href={item.href} onClick={onClose}>
                    <div className="flex flex-col items-center gap-1.5 py-3 rounded-xl hover:bg-muted/50 transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-[#F0F7FF] flex items-center justify-center">
                        <item.icon className="h-5 w-5 text-[#1677FF]" />
                      </div>
                      <span className="text-[11px] font-medium text-center leading-tight">{item.label}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Navbar ───────────────────────────────────────────────────────────────────
export function Navbar() {
  const [location] = useLocation();
  const [showPublish, setShowPublish] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const { user } = useAuth();
  const unreadCount = useUnreadCount();
  const notifPreview = useNotificationPreview();
  const showChannelBar = useShowChannelBar();
  const showSearch = useShowSearch();

  // 桌面"更多"下拉：所有 MORE_GROUPS 平铺
  const allMore = MORE_GROUPS.flatMap(g => g.items);
  const moreActive = allMore.some(m => location === m.href || (m.href !== "/" && location.startsWith(m.href)));

  return (
    <>
      {showPublish && <PublishModal onClose={() => setShowPublish(false)} />}
      {showMore && <MoreSheet onClose={() => setShowMore(false)} />}

      {/* === Header：桌面端 sticky / 移动端非 sticky === */}
      <header className="md:sticky md:top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* 主头部行（Logo + 通知/头像）—— 移动端不 sticky */}
        <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Logo />
            <span className="font-bold text-base hidden sm:inline" style={{ color: "#1F1F1F" }}>欧雷猫</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-0.5 shrink-0">
            {NAV_CHANNELS.map(n => {
              const active = location === n.href || (n.href !== "/" && location.startsWith(n.href));
              return (
                <Link key={n.href} href={n.href}
                  className={`px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${active ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"}`}>
                  {n.label}
                </Link>
              );
            })}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={`px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-0.5 outline-none focus:ring-2 focus:ring-primary/30 ${moreActive ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"}`}>
                  更多 <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {MORE_GROUPS.map((g, i) => (
                  <div key={g.title}>
                    {i > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel className="text-[11px] text-muted-foreground font-normal">{g.title}</DropdownMenuLabel>
                    {g.items.map(item => (
                      <DropdownMenuItem key={item.href + item.label} asChild>
                        <Link href={item.href} className="flex items-center gap-2.5 cursor-pointer">
                          <item.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="text-sm">{item.label}</span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </div>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {/* Desktop Search */}
          <SearchForm className="flex-1 max-w-xs hidden md:block" placeholder="搜 AI 工具、商家宣传、资料整理…" />

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button onClick={() => setShowPublish(true)}
              className="hidden md:flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-white shadow-sm transition-all hover:opacity-90"
              style={{ background: "#1677FF" }}>
              <Plus className="h-4 w-4" /> 发布
            </button>
            <div className="hidden md:flex items-center gap-3 ml-2">
              {user ? (
                <>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button aria-label="通知" className="text-muted-foreground hover:text-foreground relative p-1 rounded-md transition-colors outline-none focus:ring-2 focus:ring-primary/30">
                        <Bell className="h-5 w-5" />
                        <UnreadDot count={unreadCount} withNumber />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-80 p-0 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-background">
                        <DropdownMenuLabel className="p-0 font-semibold text-sm">通知</DropdownMenuLabel>
                        <Link href="/notifications" className="text-[11px] text-primary hover:underline">查看全部</Link>
                      </div>
                      {notifPreview.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-muted-foreground">暂无新消息</div>
                      ) : (
                        <div className="max-h-[320px] overflow-y-auto">
                          {notifPreview.slice(0, 5).map((n: any) => (
                            <DropdownMenuItem key={n.id} asChild>
                              <Link href="/notifications" className={`flex flex-col gap-0.5 px-4 py-3 cursor-pointer border-b last:border-b-0 ${n.isRead ? "" : "bg-blue-50/50"}`}>
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-xs font-medium leading-snug line-clamp-1 flex-1">{n.title}</span>
                                  {!n.isRead && <span className="w-1.5 h-1.5 bg-destructive rounded-full mt-1 shrink-0" />}
                                </div>
                                {n.content && <span className="text-[11px] text-muted-foreground line-clamp-1">{n.content}</span>}
                                {n.createdAt && (
                                  <span className="text-[10px] text-muted-foreground/70">
                                    {new Date(n.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                  </span>
                                )}
                              </Link>
                            </DropdownMenuItem>
                          ))}
                        </div>
                      )}
                      <div className="border-t px-4 py-2 text-center">
                        <Link href="/notifications" className="text-xs text-primary hover:underline">查看全部通知 →</Link>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Link href="/messages" aria-label="私信" className="text-muted-foreground hover:text-foreground relative">
                    <MessageSquare className="h-5 w-5" />
                  </Link>
                  <UserAvatar src={user.avatar} size={32} href="/my" />
                </>
              ) : (
                <Link href="/login" className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold border border-primary text-primary hover:bg-primary/5 transition-all">
                  <LogIn className="h-4 w-4" /> 登录 / 注册
                </Link>
              )}
            </div>
            {/* Mobile right */}
            <div className="flex md:hidden items-center gap-1">
              <Link href={user ? "/notifications" : "/login?next=/notifications"} aria-label="通知" className="p-1.5 text-muted-foreground relative">
                <Bell className="h-5 w-5" />
                <UnreadDot count={unreadCount} />
              </Link>
              {user ? (
                <UserAvatar src={user.avatar} size={28} href="/my" />
              ) : (
                <Link href="/login" className="text-xs px-3 py-1.5 rounded-full font-semibold border"
                  style={{ borderColor: "#FFD21E", color: "#1F1F1F" }}>登录</Link>
              )}
            </div>
          </div>
        </div>

        {/* Mobile: 搜索框（只在 / 和 /tasks） */}
        {showSearch && (
          <div className="md:hidden border-t px-3 py-2 bg-background/95">
            <SearchForm placeholder="搜需求、创作者、服务包…" />
          </div>
        )}
      </header>

      {/* === 移动端：sticky 频道栏（只在 4 个主频道） === */}
      {showChannelBar && (
        <div className="md:hidden sticky top-0 z-40 border-b bg-background overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-0 whitespace-nowrap px-1 py-1.5">
            {NAV_CHANNELS.map(n => {
              const path = location.split("?")[0];
              const active = path === n.href || (n.href !== "/" && path.startsWith(n.href));
              return (
                <Link key={n.href} href={n.href}
                  className={`px-4 py-1.5 text-sm font-medium rounded-full mx-0.5 transition-colors whitespace-nowrap ${active ? "bg-[#1677FF] text-white" : "text-muted-foreground hover:bg-muted"}`}>
                  {n.label}
                </Link>
              );
            })}
            <button
              onClick={() => setShowMore(true)}
              className="px-4 py-1.5 text-sm font-medium rounded-full mx-0.5 text-muted-foreground hover:bg-muted transition-colors whitespace-nowrap inline-flex items-center gap-0.5">
              更多 <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Bottom Nav ───────────────────────────────────────────────────────────────
export function BottomNav() {
  const [location] = useLocation();
  const [showPublish, setShowPublish] = useState(false);
  const { user } = useAuth();
  const messageUnread = useMessageUnread();
  if (location === "/login") return null;

  const myItem = user
    ? { href: "/my", label: "我的", active: location.startsWith("/my") }
    : { href: "/login?next=/my", label: "登录", active: false };

  return (
    <>
      {showPublish && <PublishModal onClose={() => setShowPublish(false)} />}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t bg-background z-50 pb-safe">
        <div className="flex items-center justify-around h-14">
          <Link href="/" className={`flex flex-col items-center justify-center w-full h-full gap-0.5 ${location === "/" ? "text-primary" : "text-muted-foreground"}`}>
            <Home className="h-5 w-5" />
            <span className="text-[10px]">首页</span>
          </Link>
          <Link href="/tasks" className={`flex flex-col items-center justify-center w-full h-full gap-0.5 ${location.startsWith("/tasks") ? "text-primary" : "text-muted-foreground"}`}>
            <Grid3X3 className="h-5 w-5" />
            <span className="text-[10px]">需求大厅</span>
          </Link>
          <button onClick={() => setShowPublish(true)} className="flex flex-col items-center justify-center w-full h-full relative -top-3">
            <div className="text-white p-3 rounded-full shadow-lg border-4 border-background" style={{ background: "#1677FF" }}>
              <Plus className="h-6 w-6" />
            </div>
            <span className="text-[10px] mt-1 font-medium text-foreground">发布</span>
          </button>
          <Link href={user ? "/messages" : "/login?next=/messages"}
            className={`flex flex-col items-center justify-center w-full h-full gap-0.5 ${location.startsWith("/messages") ? "text-primary" : "text-muted-foreground"}`}>
            <div className="relative">
              <MessageSquare className="h-5 w-5" />
              <UnreadDot count={messageUnread} withNumber />
            </div>
            <span className="text-[10px]">消息</span>
          </Link>
          <Link href={myItem.href} className={`flex flex-col items-center justify-center w-full h-full gap-0.5 ${myItem.active ? "text-primary" : "text-muted-foreground"}`}>
            {user ? <User className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
            <span className="text-[10px]">{myItem.label}</span>
          </Link>
        </div>
      </div>
    </>
  );
}

// ─── Footer（手机+桌面均显示，手机端 2 列轻量版） ────────────────────────────
export function Footer() {
  return (
    <footer className="border-t bg-white mt-auto pt-8 md:pt-10 pb-24 md:pb-10">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-6 mb-6 md:mb-8">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-2 md:mb-3">
              <Logo />
              <span className="font-bold text-sm" style={{ color: "#1F1F1F" }}>欧雷猫</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              有想法，找会 AI 的人帮你做。<br />
              会 AI，就来这里接单赚钱。
            </p>
          </div>
          <div>
            <h3 className="font-bold mb-2 md:mb-3 text-sm">快速入口</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li><Link href="/tasks" className="hover:text-primary">需求大厅</Link></li>
              <li><Link href="/services" className="hover:text-primary">热门服务包</Link></li>
              <li><Link href="/creators" className="hover:text-primary">找创作者</Link></li>
              <li><Link href="/works/post" className="hover:text-primary">发布作品</Link></li>
              <li><Link href="/circle" className="hover:text-primary">讨论圈</Link></li>
              <li><Link href="/publish" className="hover:text-primary">发 AI 需求</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-2 md:mb-3 text-sm">帮助</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li><Link href="/guide" className="hover:text-primary">新手指南</Link></li>
              <li><Link href="/rules" className="hover:text-primary">平台规则</Link></li>
              <li><Link href="/support" className="hover:text-primary">常见问题</Link></li>
              <li><Link href="/feedback" className="hover:text-primary">意见反馈</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-2 md:mb-3 text-sm">关于</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li><Link href="/beta" className="hover:text-primary">平台说明</Link></li>
              <li><Link href="/terms" className="hover:text-primary">用户协议</Link></li>
              <li><Link href="/privacy" className="hover:text-primary">隐私政策</Link></li>
              <li><Link href="/feedback" className="hover:text-primary">联系客服</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t pt-4 md:pt-6 flex flex-col md:flex-row items-center justify-between text-[11px] md:text-xs text-muted-foreground gap-2 md:gap-3">
          <p className="text-center md:text-left leading-relaxed">
            © 2026 欧雷猫 ·{" "}
            <Link href="/beta" className="hover:text-primary font-medium" style={{ color: "#B8860B" }}>{APP_VERSION_LABEL}</Link>
            {" · "}支付宝付款，平台保障
          </p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-primary">用户协议</Link>
            <Link href="/privacy" className="hover:text-primary">隐私政策</Link>
          </div>
        </div>
        <div className="border-t mt-3 pt-3 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-gray-400">
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gray-500 transition-colors"
          >
            陇ICP备2026004720号-1
          </a>
          <a
            href="https://beian.mps.gov.cn/#/query/webSearch?code=62010202004936"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-gray-500 transition-colors"
          >
            <img src="/beian/gongan.png" alt="公安备案图标" className="h-[14px] w-auto" />
            甘公网安备62010202004936号
          </a>
        </div>
      </div>
    </footer>
  );
}

// ─── Footer 白名单（精确匹配 or 前缀）─────────────────────────────────────────
const FOOTER_EXACT = new Set(["/", "/tasks", "/services", "/resources", "/works", "/circle", "/creators",
  "/guide", "/rules", "/support", "/beta", "/terms", "/privacy", "/feedback"]);
const FOOTER_PREFIX = ["/guide/", "/rules/", "/support/", "/beta/"];

function useShowFooter() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  if (FOOTER_EXACT.has(path)) return true;
  if (FOOTER_PREFIX.some(p => path.startsWith(p))) return true;
  return false;
}

// ─── MainLayout ───────────────────────────────────────────────────────────────
export function MainLayout({ children }: { children: ReactNode }) {
  const showFooter = useShowFooter();
  return (
    <div className="min-h-[100dvh] flex flex-col bg-transparent text-foreground">
      <Navbar />
      <main className="flex-1 flex flex-col pb-24 md:pb-0">
        <Suspense fallback={
          <div className="flex items-center justify-center py-24">
            <div className="w-7 h-7 rounded-full border-2 border-[#1677FF]/20 border-t-[#1677FF] animate-spin" />
          </div>
        }>
          {children}
        </Suspense>
      </main>
      {showFooter && <Footer />}
      <BottomNav />
      <AddToHomeScreen />
    </div>
  );
}
