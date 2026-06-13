import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { APP_VERSION_LABEL } from "@/lib/version";
import {
  ChevronLeft, ChevronRight, User, Bell, Shield, Lock,
  FileText, HelpCircle, MessageSquare, LogOut, AlertCircle,
} from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

const NOTIF_KEYS = [
  { k: "notif_msg", label: "私信通知", desc: "收到新私信时提醒" },
  { k: "notif_proposal", label: "方案通知", desc: "收到新方案或方案被选中" },
  { k: "notif_system", label: "系统通知", desc: "平台公告、活动等" },
  { k: "notif_risk", label: "风控提醒", desc: "私信被拦截时通知" },
];

const EMAIL_NOTIF_KEYS = [
  { k: "email_order", label: "交易关键邮件", desc: "付款成功、服务开始、交付通知、退款变更" },
  { k: "email_proposal", label: "方案邮件", desc: "收到新方案或你的方案被买家选中" },
  { k: "email_cancel", label: "取消协商邮件", desc: "对方申请或确认取消订单意向时" },
];

const PRIVACY_KEYS = [
  { k: "privacy_show_works", label: "展示作品橱窗", desc: "公开显示我的作品集" },
  { k: "privacy_show_card", label: "展示创作者主页", desc: "允许被买家搜索到" },
  { k: "privacy_allow_msg", label: "允许陌生人私信我", desc: "关闭后仅互相匹配才可私信" },
];

function loadLocalToggles(keys: { k: string }[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const { k } of keys) {
    const v = localStorage.getItem(`setting_${k}`);
    out[k] = v === null ? true : v === "true";
  }
  return out;
}

function saveLocalToggle(k: string, v: boolean) {
  localStorage.setItem(`setting_${k}`, String(v));
}

