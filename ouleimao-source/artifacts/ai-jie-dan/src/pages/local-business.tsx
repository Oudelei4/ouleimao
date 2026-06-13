import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MobileHeader } from "@/components/MobileHeader";
import { MapPin, Video, Image, FileText, MessageSquare, ShoppingBag, Film, HelpCircle } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

const BUSINESS_TYPES = [
  { icon: "🍜", label: "餐饮 / 美食" },
  { icon: "🏪", label: "门店 / 零售" },
  { icon: "🏡", label: "民宿 / 酒店" },
  { icon: "📚", label: "教培 / 培训" },
  { icon: "💆", label: "美业 / 养生" },
  { icon: "🐾", label: "宠物 / 萌宠" },
  { icon: "💪", label: "健身 / 运动" },
  { icon: "🎂", label: "烘焙 / 甜品" },
];

// V7.6-B4：7 类模板（含"其他需求"），全平台覆盖，不再只强调小红书
const CAN_DO: { icon: any; title: string; desc: string; tpl: string }[] = [
  { icon: Film, title: "AI 宣传视频", desc: "探店 / 产品展示 / 开业宣传 / 活动宣传", tpl: "promo-video" },
  { icon: Image, title: "门店海报", desc: "活动海报 / 促销图 / 朋友圈宣传图", tpl: "poster" },
  { icon: FileText, title: "探店脚本", desc: "抖音 / 快手 / 视频号 / 探店口播", tpl: "store-script" },
  { icon: MessageSquare, title: "平台文案", desc: "抖音 / 快手 / 小红书 / 视频号 / 朋友圈", tpl: "social-copy" },
  { icon: Video, title: "短视频脚本", desc: "门店介绍 / 产品介绍 / 活动脚本", tpl: "short-video-script" },
  { icon: ShoppingBag, title: "商品图 / 宣传图", desc: "产品展示图 / 团购主图 / 场景图", tpl: "product-image" },
  { icon: HelpCircle, title: "其他需求", desc: "我有别的想法，需要创作者帮我整理", tpl: "other" },
];

export default function LocalBusiness() {
  return (
    <div className="container mx-auto max-w-2xl px-4 pb-24 md:pb-6">
      <PageMeta
        title="本地商家 AI 宣传 — 找创作者做门店内容"
        description="餐饮、零售、民宿、教培等本地商家，用 AI 做宣传视频、探店短片、菜单海报、私域运营内容。欧雷猫帮你找到合适的创作者。"
        canonicalPath="/local-business"
      />
      <MobileHeader title="本地商家" />

      {/* 头部说明 */}
      <div className="py-8 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full mb-4 border"
          style={{ color: "#1677FF", borderColor: "#D6E8FF", background: "#F0F7FF" }}>
          <MapPin className="h-3 w-3" />本地商家 AI 宣传需求
        </div>
        <h1 className="text-2xl font-bold mb-2 text-foreground">AI 帮本地商家做宣传</h1>
        <p className="text-muted-foreground text-sm leading-relaxed max-w-md mx-auto">
          餐饮、门店、民宿、教培、美业、宠物店……<br />
          用 AI 做宣传视频、海报、探店脚本、平台文案，覆盖抖音 / 快手 / 视频号 / 小红书 / 朋友圈。
        </p>
      </div>

      {/* 适合哪些商家 */}
      <Card className="mb-5">
        <CardContent className="p-4">
          <h2 className="text-sm font-bold mb-3">适合哪些商家</h2>
          <div className="grid grid-cols-4 gap-3">
            {BUSINESS_TYPES.map(b => (
              <div key={b.label} className="flex flex-col items-center gap-1 text-center">
                <span className="text-2xl">{b.icon}</span>
                <span className="text-[11px] text-muted-foreground leading-tight">{b.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 能发布什么 */}
      <div className="mb-5">
        <h2 className="text-base font-bold mb-3">能发布什么需求</h2>
        <div className="grid grid-cols-1 gap-2.5">
          {CAN_DO.map(item => (
            <Link key={item.title} href={`/publish?source=local-business&tpl=${item.tpl}`}>
              <Card className="hover:border-[#1677FF]/30 hover:shadow-sm transition-all cursor-pointer">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-[#F0F7FF] flex items-center justify-center shrink-0">
                    <item.icon className="h-5 w-5 text-[#1677FF]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm">{item.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{item.desc}</div>
                  </div>
                  <span className="text-xs text-[#1677FF] shrink-0">发需求 ›</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* 说明 */}
      <Card className="mb-5 bg-amber-50 border-amber-200">
        <CardContent className="p-4">
          <div className="text-xs text-amber-800 leading-relaxed space-y-1">
            <div className="font-medium">发布前请了解</div>
            <div>· 免费发需求，创作者主动报价，你选择合适的方案再沟通价格</div>
            <div>· 付款通过支付宝完成，平台记录完整交易过程</div>
            <div>· 沟通须在站内留痕，平台对恶意行为有处理机制</div>
          </div>
        </CardContent>
      </Card>

      {/* 操作按钮：保留主按钮 + 次按钮"其他需求"，删除"查看需求大厅" */}
      <div className="flex flex-col gap-3">
        <Link href="/publish?source=local-business&tpl=promo-video">
          <Button className="w-full py-5 text-base font-bold text-white border-none" style={{ background: "#FF7A00" }}>
            发布本地商家需求
          </Button>
        </Link>
        <Link href="/publish?source=local-business&tpl=other">
          <Button variant="outline" className="w-full py-5">
            不知道怎么写？用"其他需求"发布
          </Button>
        </Link>
      </div>
    </div>
  );
}
