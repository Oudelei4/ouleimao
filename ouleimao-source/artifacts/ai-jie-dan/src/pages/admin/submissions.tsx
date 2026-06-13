import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, CheckCircle2, XCircle, MessageSquare, Star } from "lucide-react";
import { ConfirmButton } from "@/components/ConfirmButton";

const STATUS_OPTIONS = ["全部", "待处理", "跟进中", "已撮合", "已关闭"];
const STATUS_COLORS: Record<string, string> = {
  "待处理": "badge-warning",
  "跟进中": "badge-info",
  "已撮合": "badge-success",
  "已关闭": "badge-default",
};
// V5.8 运营推荐筛选 + 人群标签
const OPS_FILTERS = [
  { v: "all", label: "全部" },
  { v: "isHomeRecommended", label: "首页推荐" },
  { v: "isHotDirection", label: "热门方向" },
  { v: "isToolRescue", label: "工具急救" },
  { v: "isOfficialExample", label: "官方示例" },
  { v: "isFeatured", label: "精选需求" },
];
const AUDIENCE_TAGS = ["", "上班族", "学生", "商家", "老板企业", "自媒体", "宝妈副业", "AI工具小白", "AI创作者"];
const OPS_FLAGS: { key: "isHomeRecommended"|"isHotDirection"|"isOfficialExample"|"isFeatured"|"isToolRescue"; label: string; color: string }[] = [
  { key: "isHomeRecommended", label: "首页推荐", color: "#FFD21E" },
  { key: "isHotDirection", label: "热门方向", color: "#FF7A00" },
  { key: "isToolRescue", label: "工具急救", color: "#EB2F96" },
  { key: "isFeatured", label: "精选需求", color: "#722ED1" },
  { key: "isOfficialExample", label: "官方示例", color: "#1677FF" },
];

