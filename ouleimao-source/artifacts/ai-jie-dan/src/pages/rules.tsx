import { Link, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, FileText } from "lucide-react";
import { APP_VERSION_LABEL } from "@/lib/version";
import { PageMeta } from "@/components/PageMeta";

type Section = { id: string; title: string; desc: string; rules: string[]; tip?: string };

const SECTIONS: Section[] = [
  {
    id: "trade", title: "交易流程规则",
    desc: "买家发布需求 → 创作者投递方案 → 买家确认方案 → 支付宝付款 → 创作者交付 → 买家验收确认 → 进入结算。",
    rules: [
      "所有交易必须通过平台流程发起，禁止线下私转账",
      "买家需选定方案后才会进入付款环节，未选定前所有报价仅为意向",
      "当前支持支付宝付款，服务方收款通过绑定收款账户，订单完成后按平台结算规则处理打款",
      "订单确认后，买卖双方均不可单方面修改报价",
      "交付物以平台留存版本为准，请务必上传到平台而非私下发文件",
      "买家付款后，服务方开始制作、提交交付、买家确认收货，流程方可完成",
    ],
    tip: "确认方案后通过平台支付宝付款，交付验收后进入结算流程。如有疑问请联系平台客服，切勿私下打款。",
  },
  {
    id: "deadline", title: "订单周期与交付时间",
    desc: "交付截止时间从买家付款成功时开始计算。服务方点击「开始制作」只是流程确认，不会顺延截止时间。",
    rules: [
      "交付截止时间 = 付款成功时间 + 约定订单周期（例：5月1日12:00付款 + 5天周期 = 5月6日12:00截止）",
      "服务方点击「开始制作」仅表示已进入制作流程，不改变截止时间",
      "未点击「开始制作」不代表周期暂停，时间仍照常流逝",
      "服务方如需延期，须在截止前发起延期申请，买家同意后方可延长",
      "买家不同意延期，则原截止时间不变；超期后申请延期将被标注「超时后申请」，可作为仲裁参考",
      "所有延期申请均写入操作日志，双方收到站内通知",
      "订单详情页展示交付截止时间和倒计时，方便双方跟进",
    ],
    tip: "请在发布需求时填写合理的周期。如服务方付款后长时间未开始制作，可通过私信联系或联系平台客服。",
  },
  {
    id: "private-deal", title: "私下交易禁令",
    desc: "为保护买卖双方权益，平台严禁任何形式的私下交易。",
    rules: [
      "禁止在私信、需求描述、方案、圈子里透露微信/QQ/手机/邮箱等联系方式",
      "禁止引导对方加微信/加群/线下见面/绕过平台付款",
      "禁止用图片、谐音、变形字符等方式规避风控",
      "首次违规：警告 + 删除内容；二次违规：禁言 7 天；三次违规：永久封禁 + 扣除保证金",
      "若双方私下成交导致纠纷，平台不承担调解责任",
    ],
    tip: "平台已上线私信风险词检测，相关消息会被自动拦截。所有沟通、报价、确认请全部留在平台内，请勿以「先加微信再说」「平台外完成」等方式绕过站内留痕。",
  },
  {
    id: "refund", title: "退款与争议处理",
    desc: "出现争议时，请优先在私信内沟通，无法达成一致再发起仲裁。",
    rules: [
      "已付款·等待开始：买家可申请退款，平台协助处理",
      "制作中未交付：双方协商，可全额、部分退款，或继续推进",
      "已交付未验收：买家应在合理时间内验收，有问题请及时反馈",
      "验收通过后不再支持退款（除非有重大质量问题并经仲裁认定）",
      "申请仲裁后进入 48 小时冷静期，期间可自行协商撤回",
      "仲裁员综合考量需求文档、沟通记录、交付物，结果为平台最终决定",
    ],
    tip: "如发生退款争议，请先在私信内与对方沟通，无法解决可联系平台客服发起仲裁。",
  },
  {
    id: "deposit", title: "保证金制度",
    desc: "平台初期不强制服务方缴纳保证金，鼓励通过优质交付建立信誉。保证金制度分为自愿基础保证金和订单级履约保证金两类。",
    rules: [
      "平台初期不强制服务方缴纳保证金，可免费入驻、发布作品、提交方案",
      "服务方可自愿缴纳「基础信用保证金」，缴纳后展示「信用保障」徽章，方案排序更靠前",
      "高金额、长周期、商用或有前期成本的订单，买家可要求服务方额外提交「订单级履约保证金」",
      "订单级履约保证金按订单协商确定，非所有订单强制要求",
      "正常状态下可申请退还基础保证金，1-3 个工作日到账",
      "违约处理分级：轻微超时 → 提醒记录；一般违约 → 限制接单、降低排序；严重违约（欺诈/拒不交付）→ 扣保证金/冻结待结算/封禁",
    ],
    tip: "保证金制度旨在保障买卖双方权益。未来将逐步支持用待结算金额抵扣履约保证金，如有疑问请联系客服。",
  },
  {
    id: "creator", title: "创作者守则",
    desc: "成为优质创作者，让需求方愿意把更多需求托付给你。",
    rules: [
      "投递方案前请仔细阅读需求，避免群发模板化文案",
      "报价要诚实合理，不接超出能力范围的单",
      "约定的交付周期请尽量提前，无法按时请提前发起延期申请",
      "交付物请上传完整工程文件 / 源文件，方便买家二次修改",
      "禁止使用他人作品冒充自己的作品集",
      "好评、信用分要靠真实交付积累，禁止刷评",
    ],
  },
  {
    id: "buyer", title: "买家守则",
    desc: "把需求写清楚，是拿到好作品的第一步。",
    rules: [
      "需求描述请尽量具体：用途、风格、受众、参考案例",
      "预算请如实填写或选择「面议」，禁止用极低价试探",
      "选定方案前请充分沟通，确认报价、周期、修改次数",
      "付款后服务方会开始制作，交付后请及时验收",
      "请尊重创作者劳动成果，避免反复无理修改",
      "禁止恶意差评、退款后引导他人到差评区评论",
    ],
  },
  {
    id: "content", title: "内容规范（含 AI 视频）",
    desc: "AI 生成内容请遵守版权与法律法规。",
    rules: [
      "禁止：色情、赌博、毒品、暴力、政治敏感、深度伪造真实人物的脸/声音",
      "禁止侵犯他人版权：知名 IP、品牌 logo、明星形象未经授权不得用于商业用途",
      "AI 生成的视频/图片若用于商业，需在需求中明确版权归属",
      "数字人视频需声明使用通用形象或已获授权",
      "违规内容会被立即下架，重复违规账号将被封禁",
      "如发现违规内容，请通过任务详情页右上角「举报」按钮举报",
    ],
  },
  {
    id: "payment", title: "支付与订单说明",
    desc: "买家完成支付后，订单即进入制作流程。平台记录订单全程信息，交付和确认均在站内完成。",
    rules: [
      "当前支持支付宝付款；付款成功后，平台记录订单信息，资金不会直接转入服务方账户",
      "付款成功后，订单进入制作流程，服务方将按约定周期交付",
      "交付截止时间从付款成功时开始计算，服务方点击「开始制作」不会顺延截止时间",
      "服务方交付后，买家需在确认期（平台默认 3 天）内确认完成或发起订单问题",
      "确认期内未处理且订单无纠纷，系统将自动确认完成",
      "订单完成后，平台将按订单记录处理服务方结算，结算周期详见结算说明",
      "待付款订单超过 24 小时未付款，系统将自动取消",
      "禁止在站外私下打款，站外打款不受平台任何保护",
    ],
    tip: "如付款后长时间未看到订单进入制作流程，请联系平台客服：1766058797@qq.com",
  },
  {
    id: "dispute", title: "取消、退款与纠纷说明",
    desc: "出现问题时，请优先在私信内协商解决。无法协商时，可通过订单问题入口提交纠纷，平台将介入处理。",
    rules: [
      "已付款·等待开始：买家可通过订单详情页发起退款申请，双方协商或平台客服协调",
      "制作中未交付：双方可在私信内协商，支持全额或部分退款，协商不成可发起订单问题",
      "已交付·确认期内：买家应及时验收；有异议请在确认期内通过「报告订单问题」入口提交",
      "发起订单问题后，订单进入纠纷状态，平台将暂缓自动确认完成和服务方结算",
      "验收通过或超时自动确认后，原则上不支持退款（重大质量问题可联系客服协商）",
      "纠纷处理中，平台客服将综合双方沟通记录、需求文档、交付物进行仲裁",
      "仲裁结果为平台最终决定，双方均需遵守",
      "如订单存在纠纷，平台将暂缓自动确认和结算，直至纠纷解决",
    ],
    tip: "遇到纠纷请保留好平台内的沟通记录和交付物截图，便于平台客服处理。如需帮助：1766058797@qq.com",
  },
];

