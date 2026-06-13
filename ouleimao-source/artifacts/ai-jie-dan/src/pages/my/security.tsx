import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";

export default function MySecurity() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => { if (!loading && !user) navigate("/login?next=/my/security"); }, [user, loading, navigate]);

  const change = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/auth/change-password", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword: oldPwd, newPassword: newPwd }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? "修改失败");
      return data;
    },
    onSuccess: () => {
      toast({ title: "密码已更新", description: "请使用新密码登录" });
      setOldPwd(""); setNewPwd(""); setConfirmPwd("");
    },
    onError: (e: any) => toast({ title: "修改失败", description: e.message, variant: "destructive" }),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd.length < 6) { toast({ title: "新密码至少 6 位", variant: "destructive" }); return; }
    if (newPwd !== confirmPwd) { toast({ title: "两次输入的新密码不一致", variant: "destructive" }); return; }
    if (oldPwd === newPwd) { toast({ title: "新密码不能与原密码相同", variant: "destructive" }); return; }
    change.mutate();
  }

  if (loading) return null;

  return (
    <>
      <MobileHeader title="账号安全" back="/my/settings" />
      <div className="container mx-auto px-4 py-5 max-w-xl pb-24">
        <div className="hidden md:flex items-center gap-3 mb-5">
          <Link href="/my/settings" className="text-muted-foreground hover:text-foreground"><ChevronLeft className="h-5 w-5" /></Link>
          <h1 className="text-lg font-bold">账号安全</h1>
        </div>

        <Card className="mb-4">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="h-5 w-5 text-primary" />
              <h3 className="text-sm font-semibold">修改登录密码</h3>
            </div>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label htmlFor="old">原密码</Label>
                <div className="relative mt-1.5">
                  <Input id="old" type={showOld ? "text" : "password"} value={oldPwd} onChange={e => setOldPwd(e.target.value)} placeholder="请输入当前密码" required autoComplete="current-password" />
                  <button type="button" onClick={() => setShowOld(s => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground p-1">{showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
              </div>
              <div>
                <Label htmlFor="new">新密码</Label>
                <div className="relative mt-1.5">
                  <Input id="new" type={showNew ? "text" : "password"} value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="至少 6 位" required minLength={6} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowNew(s => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground p-1">{showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
              </div>
              <div>
                <Label htmlFor="confirm">确认新密码</Label>
                <Input id="confirm" type={showNew ? "text" : "password"} value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} placeholder="再次输入新密码" required minLength={6} autoComplete="new-password" className="mt-1.5" />
              </div>
              <Button type="submit" className="w-full mt-4 bg-[#1677FF] text-white hover:bg-[#1677FF]/90" disabled={change.isPending}>
                {change.isPending ? "提交中…" : "确认修改"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-success mt-0.5" />
              <div className="text-xs text-muted-foreground space-y-1">
                <p>• 密码使用 bcrypt 单向加密，平台无法明文还原。</p>
                <p>• 修改密码不会影响当前已登录的设备会话。</p>
                <p>• 建议使用 8 位以上、含大小写字母与数字的复杂组合。</p>
                <p>• 忘记密码可通过注册邮箱验证码找回，也可联系客服协助处理。</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