export default function AdminSubmissions() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("全部");
  const [opsFilter, setOpsFilter] = useState<string>("all");
  const [showHidden, setShowHidden] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editNote, setEditNote] = useState("");
  const [opsEditId, setOpsEditId] = useState<number | null>(null);
  const [opsNoteDraft, setOpsNoteDraft] = useState("");

  const { data: rawSubmissions = [], isLoading } = useQuery<any[]>({
    queryKey: ["admin-submissions", statusFilter, showHidden],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (statusFilter !== "全部") qs.set("status", statusFilter);
      if (showHidden) qs.set("includeHidden", "1");
      const r = await fetch(`/api/admin/submissions?${qs}`, { credentials: "include" });
      return r.json();
    },
  });
  const submissions = opsFilter === "all" ? rawSubmissions : rawSubmissions.filter((s: any) => !!s[opsFilter]);

  const patchMutation = useMutation({
    mutationFn: async ({ id, ...patch }: { id: number; [k: string]: any }) => {
      const r = await fetch(`/api/admin/submissions/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => { toast({ title: "已更新" }); setEditId(null); qc.invalidateQueries({ queryKey: ["admin-submissions"] }); },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  const formatDate = (d: string) => new Date(d).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">AI 需求管理</h2>
          <p className="text-sm text-muted-foreground mt-1">买家提交的真实需求线索 · 共 {submissions.length} 条 / 总 {rawSubmissions.length} 条</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {STATUS_OPTIONS.map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${statusFilter === s ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"}`}>
              {s}
            </button>
          ))}
          <button onClick={() => setShowHidden(!showHidden)}
            className={`px-3 py-1.5 rounded-lg text-sm border transition-colors flex items-center gap-1 ${showHidden ? "bg-[#FFF9D6] text-[#FF7A00] border-[#FF7A00]/30" : "border-border"}`}>
            {showHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showHidden ? "含隐藏" : "不含隐藏"}
          </button>
        </div>
      </div>

      {/* V5.8: 内容运营筛选条 */}
      <div className="mb-5 p-3 rounded-xl border" style={{ background: "#FFFDF4", borderColor: "#EEE7C8" }}>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-[#1F1F1F]">内容运营 ›</span>
          {OPS_FILTERS.map(o => (
            <button key={o.v} onClick={() => setOpsFilter(o.v)}
              className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${opsFilter === o.v ? "bg-[#1F1F1F] text-[#FFD21E] border-[#1F1F1F]" : "bg-white border-[#EEE7C8] hover:border-[#FFD21E]"}`}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-muted-foreground">加载中...</div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">暂无需求</div>
      ) : (
        <div className="space-y-4">
          {submissions.map((s: any) => (
            <Card key={s.id} className={`border ${s.isHidden ? "opacity-60" : ""}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-bold text-sm">#{s.id}</span>
                      <Badge className={`text-xs ${STATUS_COLORS[s.status] ?? "badge-default"}`}>{s.status}</Badge>
                      <Badge variant="outline" className="text-xs">{s.category}</Badge>
                      {s.needCommercial && <Badge className="badge-info text-xs">商用</Badge>}
                      {s.needExclusive && <Badge className="badge-warning text-xs">独家</Badge>}
                      {s.noShowcase && <Badge className="badge-default text-xs">禁展示</Badge>}
                      {s.needVideo && <Badge className="badge-info text-xs">需视频</Badge>}
                      {s.isHidden && <Badge className="badge-danger text-xs"><EyeOff className="h-3 w-3 mr-0.5" />已隐藏</Badge>}
                      {s.userId && <span className="text-xs text-muted-foreground ml-1">用户 #{s.userId}</span>}
                      {/* V5.8 运营徽章 */}
                      {s.isHomeRecommended && <Badge className="text-xs" style={{background:"#FFD21E",color:"#1F1F1F"}}>首页推荐</Badge>}
                      {s.isHotDirection && <Badge className="text-xs text-white" style={{background:"#1677FF"}}>热门方向</Badge>}
                      {s.isToolRescue && <Badge className="text-xs text-white" style={{background:"#EB2F96"}}>工具急救</Badge>}
                      {s.isFeatured && <Badge className="text-xs text-white" style={{background:"#722ED1"}}>精选</Badge>}
                      {s.isOfficialExample && <Badge className="text-xs text-white" style={{background:"#1677FF"}}>官方示例</Badge>}
                      {s.audienceTag && <Badge variant="outline" className="text-xs">人群:{s.audienceTag}</Badge>}
                    </div>
                    <div className="font-medium mb-1">{s.title}</div>
                    <div className="text-sm text-muted-foreground line-clamp-3 mb-3 whitespace-pre-wrap">{s.description}</div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1 text-xs text-muted-foreground mb-3">
                      <span>预算：<span className="text-[#FF7A00] font-medium">{formatBudget(s)}</span></span>
                      {s.deadline && <span>期望：{s.deadline}</span>}
                      {s.videoDuration && <span>时长：{s.videoDuration}</span>}
                      {s.videoType && <span>视频类型：{s.videoType}</span>}
                    </div>
                    {(s.contactName || s.contactWechat || s.contactPhone || s.contactEmail) && (
                      <div className="bg-muted/50 rounded-lg p-3 text-xs space-y-1 mb-2">
                        <div className="font-medium text-foreground mb-1">联系方式</div>
                        {s.contactName && <div>称呼：{s.contactName}</div>}
                        {s.contactWechat && <div>微信：<span className="font-mono text-foreground">{s.contactWechat}</span></div>}
                        {s.contactPhone && <div>手机：<span className="font-mono text-foreground">{s.contactPhone}</span></div>}
                        {s.contactEmail && <div>邮箱：<span className="font-mono text-foreground">{s.contactEmail}</span></div>}
                      </div>
                    )}
                    {s.referenceLinks && (
                      <div className="text-xs text-muted-foreground mb-1">参考链接：<span className="break-all">{s.referenceLinks}</span></div>
                    )}
                    {s.adminNote && (
                      <div className="mt-2 text-xs bg-[#FFF9D6] border border-orange-100 rounded p-2 text-[#FF7A00]">
                        平台备注：{s.adminNote}
                      </div>
                    )}
                    {s.operatorNote && (
                      <div className="mt-2 text-xs bg-[#FFFDF4] border border-[#EEE7C8] rounded p-2 text-[#1F1F1F]">
                        运营备注：{s.operatorNote}
                      </div>
                    )}

                    {/* V5.8: 内容运营操作区 */}
                    <div className="mt-3 p-3 rounded-lg border" style={{ background: "#FFFDF4", borderColor: "#EEE7C8" }}>
                      <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                        <Star className="h-3 w-3 text-[#FF7A00]" />
                        <span className="text-xs font-bold mr-1">内容运营</span>
                        {OPS_FLAGS.map(f => (
                          <button key={f.key}
                            onClick={() => patchMutation.mutate({ id: s.id, [f.key]: !s[f.key] })}
                            className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${s[f.key] ? "text-white border-transparent" : "bg-white text-muted-foreground border-[#EEE7C8] hover:border-[#FFD21E]"}`}
                            style={s[f.key] ? { background: f.color, color: f.color === "#FFD21E" ? "#1F1F1F" : "#fff" } : {}}>
                            {s[f.key] ? "✓ " : "+ "}{f.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <span className="text-[11px] text-muted-foreground">人群:</span>
                        <select value={s.audienceTag ?? ""}
                          onChange={(e) => patchMutation.mutate({ id: s.id, audienceTag: e.target.value })}
                          className="text-[11px] border rounded px-1.5 py-0.5 bg-white" style={{ borderColor: "#EEE7C8" }}>
                          {AUDIENCE_TAGS.map(t => <option key={t} value={t}>{t || "（无）"}</option>)}
                        </select>
                        <button
                          onClick={() => { setOpsEditId(opsEditId === s.id ? null : s.id); setOpsNoteDraft(s.operatorNote ?? ""); }}
                          className="text-[11px] px-2 py-0.5 rounded border bg-white hover:border-[#FFD21E]" style={{ borderColor: "#EEE7C8" }}>
                          运营备注
                        </button>
                      </div>
                      {opsEditId === s.id && (
                        <div className="mt-2 flex gap-1.5">
                          <Textarea rows={2} value={opsNoteDraft} onChange={e => setOpsNoteDraft(e.target.value)}
                            placeholder="例如：本周首页主推 / 适合 OpenClaw 急救场景" className="text-xs" />
                          <Button size="sm" className="h-7 text-xs whitespace-nowrap" style={{background:"#1677FF",color:"#fff"}}
                            onClick={() => { patchMutation.mutate({ id: s.id, operatorNote: opsNoteDraft }); setOpsEditId(null); }}>
                            保存
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="mt-2 text-xs text-muted-foreground">提交时间：{formatDate(s.createdAt)}</div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0 w-32">
                    {s.status !== "跟进中" && s.status !== "已撮合" && (
                      <Button size="sm" className="h-7 text-xs justify-start" style={{ background: "#1677FF", color: "#fff" }}
                        onClick={() => patchMutation.mutate({ id: s.id, status: "跟进中" })}>
                        <CheckCircle2 className="h-3 w-3 mr-1" />审核通过
                      </Button>
                    )}
                    {!s.isHidden ? (
                      <Button size="sm" variant="outline" className="h-7 text-xs justify-start"
                        onClick={() => patchMutation.mutate({ id: s.id, isHidden: true })}>
                        <EyeOff className="h-3 w-3 mr-1" />隐藏
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="h-7 text-xs justify-start text-[#52C41A] border-[#52C41A]/30"
                        onClick={() => patchMutation.mutate({ id: s.id, isHidden: false })}>
                        <Eye className="h-3 w-3 mr-1" />取消隐藏
                      </Button>
                    )}
                    {s.status !== "已关闭" && (
                      <ConfirmButton
                        size="sm" variant="outline" className="h-7 text-xs justify-start text-destructive border-destructive/30 hover:bg-destructive/10"
                        confirmTitle={`确认关闭需求 #${s.id}？`}
                        confirmDescription="关闭后该需求将不再向创作者展示，已申请的方案不受影响。"
                        confirmActionText="确认关闭" destructive
                        onConfirm={() => patchMutation.mutate({ id: s.id, status: "已关闭" })}
                      >
                        <XCircle className="h-3 w-3 mr-1" />关闭
                      </ConfirmButton>
                    )}
                    <Button size="sm" variant="outline" className="h-7 text-xs justify-start"
                      onClick={() => { setEditId(editId === s.id ? null : s.id); setEditNote(s.adminNote ?? ""); }}>
                      <MessageSquare className="h-3 w-3 mr-1" />备注
                    </Button>
                    {editId === s.id && (
                      <div className="space-y-1.5 mt-1">
                        <Textarea placeholder="跟进备注..." value={editNote} onChange={e => setEditNote(e.target.value)} rows={2} className="text-xs" />
                        <Button size="sm" className="w-full h-6 text-xs" onClick={() => patchMutation.mutate({ id: s.id, adminNote: editNote })}>保存</Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
