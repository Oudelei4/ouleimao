import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Zap, Loader2, Mail } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";

type FieldErrors = { account?: string; password?: string; nickname?: string; code?: string };
type RegisterStep = "form" | "verify";

const isEmailStr = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

function mapServerError(status: number, raw?: string): string {
  const msg = (raw || "").trim();
  if (!msg) {
    if (status === 401) return "账号或密码错误";
    if (status === 409) return "账号已存在，请换一个账号或直接登录";
    if (status === 400) return "请填写完整信息";
    if (status >= 500) return "服务暂时异常，请稍后重试";
    return "操作失败，请稍后重试";
  }
  if (/已被注册|已存在|exists|duplicate/i.test(msg)) return "账号已存在，请换一个账号或直接登录";
  if (/密码至少|密码.*短|password/i.test(msg)) return "密码至少 6 位";
  if (/账号或密码|invalid credentials|unauthorized/i.test(msg)) return "账号或密码错误";
  if (/请填写|缺失|必填|required|missing/i.test(msg)) return "请填写完整信息";
  if (/账号长度/.test(msg)) return "账号长度需 2-32 位";
  if (/封禁/.test(msg)) return msg;
  return msg;
}

export default function Login() {
  const [, navigate] = useLocation();
  const { refresh } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [regStep, setRegStep] = useState<RegisterStep>("form");

  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [emailCode, setEmailCode] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [topErr, setTopErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendLoading, setSendLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  let next = "/";
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("next");
    if (raw && raw.startsWith("/") && !raw.startsWith("//")) next = raw;
  } catch { next = "/"; }

  const accountIsEmail = isEmailStr(account);

  const resetForm = () => {
    setAccount(""); setPassword(""); setNickname(""); setEmailCode("");
    setErrors({}); setTopErr(null); setRegStep("form"); setCountdown(0);
  };

  const startCountdown = () => {
    setCountdown(60);
    const t = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(t); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const validateRegisterForm = (): FieldErrors => {
    const e: FieldErrors = {};
    const a = account.trim();
    if (!a) e.account = "请输入账号";
    else if (a.length < 2) e.account = "账号至少 2 位";
    else if (a.length > 32) e.account = "账号最多 32 位";
    if (!password) e.password = "请输入密码";
    else if (password.length < 6) e.password = "密码至少 6 位";
    else if (password.length > 64) e.password = "密码最多 64 位";
    const n = nickname.trim();
    if (!n) e.nickname = "请输入昵称";
    else if (n.length < 2) e.nickname = "昵称至少 2 位";
    else if (n.length > 20) e.nickname = "昵称最多 20 位";
    return e;
  };

  // Step 1 for email register: validate form then send code
  const handleSendCode = async () => {
    setTopErr(null);
    const fieldErrs = validateRegisterForm();
    if (Object.keys(fieldErrs).length > 0) {
      setErrors(fieldErrs);
      const first = fieldErrs.account || fieldErrs.password || fieldErrs.nickname;
      if (first) toast({ title: first, variant: "destructive" });
      return;
    }
    setErrors({});
    setSendLoading(true);
    try {
      const r = await fetch("/api/auth/send-email-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: account.trim().toLowerCase(), type: "register" }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) {
        setTopErr(data?.error || "发送验证码失败，请稍后重试");
        return;
      }
      toast({ title: "验证码已发送，请查收邮件" });
      startCountdown();
      setRegStep("verify");
    } finally {
      setSendLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (countdown > 0) return;
    setSendLoading(true);
    setTopErr(null);
    try {
      const r = await fetch("/api/auth/send-email-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: account.trim().toLowerCase(), type: "register" }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) { setTopErr(data?.error || "重新发送失败"); return; }
      toast({ title: "验证码已重新发送" });
      startCountdown();
    } finally {
      setSendLoading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopErr(null);

    if (mode === "login") {
      const fe: FieldErrors = {};
      const a = account.trim();
      if (!a) fe.account = "请输入账号";
      else if (a.length < 2) fe.account = "账号至少 2 位";
      if (!password) fe.password = "请输入密码";
      else if (password.length < 6) fe.password = "密码至少 6 位";
      if (Object.keys(fe).length > 0) {
        setErrors(fe);
        const first = fe.account || fe.password;
        if (first) toast({ title: first, variant: "destructive" });
        return;
      }
      setErrors({});
      setLoading(true);
      try {
        const r = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account: account.trim(), password }),
        });
        let data: any = {};
        try { data = await r.json(); } catch {}
        if (!r.ok) {
          const m = mapServerError(r.status, data?.error);
          setTopErr(m); toast({ title: m, variant: "destructive" }); return;
        }
        try { await refresh(); } catch {}
        toast({ title: "登录成功" });
        navigate(next);
      } catch {
        const m = "网络异常，请稍后重试";
        setTopErr(m); toast({ title: m, variant: "destructive" });
      } finally {
        setLoading(false);
      }
      return;
    }

    // Register
    if (accountIsEmail && regStep === "verify") {
      // Final step: submit with code
      if (!emailCode.trim()) { setErrors({ code: "请输入验证码" }); return; }
      setErrors({});
      setLoading(true);
      try {
        const r = await fetch("/api/auth/register", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            account: account.trim().toLowerCase(),
            password,
            nickname: nickname.trim(),
            emailCode: emailCode.trim(),
          }),
        });
        let data: any = {};
        try { data = await r.json(); } catch {}
        if (!r.ok) {
          const m = mapServerError(r.status, data?.error);
          setTopErr(m); toast({ title: m, variant: "destructive" }); return;
        }
        try { await refresh(); } catch {}
        toast({ title: "注册成功，已自动登录" });
        navigate(next);
      } catch {
        const m = "网络异常，请稍后重试";
        setTopErr(m); toast({ title: m, variant: "destructive" });
      } finally {
        setLoading(false);
      }
      return;
    }

    // Non-email register (direct)
    const fieldErrs = validateRegisterForm();
    if (Object.keys(fieldErrs).length > 0) {
      setErrors(fieldErrs);
      const first = fieldErrs.account || fieldErrs.password || fieldErrs.nickname;
      if (first) toast({ title: first, variant: "destructive" });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: account.trim(), password, nickname: nickname.trim() }),
      });
      let data: any = {};
      try { data = await r.json(); } catch {}
      if (!r.ok) {
        const m = mapServerError(r.status, data?.error);
        setTopErr(m); toast({ title: m, variant: "destructive" }); return;
      }
      try { await refresh(); } catch {}
      toast({ title: "注册成功，已自动登录" });
      navigate(next);
    } catch {
      const m = "网络异常，请稍后重试";
      setTopErr(m); toast({ title: m, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const inputCls = (hasErr?: string | boolean) =>
    `w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 transition-colors ${
      hasErr
        ? "border-red-400 focus:ring-red-200 focus:border-red-500"
        : "border-input focus:ring-primary/30 focus:border-primary"
    }`;

  const showVerifyStep = mode === "register" && accountIsEmail && regStep === "verify";

  return (
    <div className="min-h-[calc(100dvh-56px)] flex items-center justify-center px-4 py-10 bg-white">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-7 border">
        <div className="flex flex-col items-center mb-6">
          <img
            src="/brand/ouleimao-logo.png"
            alt="欧雷猫"
            className="w-14 h-14 rounded-2xl mb-3 object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
          <h1 className="text-xl font-bold" style={{ color: "#1F1F1F" }}>欧雷猫</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {mode === "login" ? "登录后开始发布、接单、私信" :
             showVerifyStep ? "输入邮箱验证码完成注册" :
             "注册新账号，免费加入"}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-muted rounded-lg mb-5">
          <button type="button" onClick={() => { setMode("login"); resetForm(); }}
            className={`py-2 text-sm rounded-md font-medium transition-all ${mode === "login" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}>
            登录
          </button>
          <button type="button" onClick={() => { setMode("register"); resetForm(); }}
            className={`py-2 text-sm rounded-md font-medium transition-all ${mode === "register" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}>
            注册
          </button>
        </div>

        {/* Email verify step (register with email, step 2) */}
        {showVerifyStep ? (
          <div className="space-y-3">
            <div className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded px-2.5 py-2 flex items-start gap-2">
              <Mail className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>验证码已发至 <strong>{account.trim()}</strong>，10 分钟内有效</span>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">邮箱验证码</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={emailCode}
                  onChange={e => { setEmailCode(e.target.value.replace(/\D/g, "")); if (errors.code) setErrors({ ...errors, code: undefined }); setTopErr(null); }}
                  className={`${inputCls(errors.code)} flex-1 tracking-[0.3em] text-center font-mono`}
                  placeholder="6 位验证码"
                />
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={countdown > 0 || sendLoading}
                  className="shrink-0 px-3 py-2 text-xs rounded-lg border border-input text-muted-foreground hover:text-primary hover:border-primary disabled:opacity-50 transition-colors whitespace-nowrap">
                  {sendLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : countdown > 0 ? `${countdown}s` : "重新发送"}
                </button>
              </div>
              {errors.code && <div className="text-xs text-red-600 mt-1">{errors.code}</div>}
            </div>
            {topErr && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-2.5 py-2">{topErr}</div>
            )}
            <form onSubmit={submit}>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: "#FF7A00" }}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "注册中..." : "完成注册"}
              </button>
            </form>
            <button type="button" onClick={() => { setRegStep("form"); setEmailCode(""); setTopErr(null); }}
              className="w-full py-2 text-xs text-muted-foreground hover:text-foreground transition-colors">
              ← 修改信息
            </button>
          </div>
        ) : (
          <form onSubmit={mode === "register" && accountIsEmail ? (e) => { e.preventDefault(); handleSendCode(); } : submit}
            className="space-y-3" noValidate>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">
                {mode === "register" ? "手机号 / 邮箱 / 用户名" : "手机号 / 邮箱 / 用户名"}
              </label>
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={account}
                onChange={e => { setAccount(e.target.value); if (errors.account) setErrors({ ...errors, account: undefined }); }}
                className={inputCls(errors.account)}
                placeholder="例如 13800138000 / abc@xxx.com / 张三"
              />
              {errors.account && <div className="text-xs text-red-600 mt-1">{errors.account}</div>}
              {mode === "register" && accountIsEmail && (
                <div className="text-[11px] text-blue-600 mt-1 flex items-center gap-1">
                  <Mail className="h-3 w-3" />邮箱注册需验证，注册后可用邮箱登录
                </div>
              )}
            </div>

            {mode === "register" && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">昵称</label>
                <input
                  type="text"
                  autoComplete="nickname"
                  value={nickname}
                  onChange={e => { setNickname(e.target.value); if (errors.nickname) setErrors({ ...errors, nickname: undefined }); }}
                  className={inputCls(errors.nickname)}
                  placeholder="2-20 个字符，支持中英文"
                />
                {errors.nickname && <div className="text-xs text-red-600 mt-1">{errors.nickname}</div>}
              </div>
            )}

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">密码</label>
              <input
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={e => { setPassword(e.target.value); if (errors.password) setErrors({ ...errors, password: undefined }); }}
                className={inputCls(errors.password)}
                placeholder="至少 6 位"
              />
              {errors.password && <div className="text-xs text-red-600 mt-1">{errors.password}</div>}
            </div>

            {/* Forgot password link */}
            {mode === "login" && (
              <div className="text-right -mt-1">
                <Link href="/forgot-password" className="text-xs text-primary hover:underline">忘记密码？</Link>
              </div>
            )}

            {topErr && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-2.5 py-2">{topErr}</div>
            )}

            <button type="submit" disabled={loading || sendLoading}
              className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: "#FF7A00" }}>
              {(loading || sendLoading) && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? (mode === "login" ? "登录中..." : "注册中...") :
               sendLoading ? "发送验证码..." :
               mode === "login" ? "登录" :
               accountIsEmail ? "获取验证码" : "注册并登录"}
            </button>
          </form>
        )}

        <div className="mt-5 text-[11px] text-muted-foreground leading-relaxed text-center">
          目前不强制实名。收款结算和保证金处理时，需要按提示绑定支付宝或微信收款账户。
        </div>
        <div className="mt-3 text-[11px] text-muted-foreground text-center leading-relaxed">
          {mode === "register" ? "注册" : "登录"}即表示同意 <Link href="/terms" className="text-primary hover:underline">用户协议</Link> 和 <Link href="/privacy" className="text-primary hover:underline">隐私政策</Link>
        </div>
        <div className="mt-3 text-center">
          <Link href="/" className="text-xs text-muted-foreground hover:text-primary">← 返回首页</Link>
          <span className="mx-2 text-muted-foreground/50">·</span>
          <Link href="/beta" className="text-xs text-muted-foreground hover:text-primary">平台说明</Link>
        </div>
      </div>
    </div>
  );
}
