import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2, ArrowLeft, Mail, KeyRound, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Step = "email" | "code" | "done";

export default function ForgotPassword() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendLoading, setSendLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [topErr, setTopErr] = useState<string | null>(null);

  const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

  const startCountdown = () => {
    setCountdown(60);
    const t = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(t); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const sendCode = async () => {
    const emailStr = email.trim();
    if (!isEmail(emailStr)) {
      setTopErr("请输入有效的邮箱地址");
      return;
    }
    setSendLoading(true);
    setTopErr(null);
    try {
      const r = await fetch("/api/auth/send-email-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailStr, type: "reset" }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) {
        setTopErr(data?.error || "发送失败，请稍后重试");
        return;
      }
      toast({ title: "验证码已发送，请查收邮件" });
      startCountdown();
      setStep("code");
    } finally {
      setSendLoading(false);
    }
  };

  const resendCode = async () => {
    if (countdown > 0) return;
    setSendLoading(true);
    setTopErr(null);
    try {
      const r = await fetch("/api/auth/send-email-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), type: "reset" }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) {
        setTopErr(data?.error || "重新发送失败");
        return;
      }
      toast({ title: "验证码已重新发送" });
      startCountdown();
    } finally {
      setSendLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopErr(null);
    if (!code.trim()) { setTopErr("请输入验证码"); return; }
    if (!newPassword) { setTopErr("请输入新密码"); return; }
    if (newPassword.length < 6) { setTopErr("新密码至少 6 位"); return; }
    if (newPassword !== confirmPassword) { setTopErr("两次密码输入不一致"); return; }

    setLoading(true);
    try {
      const r = await fetch("/api/auth/reset-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), newPassword }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) {
        setTopErr(data?.error || "重置失败，请稍后重试");
        return;
      }
      setStep("done");
    } finally {
      setLoading(false);
    }
  };

  const inputCls = (hasErr?: boolean) =>
    `w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 transition-colors ${
      hasErr
        ? "border-red-400 focus:ring-red-200 focus:border-red-500"
        : "border-input focus:ring-primary/30 focus:border-primary"
    }`;

  return (
    <div className="min-h-[calc(100dvh-56px)] flex items-center justify-center px-4 py-10 bg-gradient-to-b from-orange-50/60 to-background">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-7 border">
        <div className="flex flex-col items-center mb-6">
          <img
            src="/brand/ouleimao-logo.png"
            alt="欧雷猫"
            className="w-14 h-14 rounded-2xl mb-3 object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
          <h1 className="text-xl font-bold" style={{ color: "#1F1F1F" }}>找回密码</h1>
          <p className="text-xs text-muted-foreground mt-1">通过注册邮箱重置密码</p>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {(["email", "code", "done"] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              {i > 0 && <div className={`h-px w-6 ${step === "email" && i > 0 ? "bg-muted" : "bg-primary/40"}`} />}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                step === s ? "bg-primary text-white shadow" :
                (["email","code","done"].indexOf(step) > i) ? "bg-primary/20 text-primary" :
                "bg-muted text-muted-foreground"
              }`}>
                {i + 1}
              </div>
            </div>
          ))}
        </div>

        {/* Step 1: Enter email */}
        {step === "email" && (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">注册邮箱</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setTopErr(null); }}
                  className={`${inputCls()} pl-9`}
                  placeholder="输入注册时使用的邮箱"
                  onKeyDown={e => e.key === "Enter" && sendCode()}
                />
              </div>
            </div>
            {topErr && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-2.5 py-2">{topErr}</div>
            )}
            <button
              type="button"
              onClick={sendCode}
              disabled={sendLoading}
              className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: "#1677FF" }}>
              {sendLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {sendLoading ? "发送中..." : "发送验证码"}
            </button>
          </div>
        )}

        {/* Step 2: Enter code + new password */}
        {step === "code" && (
          <form onSubmit={resetPassword} className="space-y-3" noValidate>
            <div className="text-xs text-muted-foreground bg-blue-50 border border-blue-100 rounded px-2.5 py-2">
              验证码已发送至 <span className="font-medium text-blue-700">{email}</span>，10 分钟内有效
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">验证码</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={e => { setCode(e.target.value.replace(/\D/g, "")); setTopErr(null); }}
                  className={`${inputCls()} flex-1 tracking-[0.3em] text-center font-mono`}
                  placeholder="6 位验证码"
                />
                <button
                  type="button"
                  onClick={resendCode}
                  disabled={countdown > 0 || sendLoading}
                  className="shrink-0 px-3 py-2 text-xs rounded-lg border border-input text-muted-foreground hover:text-primary hover:border-primary disabled:opacity-50 transition-colors whitespace-nowrap">
                  {countdown > 0 ? `${countdown}s` : "重新发送"}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">新密码</label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={e => { setNewPassword(e.target.value); setTopErr(null); }}
                  className={`${inputCls()} pl-9`}
                  placeholder="至少 6 位"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">确认新密码</label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setTopErr(null); }}
                className={inputCls(confirmPassword !== "" && confirmPassword !== newPassword)}
                placeholder="再次输入新密码"
              />
            </div>
            {topErr && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-2.5 py-2">{topErr}</div>
            )}
            <button type="submit" disabled={loading}
              className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: "#FF7A00" }}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "重置中..." : "重置密码"}
            </button>
          </form>
        )}

        {/* Step 3: Done */}
        {step === "done" && (
          <div className="text-center space-y-4">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
            <div>
              <p className="font-semibold text-sm">密码重置成功！</p>
              <p className="text-xs text-muted-foreground mt-1">请用新密码登录</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:opacity-90"
              style={{ background: "#1677FF" }}>
              去登录
            </button>
          </div>
        )}

        <div className="mt-5 text-center">
          <Link href="/login" className="text-xs text-muted-foreground hover:text-primary flex items-center justify-center gap-1">
            <ArrowLeft className="h-3 w-3" />返回登录
          </Link>
        </div>
      </div>
    </div>
  );
}
