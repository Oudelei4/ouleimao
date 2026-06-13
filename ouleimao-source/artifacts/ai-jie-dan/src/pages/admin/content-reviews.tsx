import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, FileText, BookOpen, Package, MessageCircle, MessageSquare, UserPlus, ArrowRight, Filter } from "lucide-react";

const ITEMS = [
  { name: "AI 需求审核", desc: "用户提交的需求草稿待人工审核", href: "~/admin/submissions", icon: FileText, color: "bg-orange-100 text-[#FF7A00]", filter: "需求草稿表 task_submissions" },
  { name: "资源库审核", desc: "资源库资料 / 模板 / 教程", href: "~/admin/resources?status=待审核", icon: BookOpen, color: "bg-purple-100 text-purple-600", filter: "状态=待审核" },
  { name: "服务包审核", desc: "创作者发布的固定价服务包", href: "~/admin/services?status=待审核", icon: Package, color: "bg-indigo-100 text-indigo-600", filter: "状态=待审核" },
  { name: "圈子帖子审核", desc: "AI 圈子帖子隐藏 / 删除 / 置顶", href: "~/admin/posts", icon: MessageCircle, color: "bg-blue-100 text-primary", filter: "全部圈子帖子" },
  { name: "评论审核", desc: "圈子帖子评论隐藏 / 删除", href: "~/admin/comments", icon: MessageSquare, color: "bg-pink-100 text-pink-600", filter: "全部评论" },
  { name: "历史创作者资料", desc: "查看全部已入驻创作者名片", href: "~/admin/providers", icon: UserPlus, color: "bg-green-100 text-[#52C41A]", filter: "providers 表" },
];

const SECONDARY = [
  { name: "举报管理", href: "~/admin/reports" },
  { name: "风控记录", href: "~/admin/risk-logs" },
  { name: "违禁词管理", href: "~/admin/profanity" },
  { name: "用户反馈", href: "~/admin/feedbacks" },
  { name: "客服工单", href: "~/admin/support-tickets" },
  { name: "开服共创投稿", href: "~/admin/creator-boost" },
];

export default function AdminContentReviews() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-primary" />内容审核中心</h1>
        <p className="text-muted-foreground text-sm">本平台无统一审核表；各业务线在各自的真实后台页处理。点击下方卡片直达。</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {ITEMS.map(it => {
          const Icon = it.icon;
          return (
            <Link key={it.name} href={it.href}>
              <Card className="hover:shadow-md transition-all cursor-pointer h-full">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded flex items-center justify-center ${it.color} shrink-0`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{it.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{it.desc}</p>
                      <p className="text-[10px] text-muted-foreground mt-1.5 inline-flex items-center gap-1"><Filter className="h-3 w-3" />{it.filter}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardContent className="p-4">
          <p className="text-sm font-semibold mb-3">相关入口</p>
          <div className="flex flex-wrap gap-2">
            {SECONDARY.map(s => (
              <Link key={s.name} href={s.href} className="px-3 py-1.5 rounded-full border text-xs hover:bg-muted">{s.name}</Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
