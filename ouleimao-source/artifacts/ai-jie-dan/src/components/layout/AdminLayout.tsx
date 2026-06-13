import { ReactNode, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { APP_VERSION_SHORT } from "@/lib/version";
import { ShieldAlert as ShieldAlertIcon } from "lucide-react";
import {
  LayoutDashboard, Users, FileText, ShoppingCart,
  DollarSign, Shield, AlertTriangle, BarChart3,
  FileCheck, ShieldAlert, Settings, Image as ImageIcon,
  History, UserCog, LogOut, Inbox, UserPlus, MessageCircle, Filter, Package, BookOpen,
  Database, BookOpenCheck, Crown, MessageSquare, Server, Wallet, Megaphone, Layers, Link2,
  Landmark, CreditCard, Menu, X, Home, MoreHorizontal, Flag,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const NAV_GROUPS = [
  {
    label: "运营核心",
    items: [
      { name: "创始人总览", path: "/admin", icon: LayoutDashboard },
      { name: "运营收件箱", path: "/admin/inbox", icon: Inbox },
      { name: "访客统计", path: "/admin/analytics", icon: BarChart3 },
      { name: "公告管理", path: "/admin/announcements", icon: Megaphone },
      { name: "经营凭证", path: "/admin/business-cert", icon: FileCheck },
    ],
  },
  {
    label: "用户与供给",
    items: [
      { name: "用户管理", path: "/admin/users", icon: Users },
      { name: "接单名片", path: "/admin/providers", icon: UserPlus },
      { name: "服务包", path: "/admin/services", icon: Package },
    ],
  },
  {
    label: "内容管理",
    items: [
      { name: "全部内容", path: "/admin/content", icon: Layers },
      { name: "AI 需求", path: "/admin/tasks", icon: FileText },
      { name: "资源库管理", path: "/admin/resources", icon: BookOpen },
      { name: "AI 圈子", path: "/admin/posts", icon: MessageCircle },
      { name: "评论管理", path: "/admin/comments", icon: MessageSquare },
      { name: "内容审核入口", path: "/admin/content-reviews", icon: FileCheck },
      { name: "媒体管理", path: "/admin/media", icon: ImageIcon },
      { name: "媒体关联审核", path: "/admin/media-reviews", icon: Link2 },
    ],
  },
  {
    label: "风控与客服",
    items: [
      { name: "客服工单", path: "/admin/support-tickets", icon: MessageCircle },
      { name: "开服共创投稿", path: "/admin/creator-boost", icon: Inbox },
      { name: "举报管理", path: "/admin/reports", icon: ShieldAlert },
      { name: "用户反馈", path: "/admin/feedbacks", icon: MessageSquare },
      { name: "风控日志", path: "/admin/risk-logs", icon: AlertTriangle },
      { name: "违禁词", path: "/admin/profanity", icon: Filter },
    ],
  },
  {
    label: "财务",
    items: [
      { name: "资金台账", path: "/admin/finance", icon: DollarSign },
      { name: "支付订单", path: "/admin/payment-orders", icon: Wallet },
      { name: "支付通道配置", path: "/admin/payment-settings", icon: Shield },
      { name: "保证金", path: "/admin/deposits", icon: Shield },
      { name: "提现审核", path: "/admin/withdrawals", icon: DollarSign },
      { name: "仲裁中心", path: "/admin/arbitrations", icon: AlertTriangle },
    ],
  },
  {
    label: "结算管理",
    items: [
      { name: "结算记录", path: "/admin/settlements", icon: Landmark },
      { name: "收款账户", path: "/admin/payout-accounts", icon: CreditCard },
    ],
  },
  {
    label: "系统管理",
    items: [
      { name: "数据治理", path: "/admin/data-governance", icon: Database },
      { name: "操作日志", path: "/admin/audit-logs", icon: History },
      { name: "系统状态", path: "/admin/system", icon: Server },
      { name: "后台说明", path: "/admin/guide", icon: BookOpenCheck },
      { name: "管理员账号", path: "/admin/admins", icon: UserCog },
      { name: "平台设置", path: "/admin/settings", icon: Settings },
    ],
  },
];

// 手机端底部快捷导航
const BOTTOM_NAV = [
  { name: "首页", path: "/admin", icon: Home },
  { name: "支付", path: "/admin/payment-orders", icon: Wallet },
  { name: "结算", path: "/admin/settlements", icon: Landmark },
  { name: "举报", path: "/admin/reports", icon: Flag },
];

function NavItems({ location, onClose }: { location: string; onClose?: () => void }) {
  return (
    <>
      {NAV_GROUPS.map(group => (
        <div key={group.label} className="mb-4">
          <div className="text-xs font-medium text-muted-foreground px-2 mb-1">{group.label}</div>
          <nav className="space-y-0.5">
            {group.items.map((item) => {
              const isActive = location === item.path || (item.path !== "/admin" && location.startsWith(item.path));
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  href={`~${item.path}`}
                  onClick={onClose}
                  className={`flex items-center gap-2.5 px-2 py-2 md:py-1.5 rounded-md text-sm transition-colors ${
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      ))}
    </>
  );
}

export function AdminSidebar() {
  const [location] = useLocation();
  return (
    <aside className="w-56 bg-sidebar text-sidebar-foreground border-r flex flex-col h-screen sticky top-0 overflow-y-auto">
      <div className="h-14 flex items-center px-4 border-b font-bold text-sm shrink-0">
        欧雷猫管理控制台
      </div>
      <div className="p-3 flex-1 overflow-y-auto">
        <NavItems location={location} />
      </div>
      <div className="p-3 border-t shrink-0">
        <Link href="~/" className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-sidebar-foreground hover:bg-sidebar-accent transition-colors">
          <LogOut className="h-4 w-4" />
          返回前台
        </Link>
      </div>
    </aside>
  );
}

function MobileHeader({ user, onLogout, pageName }: { user: any; onLogout: () => void; pageName: string }) {
  const [location] = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <header className="h-14 border-b bg-card flex items-center justify-between px-4 sticky top-0 z-20 shrink-0 safe-area-top">
      <div className="flex items-center gap-3">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10 -ml-1" aria-label="菜单">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0 bg-sidebar text-sidebar-foreground overflow-y-auto">
            <div className="h-14 flex items-center px-4 border-b font-bold text-sm shrink-0">
              <span className="flex-1">欧雷猫管理控制台</span>
              <button onClick={() => setSheetOpen(false)} className="p-1 rounded hover:bg-sidebar-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 flex-1">
              <NavItems location={location} onClose={() => setSheetOpen(false)} />
            </div>
            <div className="p-3 border-t">
              <Link href="~/" onClick={() => setSheetOpen(false)}
                className="flex items-center gap-2.5 px-2 py-2 rounded-md text-sm text-sidebar-foreground hover:bg-sidebar-accent transition-colors">
                <LogOut className="h-4 w-4" />
                返回前台
              </Link>
            </div>
          </SheetContent>
        </Sheet>
        <span className="font-semibold text-sm truncate max-w-[160px]">{pageName}</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded font-normal shrink-0" style={{ background: "#FFD21E", color: "#1F1F1F" }}>{APP_VERSION_SHORT}</span>
      </div>
      <button
        onClick={onLogout}
        className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 min-h-[44px] flex items-center"
      >
        退出
      </button>
    </header>
  );
}

function MobileBottomNav() {
  const [location] = useLocation();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 bg-card border-t flex items-center h-16 safe-area-bottom md:hidden">
      {BOTTOM_NAV.map(item => {
        const isActive = location === item.path || (item.path !== "/admin" && location.startsWith(item.path));
        const Icon = item.icon;
        return (
          <Link key={item.path} href={`~${item.path}`}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] transition-colors ${isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
            <Icon className="h-5 w-5" />
            <span className="text-[10px]">{item.name}</span>
          </Link>
        );
      })}
      <Link href="~/" className="flex-1 flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] text-muted-foreground hover:text-foreground">
        <MoreHorizontal className="h-5 w-5" />
        <span className="text-[10px]">更多</span>
      </Link>
    </nav>
  );
}

// 从当前路径推断页面名
function getPageName(path: string): string {
  const flat = NAV_GROUPS.flatMap(g => g.items);
  const found = flat.find(it => it.path === path || (it.path !== "/admin" && path.startsWith(it.path)));
  return found?.name ?? "管理后台";
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/admin");
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-muted-foreground gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#1677FF]/30 border-t-[#1677FF] animate-spin" />
        <div className="text-sm">正在检查管理员登录状态…</div>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background px-6 text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-[#F0F7FF] flex items-center justify-center">
          <ShieldAlertIcon className="h-8 w-8 text-[#1677FF]" />
        </div>
        <h1 className="text-lg font-bold">请先登录管理员账号</h1>
        <p className="text-muted-foreground text-sm">管理后台仅限管理员访问，正在跳转登录…</p>
        <Link href="/login?next=/admin" className="px-4 py-2.5 rounded-lg text-sm text-white min-h-[44px] flex items-center" style={{ background: "#1677FF" }}>
          立即登录
        </Link>
      </div>
    );
  }
  if (!user.isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4">
          <ShieldAlertIcon className="h-8 w-8 text-[#FF4D4F]" />
        </div>
        <h1 className="text-xl font-bold mb-2">无访问权限</h1>
        <p className="text-muted-foreground text-sm mb-6">你不是管理员账号，无法访问后台管理界面。</p>
        <div className="flex gap-3">
          <Link href="~/" className="px-4 py-2.5 rounded-lg border text-sm min-h-[44px] flex items-center">返回首页</Link>
          <button onClick={async () => { await logout(); navigate("/login?next=/admin"); }}
            className="px-4 py-2.5 rounded-lg text-sm text-white min-h-[44px]" style={{ background: "#1677FF" }}>
            切换管理员账号
          </button>
        </div>
      </div>
    );
  }

  const pageName = getPageName(location);

  return (
    <div className="min-h-screen bg-background">
      {/* 桌面版布局 */}
      <div className="hidden md:flex min-h-screen">
        <AdminSidebar />
        <main className="flex-1 overflow-x-hidden flex flex-col min-w-0">
          <header className="h-14 border-b bg-card flex items-center justify-between px-6 sticky top-0 z-10 shrink-0">
            <h1 className="font-semibold text-sm flex items-center gap-2">
              管理控制台
              <span className="text-[10px] px-1.5 py-0.5 rounded font-normal" style={{ background: "#FFD21E", color: "#1F1F1F" }}>{APP_VERSION_SHORT}</span>
            </h1>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-muted-foreground flex items-center gap-1.5">
                当前身份：
                {user.role === "super_admin" ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ background: "#FF7A00" }}>
                    <Crown className="h-3 w-3" />超级管理员
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ background: "#1677FF" }}>
                    <Shield className="h-3 w-3" />管理员
                  </span>
                )}
                <strong className="text-foreground ml-1">{user.nickname}</strong>
                <span className="text-[11px] text-muted-foreground">（{user.role}）</span>
              </span>
              <button onClick={async () => { await logout(); navigate("/login"); }} className="text-xs text-muted-foreground hover:text-foreground">退出</button>
            </div>
          </header>
          <div className="flex-1 p-6 overflow-x-hidden">
            <Suspense fallback={
              <div className="flex items-center justify-center py-20">
                <div className="w-7 h-7 rounded-full border-2 border-[#1677FF]/20 border-t-[#1677FF] animate-spin" />
              </div>
            }>
              {children}
            </Suspense>
          </div>
        </main>
      </div>

      {/* 手机端布局 */}
      <div className="flex flex-col min-h-screen md:hidden">
        <MobileHeader
          user={user}
          onLogout={async () => { await logout(); navigate("/login"); }}
          pageName={pageName}
        />
        <main className="flex-1 overflow-x-hidden px-4 py-4 pb-20 max-w-full">
          <Suspense fallback={
            <div className="flex items-center justify-center py-20">
              <div className="w-7 h-7 rounded-full border-2 border-[#1677FF]/20 border-t-[#1677FF] animate-spin" />
            </div>
          }>
            {children}
          </Suspense>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