export default function Rules() {
  const params = useParams<{ topic?: string }>();
  const topic = params.topic;

  if (topic) {
    const sec = SECTIONS.find(s => s.id === topic);
    if (!sec) {
      return (
        <div className="container mx-auto px-4 py-20 text-center">
          <p className="text-muted-foreground mb-4">规则不存在</p>
          <Link href="/rules" className="text-primary">← 返回规则总览</Link>
        </div>
      );
    }
    return (
      <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
        <Link href="/rules" className="flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-4 w-fit">
          <ChevronLeft className="h-4 w-4" />返回规则总览
        </Link>
        <Badge className="badge-default mb-3">平台规则</Badge>
        <h1 className="text-2xl font-bold mb-2">{sec.title}</h1>
        <p className="text-muted-foreground text-sm mb-6">{sec.desc}</p>
        <Card>
          <CardContent className="p-5">
            <ol className="space-y-3">
              {sec.rules.map((r, i) => (
                <li key={i} className="flex gap-2.5 text-sm">
                  <span className="text-primary font-bold shrink-0 mt-0.5">{i + 1}.</span>
                  <span className="leading-relaxed text-muted-foreground">{r}</span>
                </li>
              ))}
            </ol>
            {sec.tip && (
              <div className="mt-5 p-3 rounded-lg bg-[#FFFDF4] border border-[#FFD21E]/40 text-xs text-[#7A5A00]">
                💡 {sec.tip}
              </div>
            )}
          </CardContent>
        </Card>
        <div className="mt-6 text-center text-xs text-muted-foreground">
          相关：<Link href="/terms" className="text-primary">用户协议</Link> · <Link href="/privacy" className="text-primary">隐私政策</Link> · <Link href="/contact" className="text-primary">联系客服</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl pb-24 md:pb-10">
      <PageMeta
        title="平台规则"
        description="欧雷猫平台规则：交易流程、创作者行为准则、版权规定、退款争议处理、保证金制度等完整规则说明。"
        canonicalPath="/rules"
      />
      <div className="text-center mb-8">
        <Badge className="badge-default mb-3">平台规则</Badge>
        <h1 className="text-3xl font-bold mb-2">欧雷猫 平台规则</h1>
        <p className="text-muted-foreground text-sm">最后更新：2026年5月 · {APP_VERSION_LABEL}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SECTIONS.map(s => (
          <Link key={s.id} href={`/rules/${s.id}`}>
            <Card className="hover:shadow-md transition-all cursor-pointer h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-start gap-2">
                  <FileText className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>{s.title}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{s.desc}</p>
                <p className="text-xs text-primary mt-2">查看详情 →</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <div className="mt-8 p-4 bg-muted/40 rounded-xl text-xs text-muted-foreground text-center">
        相关：<Link href="/terms" className="text-primary">用户协议</Link> · <Link href="/privacy" className="text-primary">隐私政策</Link> · <Link href="/contact" className="text-primary">联系我们</Link>
      </div>
    </div>
  );
}
