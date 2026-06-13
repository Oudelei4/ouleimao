import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

type Submission = {
  id: number; userId: number; userNickname: string;
  platform: string; postUrl: string; likesCount: number;
  accountName: string; contact: string | null; note: string | null;
  status: string; statusLabel: string;
  adminNote: string | null; rewardAmount: number;
  reviewedBy: number | null; reviewedAt: string | null; paidAt: string | null;
  media: Array<{ id: number; mediaUrl: string; kind: string }>;
  createdAt: string;
};

const STATUS_TABS = [
  { value: "", label: "全部" },
  { value: "pending", label: "待审核" },
  { value: "approved", label: "已通过" },
  { value: "rejected", label: "未通过" },
  { value: "paid", label: "已发放" },
  { value: "void", label: "作废" },
];

const STATUS_COLOR: Record<string, string> = {
  pending: "#FF7A00", approved: "#52C41A", rejected: "#FF4D4F",
  paid: "#1677FF", void: "#999",
};

export default function AdminCreatorBoost() {
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Record<number, string>>({});
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data = [], isLoading } = useQuery<Submission[]>({
    queryKey: ["/api/admin/creator-boost/submissions", status],
    queryFn: async () => {
      const url = status
        ? `/api/admin/creator-boost/submissions?status=${status}`
        : "/api/admin/creator-boost/submissions";
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: any }) => {
      const r = await fetch(`/api/admin/creator-boost/submissions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || "操作失败");
      }
      return r.json();
    },
    onSuccess: (_, vars) => {
      toast({ title: "已更新" });
      qc.invalidateQueries({ queryKey: ["/api/admin/creator-boost/submissions"] });
      setEditing(prev => { const n = { ...prev }; delete n[vars.id]; return n; });
    },
    onError: (e: any) => toast({ title: e?.message || "操作失败", variant: "destructive" }),
  });

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4">
        <h1 className="text-xl font-bold">开服共创计划 · 投稿审核</h1>
        <p className="text-sm text-muted-foreground mt-1">
          人工核验作品链接中可见的真实点赞量与账号一致性。前 5 名通过者奖励 318 元现金。
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-3">
        {STATUS_TABS.map(t => (
          <button key={t.value} onClick={() => setStatus(t.value)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs border ${status === t.value ? "text-white border-transparent font-medium" : "bg-white border-border text-muted-foreground"}`}
            style={status === t.value ? { background: "#1F1F1F" } : {}}>
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground py-10 text-center">加载中...</div>
      ) : data.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
          暂无{status ? STATUS_TABS.find(t => t.value === status)?.label : ""}投稿
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {data.map(s => {
            const note = editing[s.id] ?? s.adminNote ?? "";
            return (
              <Card key={s.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">
                        #{s.id} · {s.platform} · {s.accountName}
                        <Badge className="text-[10px] border-none text-white ml-2"
                          style={{ background: STATUS_COLOR[s.status] ?? "#999" }}>
                          {s.statusLabel}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        投稿人：{s.userNickname} (uid {s.userId}) · {new Date(s.createdAt).toLocaleString("zh-CN")}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-[#FF7A00]">{s.likesCount.toLocaleString()}</div>
                      <div className="text-[10px] text-muted-foreground">投稿时填报点赞</div>
                    </div>
                  </div>

                  <div className="text-xs">
                    <span className="text-muted-foreground">作品链接：</span>
                    <a href={s.postUrl} target="_blank" rel="noopener noreferrer"
                      className="text-[#1677FF] underline break-all">{s.postUrl}</a>
                  </div>

                  {s.contact && <div className="text-xs"><span className="text-muted-foreground">联系方式：</span>{s.contact}</div>}
                  {s.note && <div className="text-xs"><span className="text-muted-foreground">备注：</span>{s.note}</div>}

                  {s.media.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {s.media.map(m => (
                        m.kind === "video" ? (
                          <video key={m.id} src={m.mediaUrl} controls className="w-32 h-32 object-cover rounded border" />
                        ) : (
                          <a key={m.id} href={m.mediaUrl} target="_blank" rel="noopener noreferrer">
                            <img src={m.mediaUrl} alt="" className="w-24 h-24 object-cover rounded border hover:border-[#1677FF]" />
                          </a>
                        )
                      ))}
                    </div>
                  )}

                  <div>
                    <Textarea value={note}
                      onChange={e => setEditing(prev => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder="审核备注（驳回原因 / 发放说明 / 核验结论…）"
                      rows={2} className="text-xs" />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline"
                      onClick={() => review.mutate({ id: s.id, body: { status: "approved", adminNote: note } })}
                      disabled={review.isPending || s.status === "approved"}>
                      通过
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => review.mutate({ id: s.id, body: { status: "rejected", adminNote: note } })}
                      disabled={review.isPending || s.status === "rejected"}>
                      驳回
                    </Button>
                    <Button size="sm"
                      className="text-white border-none" style={{ background: "#1677FF" }}
                      onClick={() => review.mutate({ id: s.id, body: { status: "paid", adminNote: note } })}
                      disabled={review.isPending || s.status === "paid"}>
                      标记已发放 ¥{s.rewardAmount}
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => review.mutate({ id: s.id, body: { status: "void", adminNote: note } })}
                      disabled={review.isPending || s.status === "void"}>
                      作废
                    </Button>
                    <Button size="sm" variant="ghost"
                      onClick={() => review.mutate({ id: s.id, body: { adminNote: note } })}
                      disabled={review.isPending}>
                      仅保存备注
                    </Button>
                  </div>

                  {s.reviewedAt && (
                    <div className="text-[10px] text-muted-foreground pt-1 border-t">
                      上次审核：{new Date(s.reviewedAt).toLocaleString("zh-CN")} by uid {s.reviewedBy}
                      {s.paidAt && ` · 发放于 ${new Date(s.paidAt).toLocaleDateString("zh-CN")}`}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