function SectionLink({ icon: Icon, label, sub, href, color }: {
  icon: any; label: string; sub?: string; href: string; color?: string;
}) {
  return (
    <Link href={href}>
      <div className="flex items-center gap-3 py-3.5 px-0 border-b last:border-b-0 hover:bg-muted/30 -mx-4 px-4 transition-colors cursor-pointer">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${color ?? "bg-primary/10"}`}>
          <Icon className={`h-5 w-5 ${color ? "text-white" : "text-primary"}`} />
        </div>
        <div className="flex-1">
          <div className="text-sm font-medium">{label}</div>
          {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

function ToggleRow({ label, desc, checked, onChange }: {
  label: string; desc: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b last:border-b-0">
      <div className="flex-1 pr-4">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export default function Settings() {
  const { user, loading, logout } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/settings");
  }, [user, loading, navigate]);

  const { data: profile } = useQuery({
    queryKey: ["/api/users/me"],
    queryFn: async () => {
      const r = await fetch("/api/users/me", { credentials: "include" });
      return r.ok ? r.json() : null;
    },
    enabled: !!user,
  });

  const [notifToggles, setNotifToggles] = useState<Record<string, boolean>>(() =>
    loadLocalToggles(NOTIF_KEYS)
  );
  const [privacyToggles, setPrivacyToggles] = useState<Record<string, boolean>>(() =>
    loadLocalToggles(PRIVACY_KEYS)
  );
  const [emailToggles, setEmailToggles] = useState<Record<string, boolean>>(() =>
    loadLocalToggles(EMAIL_NOTIF_KEYS)
  );

  const handleNotif = (k: string, v: boolean) => {
    setNotifToggles(prev => ({ ...prev, [k]: v }));
    saveLocalToggle(k, v);
    toast({ title: v ? "已开启" : "已关闭", description: NOTIF_KEYS.find(n => n.k === k)?.label });
  };

  const handlePrivacy = (k: string, v: boolean) => {
    setPrivacyToggles(prev => ({ ...prev, [k]: v }));
    saveLocalToggle(k, v);
    toast({ title: v ? "已开启" : "已关闭", description: PRIVACY_KEYS.find(n => n.k === k)?.label });
  };

  const handleEmail = (k: string, v: boolean) => {
    setEmailToggles(prev => ({ ...prev, [k]: v }));
    saveLocalToggle(k, v);
    toast({ title: v ? "已开启" : "已关闭", description: EMAIL_NOTIF_KEYS.find(n => n.k === k)?.label });
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch {
      toast({ title: "退出失败，请重试", variant: "destructive" });
    }
  };

  if (loading) return null;

  return (
    <>
    <MobileHeader title="账号设置" back="/my" />
    <div className="container mx-auto px-4 py-5 max-w-xl pb-24">
      <div className="hidden md:flex items-center gap-3 mb-5">
        <Link href="/my" className="text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold">账号设置</h1>
      </div>

      {/* 账号资料 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wide">账号资料</h3>
          <SectionLink icon={User} label="编辑资料" sub="修改头像、昵称、简介、技能标签" href="/my/edit" color="bg-primary" />
        </CardContent>
      </Card>

      {/* 通知设置 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">通知设置</h3>
            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">本地保存 · 正式版将同步</span>
          </div>
          {NOTIF_KEYS.map(({ k, label, desc }) => (
            <ToggleRow key={k} label={label} desc={desc}
              checked={notifToggles[k] ?? true}
              onChange={v => handleNotif(k, v)} />
          ))}
        </CardContent>
      </Card>

      {/* 邮件通知 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">邮件通知</h3>
            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">需绑定邮箱</span>
          </div>
          {!profile?.email && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded px-3 py-2 mb-2">
              未绑定邮箱，交易邮件无法发送。请在「账号资料」中完善邮箱。
            </p>
          )}
          {EMAIL_NOTIF_KEYS.map(({ k, label, desc }) => (
            <ToggleRow key={k} label={label} desc={desc}
              checked={emailToggles[k] ?? true}
              onChange={v => handleEmail(k, v)} />
          ))}
          <p className="text-[10px] text-muted-foreground mt-2 pb-1">交易类通知默认开启，开关偏好后续将同步至服务器</p>
        </CardContent>
      </Card>

      {/* 隐私设置 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">隐私设置</h3>
            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">本地保存 · 正式版将同步</span>
          </div>
          {PRIVACY_KEYS.map(({ k, label, desc }) => (
            <ToggleRow key={k} label={label} desc={desc}
              checked={privacyToggles[k] ?? true}
              onChange={v => handlePrivacy(k, v)} />
          ))}
        </CardContent>
      </Card>

      {/* 账号安全 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">账号安全</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between items-center py-1.5 border-b">
              <span className="text-muted-foreground">当前账号</span>
              <span className="font-medium">{profile?.account ?? user?.nickname}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b">
              <span className="text-muted-foreground">注册时间</span>
              <span>{profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("zh-CN") : "-"}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b">
              <span className="text-muted-foreground">登录方式</span>
              <span>账号密码</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b">
              <span className="text-muted-foreground">手机验证</span>
              <Badge className="badge-warning text-xs">暂未开启</Badge>
            </div>
            <Link href="/my/security">
              <div className="flex justify-between items-center py-1.5 hover:bg-muted/30 -mx-2 px-2 rounded cursor-pointer">
                <span className="text-muted-foreground">修改密码</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* 帮助 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wide">帮助与规则</h3>
          <SectionLink icon={FileText} label="平台规则" sub="/rules" href="/rules" color="bg-gray-400" />
          <SectionLink icon={HelpCircle} label="帮助中心" sub="/support" href="/support" color="bg-blue-500" />
          <SectionLink icon={MessageSquare} label="意见反馈" sub="遇到问题 / 功能建议" href="/feedback" color="bg-indigo-500" />
        </CardContent>
      </Card>

      {/* 退出登录 */}
      <Card className="mb-4">
        <CardContent className="p-4">
          {!showLogoutConfirm ? (
            <button
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-destructive/50 text-destructive text-sm font-medium hover:bg-destructive/5 transition-all"
              onClick={() => setShowLogoutConfirm(true)}>
              <LogOut className="h-4 w-4" />退出登录
            </button>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 rounded-lg bg-orange-50 border border-orange-100">
                <AlertCircle className="h-4 w-4 text-[#FF7A00] shrink-0 mt-0.5" />
                <div className="text-sm text-[#7A4000]">确定要退出登录吗？退出后需要重新输入账号密码。</div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowLogoutConfirm(false)}>取消</Button>
                <Button className="flex-1 bg-destructive hover:bg-destructive/90 text-white border-none" onClick={handleLogout}>
                  确认退出
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-center text-xs text-muted-foreground pb-2">
        欧雷猫 {APP_VERSION_LABEL} · 不涉及真实付款
      </div>
    </div>
    </>
  );
}
