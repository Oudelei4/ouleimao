import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { APP_VERSION_LABEL } from "@/lib/version";
import { PageMeta } from "@/components/PageMeta";

const SECTIONS = [
  { t: "1. 我们收集哪些信息", c: "（1）注册信息：手机号 / 邮箱 / 用户名 / 密码（加密存储）/ 昵称 / 头像。（2）使用信息：浏览、发布、申请、私信、圈子互动等行为日志。（3）设备信息：浏览器、设备类型、IP（用于风控）。" },
  { t: "2. 我们不收集什么", c: "平台目前不强制实名，不收集身份证、人脸、银行卡。收款结算时会单独引导您绑定支付宝或微信收款账号，并明确告知用途。" },
  { t: "3. 信息如何使用", c: "（1）提供撮合、私信、订单等核心功能。（2）做风险检测、防刷、防欺诈。（3）改进产品、运营分析。（4）发送站内通知和必要的服务消息。" },
  { t: "4. 信息保护", c: "密码采用 bcrypt 加密；私信内容自动做风险词检测；后台访问需管理员鉴权 + 全程操作审计。我们不会主动出售、出租您的信息。" },
  { t: "5. 信息共享", c: "除以下情形外不会向第三方共享您的个人信息：（1）法律法规、司法机关要求。（2）您主动同意。（3）涉及账号安全的紧急排查。" },
  { t: "6. 您的权利", c: "您可随时在「我的 → 账号设置」修改资料、注销账号。注销后我们会在合理期限内删除可识别个人信息（保留必要的账单、违规记录用于合规）。" },
  { t: "7. Cookie 与本地存储", c: "我们使用 Cookie 维持您的登录状态、记录偏好。您可在浏览器中清除 Cookie，但可能导致需要重新登录。" },
  { t: "8. 未成年人保护", c: "本平台不面向 14 岁以下未成年人。如果您是未成年人监护人，发现未成年人未经同意使用，请联系我们删除。" },
  { t: "9. 政策更新", c: "本政策会随产品迭代更新，重要变更会在站内公告。最新版本始终发布于本页。" },
  { t: "10. 联系我们", c: "如对您的个人信息处理有任何疑问，请通过 /feedback 提交反馈，或发送邮件至 1766058797@qq.com。" },
];

export default function Privacy() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
      <PageMeta
        title="隐私政策"
        description="欧雷猫隐私政策：我们如何收集、使用、保护您的个人信息，以及您的权利说明。"
        canonicalPath="/privacy"
      />
      <div className="text-center mb-8">
        <Badge className="badge-default mb-3">隐私政策</Badge>
        <h1 className="text-3xl font-bold mb-2">欧雷猫 隐私政策</h1>
        <p className="text-muted-foreground text-sm">最后更新：2026年5月22日 · {APP_VERSION_LABEL}</p>
      </div>
      <Card><CardContent className="p-6 space-y-5">
        {SECTIONS.map(s => (
          <div key={s.t}>
            <h2 className="font-bold text-base mb-2">{s.t}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{s.c}</p>
          </div>
        ))}
      </CardContent></Card>
      <div className="mt-6 text-center text-xs text-muted-foreground">
        相关：<Link href="/terms" className="text-primary">用户协议</Link> · <Link href="/rules" className="text-primary">平台规则</Link> · <Link href="/beta" className="text-primary">版本说明</Link>
      </div>
    </div>
  );
}
