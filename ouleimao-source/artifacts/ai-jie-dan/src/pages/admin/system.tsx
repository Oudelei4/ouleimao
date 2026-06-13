import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Server, Database, Shield, KeyRound, Cloud, AlertTriangle, CheckCircle2, Sparkles, Clock, Wallet } from "lucide-react";
import { APP_VERSION_LABEL } from "@/lib/version";

interface SystemResp {
  version: string; nodeEnv: string; isProduction: boolean;
  nodeEnvNote?: string;
  secrets: Record<string, boolean>;
  objectStorageOk: boolean;
  cookieSecure: boolean;
  cookieSecureNote?: string;
  superAdminExists?: boolean;
  bootstrapTokenNote?: string;
  rateLimitEnabled: boolean;
  database: { ok: boolean; note: string; userCount: number; pageViewCount: number };
  backup: { autoBackup: boolean; note: string };
  recommendation: string;
  timestamp: string;
}

function Row({ label, ok, note }: { label: string; ok: boolean; note?: string }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm border-b last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`flex items-center gap-1.5 font-medium ${ok ? "text-[#52C41A]" : "text-[#FF4D4F]"}`}>
        {ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        {note ?? (ok ? "已配置" : "未配置")}
      </span>
    </div>
  );
}

export default function AdminSystem() {
  const { data, isLoading } = useQuery<SystemResp>({
    queryKey: ["/api/admin/system"],
    queryFn: async () => {
      const r = await fetch("/api/admin/system", { credentials: "include" });
      if (!r.ok) throw new Error("fetch failed");
      return r.json();
    },
    refetchInterval: 30_000,
  });

  if (isLoading || !data) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Server className="h-6 w-6 text-primary" />系统状态</h1>
        <p className="text-muted-foreground text-sm">当前版本：<strong className="text-foreground">{APP_VERSION_LABEL}</strong> · 仅显示密钥/环境变量是否存在，不显示真实值。30 秒自动刷新。</p>
      </div>

      {/* V7.5-B1 状态总览 */}
      <Card className="border-amber-300 bg-amber-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-600" />V7.5-B1 支付接入前置版</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-amber-600" />最近更新内容（V7.5.x）</p>
            <ul className="text-xs text-muted-foreground space-y-0.5 pl-4 list-disc leading-relaxed">
              <li>V7.5-B1 支付通道抽象层 + 微信 / 支付宝配置自检 + create-payment 接口骨架（永不真实扣款）</li>
              <li>V7.5-A2 ON CONFLICT 失败修复（DROP partial unique index → ADD UNIQUE 约束）</li>
              <li>V7.5-A 支付订单 4 状态机 + 后台资金台账（mock vs real 严格分离）</li>
              <li>V7.4-B1 私聊确认报价 → 自动生成 payment_order 链路</li>
              <li>V7.3.x 后台 6 组侧栏 + ContactButton 5 详情页 + 圈子隐藏权限收口</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5 text-amber-600" />当前未完成事项</p>
            <ul className="text-xs text-muted-foreground space-y-0.5 pl-4 list-disc leading-relaxed">
              <li>真实下单 / 验签 / 改 paid（V7.5-B2/B3）— 待接入</li>
              <li>资金托管 / 提现 / 分账 / 对账 — 待接入</li>
              <li>仲裁中心真实工作流 — 待接入</li>
              <li>媒体上传持久化（当前为本地 base64 预览）— 待接入</li>
              <li>移动 App / 小程序 — 暂不在本期范围</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5 text-amber-600" />支付状态</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <span className="inline-block px-1.5 py-0.5 bg-white border border-amber-300 text-amber-700 rounded font-medium mr-1">待接入支付</span>
              内测期所有钱包余额、订单金额均为占位演示数字。"创始人总览 → 三、未来交易数据窗口" 区域所有卡片显示「待接入支付」徽，真实支付接入后自动切换。
            </p>
          </div>
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#52C41A]" />是否适合小范围内测</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <span className="inline-block px-1.5 py-0.5 bg-[#F6FFED] border border-[#52C41A] text-[#52C41A] rounded font-medium mr-1">建议：可小范围内测</span>
              发布 / 浏览 / 投方案 / 私信 / 圈子 / 编辑 / 后台审核 全流程已通；不涉及真实金额；建议邀请 5–20 名熟人创作者+买家做端到端体验，反馈走 /feedback。正式上线请等支付接入。
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Server className="h-4 w-4" />运行环境</CardTitle></CardHeader>
          <CardContent>
            <Row label="版本号" ok note={data.version} />
            <Row label="NODE_ENV" ok={data.isProduction} note={data.nodeEnvNote ?? data.nodeEnv} />
            <Row
              label="Cookie secure"
              ok={data.isProduction ? data.cookieSecure : true}
              note={data.cookieSecureNote ?? (data.cookieSecure ? "已启用" : "开发环境未启用，正常；生产环境必须启用")}
            />
            <Row label="限流 / 风控" ok={data.rateLimitEnabled} note="私信风控字过滤已启用" />
            <Row label="数据采集时间" ok note={new Date(data.timestamp).toLocaleString("zh-CN")} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><KeyRound className="h-4 w-4" />环境变量 / Secrets</CardTitle></CardHeader>
          <CardContent>
            <Row label="DATABASE_URL" ok={data.secrets.DATABASE_URL ?? false} />
            <Row label="SESSION_SECRET" ok={data.secrets.SESSION_SECRET ?? false} note={data.secrets.SESSION_SECRET ? "已配置" : "未配置（不安全）"} />
            <Row label="DEFAULT_OBJECT_STORAGE_BUCKET_ID" ok={data.secrets.DEFAULT_OBJECT_STORAGE_BUCKET_ID ?? false} />
            <Row label="PRIVATE_OBJECT_DIR" ok={data.secrets.PRIVATE_OBJECT_DIR ?? false} />
            <Row label="PUBLIC_OBJECT_SEARCH_PATHS" ok={data.secrets.PUBLIC_OBJECT_SEARCH_PATHS ?? false} />
            <Row
              label="BOOTSTRAP_TOKEN"
              ok={!(data.secrets.BOOTSTRAP_TOKEN && data.superAdminExists)}
              note={data.bootstrapTokenNote ?? (data.secrets.BOOTSTRAP_TOKEN ? "已配置" : "未配置（如已有超管可忽略）")}
            />
            <p className="text-[10px] text-muted-foreground pt-2">仅显示是否存在，不显示值</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Database className="h-4 w-4" />数据库 / 存储</CardTitle></CardHeader>
          <CardContent>
            <Row label="PostgreSQL 连接" ok={data.database.ok} note={data.database.note} />
            <Row label="用户数" ok note={`${data.database.userCount} 条`} />
            <Row label="访问日志" ok note={`${data.database.pageViewCount} 条`} />
            <Row label="对象存储 (App Storage)" ok={data.objectStorageOk} note={data.objectStorageOk ? "三件套齐全" : "缺少环境变量"} />
            <Row label="自动备份" ok={data.backup.autoBackup} note={data.backup.note} />
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4" />当前建议</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-foreground leading-relaxed">{data.recommendation}</p>
            <div className="mt-3 text-[11px] text-muted-foreground space-y-1">
              <p>• 上线前请阅读 <code className="px-1 py-0.5 bg-white rounded border">DEPLOYMENT.md / MIGRATION.md / BACKUP.md</code></p>
              <p>• 真实支付/提现尚未接入，资金窗口为占位</p>
              <p>• 如需重置超级管理员，可在缺失 super_admin 时使用 /admin/bootstrap + BOOTSTRAP_TOKEN</p>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Cloud className="h-4 w-4" />媒体存储</CardTitle></CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">媒体上传容量、大文件、违规媒体管理 → 见 <a className="text-primary hover:underline" href="/admin/media">/admin/media</a></p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
