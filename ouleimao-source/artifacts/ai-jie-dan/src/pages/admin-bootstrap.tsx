import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, AlertTriangle } from "lucide-react";

export default function AdminBootstrap() {
  const [status, setStatus] = useState<{ superAdminExists: boolean; bootstrapTokenConfigured: boolean } | null>(null);
  const [form, setForm] = useState({ token: "", account: "", password: "", nickname: "", email: "" });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/bootstrap/status").then(r => r.json()).then(setStatus).catch(() => setStatus(null));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const r = await fetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (r.ok) {
        setResult({ ok: true, msg: `成功！超级管理员账号 ${j.account} 已创建（id=${j.id}），请前往 /login 登录后访问 /admin。` });
      } else {
        setResult({ ok: false, msg: j.error ?? "创建失败" });
      }
    } catch (e: any) {
      setResult({ ok: false, msg: e?.message ?? "网络错误" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-muted/40">
      <div className="max-w-md w-full space-y-4">
        <div className="text-center">
          <ShieldCheck className="h-10 w-10 text-primary mx-auto mb-2" />
          <h1 className="text-xl font-bold">欧雷猫 · 超级管理员初始化</h1>
          <p className="text-xs text-muted-foreground mt-1">仅在数据库不存在 super_admin 时可用</p>
        </div>

        {status?.superAdminExists ? (
          <Card>
            <CardContent className="p-6 text-center space-y-3">
              <p className="text-sm">✅ 系统已存在超级管理员，bootstrap 接口已自动失效。</p>
              <Link href="/login?next=/admin" className="inline-block px-4 py-2 rounded-lg text-white text-sm" style={{ background: "#1677FF" }}>
                前往登录后台
              </Link>
            </CardContent>
          </Card>
        ) : !status?.bootstrapTokenConfigured ? (
          <Card className="border-[#FF4D4F]/40">
            <CardContent className="p-6 text-sm space-y-2 text-[#FF4D4F]">
              <AlertTriangle className="h-5 w-5" />
              <p><strong>BOOTSTRAP_TOKEN 环境变量未配置。</strong></p>
              <p className="text-muted-foreground">请联系运维在服务器环境变量中配置 BOOTSTRAP_TOKEN，然后重启服务。</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">填写初始超级管理员信息</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submit} className="space-y-3">
                <input
                  type="password"
                  required
                  placeholder="BOOTSTRAP_TOKEN（环境变量值）"
                  value={form.token}
                  onChange={e => setForm({ ...form, token: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  required
                  placeholder="账号 account（≥ 3 字符）"
                  value={form.account}
                  onChange={e => setForm({ ...form, account: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  type="password"
                  required
                  placeholder="密码（≥ 8 字符）"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  placeholder="昵称（可选，默认 = 账号）"
                  value={form.nickname}
                  onChange={e => setForm({ ...form, nickname: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  type="email"
                  placeholder="邮箱（可选）"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 rounded-lg text-white text-sm font-medium disabled:opacity-50"
                  style={{ background: "#1677FF" }}
                >
                  {submitting ? "创建中…" : "创建超级管理员"}
                </button>
              </form>

              {result && (
                <div className={`mt-3 p-3 rounded-lg text-xs ${result.ok ? "bg-[#F6FFED] text-[#52C41A] border border-[#52C41A]/30" : "bg-[#FFF1F0] text-[#FF4D4F] border border-[#FF4D4F]/30"}`}>
                  {result.msg}
                  {result.ok && <div className="mt-2"><Link href="/login?next=/admin" className="underline">前往登录</Link></div>}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <p className="text-center text-[11px] text-muted-foreground">本接口受 BOOTSTRAP_TOKEN 保护，创建首个超级管理员后自动失效。</p>
      </div>
    </div>
  );
}
