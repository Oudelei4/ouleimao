import { useRoute } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Wrench } from "lucide-react";

const NAME_MAP: Record<string, string> = {
  analytics: "数据分析",
  system: "系统状态",
  "audit-logs": "操作日志（审计）",
  "risk-logs": "风控记录",
  "content-reviews": "内容审核",
};

export default function ComingSoon() {
  const [, params] = useRoute("/:slug");
  const slug = params?.slug ?? "";
  const name = NAME_MAP[slug] ?? slug;
  return (
    <div className="max-w-2xl mx-auto py-12">
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <Wrench className="h-10 w-10 text-muted-foreground mx-auto" />
          <h1 className="text-lg font-bold">{name} · 当前未开放</h1>
          <p className="text-sm text-muted-foreground">
            该模块在 V7.5-B1 版本中暂未上线，相关数据可在 <a className="text-primary hover:underline" href="/admin">创始人总览</a> 与 <a className="text-primary hover:underline" href="/admin/inbox">运营收件箱</a> 查看。
          </p>
          <p className="text-xs text-muted-foreground">如需此能力请在 /admin/feedbacks 留言。</p>
        </CardContent>
      </Card>
    </div>
  );
}
