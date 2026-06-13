import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { APP_VERSION_LABEL } from "@/lib/version";
import { PageMeta } from "@/components/PageMeta";

const SECTIONS = [
  { t: "1. 协议接受", c: "您注册、登录或使用 欧雷猫（以下简称「平台」）即视为接受本协议全部条款。本协议会随产品迭代更新，重要变更将在站内公告提前告知。" },
  { t: "2. 平台说明", c: "欧雷猫是 AI 供需撮合平台，提供需求发布、创作者接单、站内私信、支付宝付款、交付确认等功能。平台不设账户余额功能，服务方收款通过绑定支付宝或微信收款账户，并在订单完成后按平台结算规则处理打款。" },
  { t: "3. 账号规则", c: "请使用真实可联系的手机号 / 邮箱 / 用户名注册。一人多账号不会带来更多权益，反而可能因违规风控被封禁。账号不得转借、出售。" },
  { t: "4. 内容与版权", c: "您发布的需求、方案、作品、圈子内容应保证您拥有合法权利，不侵犯第三方版权、肖像权、商标权。AI生成内容请避免涉及真实人物、品牌、敏感内容。" },
  { t: "5. 禁止行为", c: "禁止：诱导私下交易、外泄联系方式、刷单刷评、虚假申请、上传违法违规内容（黄、赌、毒、暴力、深度伪造他人脸）、利用平台漏洞牟利。所有沟通、报价、确认必须留在平台内；脱离平台的私下交易将无法获得保障、仲裁和售后支持。" },
  { t: "6. 平台权利", c: "平台有权对违规内容做下架、对违规账号做警告、禁言、封禁、扣除保证金等处理。具体处理依据见《平台规则》。" },
  { t: "7. 免责声明", c: "平台不对任何因系统不稳定、数据丢失、第三方服务中断造成的损失承担责任。请在平台内留存完整沟通记录以备纠纷时调取。" },
  { t: "8. 协议变更", c: "本协议会随产品迭代更新，重要变更会在站内公告，您继续使用即视为接受新协议。如不同意，请停止使用并联系客服注销账号。" },
  { t: "9. 联系我们", c: "如对本协议有疑问或建议，请通过 /feedback 提交反馈，或发送邮件至 1766058797@qq.com，我们会在 3 个工作日内处理。" },
];

export default function Terms() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
      <PageMeta
        title="用户协议"
        description="欧雷猫用户协议：注册、使用平台的账号规则、内容规范、禁止行为、平台权利与免责说明。"
        canonicalPath="/terms"
      />
      <div className="text-center mb-8">
        <Badge className="badge-default mb-3">用户协议</Badge>
        <h1 className="text-3xl font-bold mb-2">欧雷猫 用户协议</h1>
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
        相关：<Link href="/privacy" className="text-primary">隐私政策</Link> · <Link href="/rules" className="text-primary">平台规则</Link> · <Link href="/beta" className="text-primary">版本说明</Link>
      </div>
    </div>
  );
}
